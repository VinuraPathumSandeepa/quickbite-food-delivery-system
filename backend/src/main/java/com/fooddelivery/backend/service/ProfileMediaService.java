package com.fooddelivery.backend.service;

import com.fooddelivery.backend.config.AccessGuard;
import com.fooddelivery.backend.dto.ProfileAppearanceResponse;
import com.fooddelivery.backend.entity.UserProfileMedia;
import com.fooddelivery.backend.repository.UserProfileMediaRepository;
import com.fooddelivery.backend.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageInputStream;
import javax.imageio.stream.ImageOutputStream;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.Instant;
import java.util.Iterator;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class ProfileMediaService {
    private static final long MAX_SOURCE_BYTES = 5L * 1024 * 1024;
    private static final int MAX_DIMENSION = 4096;
    private static final int MAX_PIXELS = 12_000_000;
    private static final int OUTPUT_SIZE = 256;
    private static final int MAX_STORED_BYTES = 100_000;
    private final UserProfileMediaRepository mediaRepository;
    private final UserRepository userRepository;
    private final ConcurrentHashMap<Long, UploadWindow> uploadWindows = new ConcurrentHashMap<>();

    private record UploadWindow(long startedAt, int count) {}

    public ProfileMediaService(UserProfileMediaRepository mediaRepository, UserRepository userRepository) {
        this.mediaRepository = mediaRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public ProfileAppearanceResponse appearance(Long userId) {
        checkOwner(userId);
        return mediaRepository.findById(userId)
                .map(media -> new ProfileAppearanceResponse(media.getAvatarId(), media.getPhotoData() != null, media.getImageVersion()))
                .orElse(new ProfileAppearanceResponse(null, false, 0));
    }

    @Transactional(readOnly = true)
    public byte[] photo(Long userId) {
        checkOwner(userId);
        return mediaRepository.findById(userId).map(UserProfileMedia::getPhotoData)
                .filter(data -> data != null).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Photo not found"));
    }

    @Transactional
    public ProfileAppearanceResponse upload(Long userId, MultipartFile file) {
        checkOwner(userId);
        limitUpload(userId);
        if (file == null || file.isEmpty() || file.getSize() > MAX_SOURCE_BYTES) badImage();
        byte[] source;
        try { source = file.getBytes(); } catch (IOException ex) { return badImage(); }
        String mime = file.getContentType();
        if (!validMagic(source, mime)) return badImage();
        byte[] encoded = normalize(source, mime);
        UserProfileMedia media = mediaRepository.findById(userId).orElseGet(() -> newMedia(userId));
        media.setPhotoData(encoded);
        media.setPhotoContentType("image/jpeg");
        media.setAvatarId(null);
        media.setImageVersion(media.getImageVersion() + 1);
        mediaRepository.save(media);
        return new ProfileAppearanceResponse(null, true, media.getImageVersion());
    }

    @Transactional
    public ProfileAppearanceResponse selectAvatar(Long userId, String avatarId) {
        checkOwner(userId);
        if (avatarId == null || !avatarId.matches("avatar-0[1-8]")) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid avatar");
        UserProfileMedia media = mediaRepository.findById(userId).orElseGet(() -> newMedia(userId));
        media.setAvatarId(avatarId);
        media.setPhotoData(null);
        media.setPhotoContentType(null);
        media.setImageVersion(media.getImageVersion() + 1);
        mediaRepository.save(media);
        return new ProfileAppearanceResponse(avatarId, false, media.getImageVersion());
    }

    @Transactional
    public ProfileAppearanceResponse clear(Long userId) {
        checkOwner(userId);
        UserProfileMedia media = mediaRepository.findById(userId).orElseGet(() -> newMedia(userId));
        media.setAvatarId(null);
        media.setPhotoData(null);
        media.setPhotoContentType(null);
        media.setImageVersion(media.getImageVersion() + 1);
        mediaRepository.save(media);
        return new ProfileAppearanceResponse(null, false, media.getImageVersion());
    }

    private void checkOwner(Long userId) {
        AccessGuard.requireSelf(userId);
        if (!userRepository.existsById(userId)) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found");
    }

    private UserProfileMedia newMedia(Long userId) {
        UserProfileMedia media = new UserProfileMedia();
        media.setUserId(userId);
        return media;
    }

    private void limitUpload(Long userId) {
        long now = Instant.now().getEpochSecond();
        UploadWindow window = uploadWindows.compute(userId, (id, old) -> old == null || now - old.startedAt() >= 60
                ? new UploadWindow(now, 1) : new UploadWindow(old.startedAt(), old.count() + 1));
        if (uploadWindows.size() > 10_000) uploadWindows.entrySet().removeIf(entry -> now - entry.getValue().startedAt() >= 60);
        if (window.count() > 5) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Please wait before uploading another photo");
    }

    private static boolean validMagic(byte[] bytes, String mime) {
        if (bytes.length < 12) return false;
        return switch (mime == null ? "" : mime) {
            case "image/jpeg" -> (bytes[0] & 255) == 0xff && (bytes[1] & 255) == 0xd8 && (bytes[2] & 255) == 0xff;
            case "image/png" -> (bytes[0] & 255) == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4e && bytes[3] == 0x47 && bytes[4] == 0x0d && bytes[5] == 0x0a && bytes[6] == 0x1a && bytes[7] == 0x0a;
            case "image/webp" -> bytes[0] == 'R' && bytes[1] == 'I' && bytes[2] == 'F' && bytes[3] == 'F' && bytes[8] == 'W' && bytes[9] == 'E' && bytes[10] == 'B' && bytes[11] == 'P';
            default -> false;
        };
    }

    private static byte[] normalize(byte[] source, String mime) {
        try (ImageInputStream stream = ImageIO.createImageInputStream(new ByteArrayInputStream(source))) {
            Iterator<ImageReader> readers = ImageIO.getImageReaders(stream);
            if (!readers.hasNext()) return badImage();
            ImageReader reader = readers.next();
            try {
                reader.setInput(stream, true, true);
                String format = reader.getFormatName().toLowerCase();
                if (!format.equals(mime.substring(6)) && !(mime.equals("image/jpeg") && format.equals("jpg"))) return badImage();
                int width = reader.getWidth(0), height = reader.getHeight(0);
                if (width < 1 || height < 1 || width > MAX_DIMENSION || height > MAX_DIMENSION || (long) width * height > MAX_PIXELS) return badImage();
                BufferedImage input = reader.read(0);
                if (input == null) return badImage();
                BufferedImage output = new BufferedImage(OUTPUT_SIZE, OUTPUT_SIZE, BufferedImage.TYPE_INT_RGB);
                Graphics2D graphics = output.createGraphics();
                try {
                    graphics.setColor(java.awt.Color.WHITE);
                    graphics.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
                    graphics.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
                    int side = Math.min(width, height);
                    graphics.drawImage(input, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE, (width - side) / 2, (height - side) / 2, (width + side) / 2, (height + side) / 2, null);
                } finally { graphics.dispose(); }
                for (float quality : new float[] {0.82f, 0.70f, 0.55f}) {
                    ByteArrayOutputStream bytes = new ByteArrayOutputStream();
                    ImageWriter writer = ImageIO.getImageWritersByFormatName("jpeg").next();
                    try (ImageOutputStream destination = ImageIO.createImageOutputStream(bytes)) {
                        writer.setOutput(destination);
                        ImageWriteParam params = writer.getDefaultWriteParam();
                        params.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
                        params.setCompressionQuality(quality);
                        writer.write(null, new javax.imageio.IIOImage(output, null, null), params);
                    } finally { writer.dispose(); }
                    if (bytes.size() < MAX_STORED_BYTES) return bytes.toByteArray();
                }
                return badImage();
            } finally { reader.dispose(); }
        } catch (Exception ex) { return badImage(); }
    }

    private static <T> T badImage() { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a valid JPEG, PNG, or WebP photo up to 5 MB"); }
}
