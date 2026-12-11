package com.fooddelivery.backend;

import com.fooddelivery.backend.repository.UserProfileMediaRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.ObjectMapper;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:quickbite_profile_media;DB_CLOSE_DELAY=-1",
        "spring.datasource.username=sa", "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop"
})
@AutoConfigureMockMvc
class ProfileMediaIntegrationTests {
    private static final byte[] SIGNING_KEY = new byte[32];
    static { new SecureRandom().nextBytes(SIGNING_KEY); }

    @DynamicPropertySource
    static void signingKey(DynamicPropertyRegistry registry) {
        registry.add("QUICKBITE_JWT_SECRET_BASE64", () -> Base64.getEncoder().encodeToString(SIGNING_KEY));
    }

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired UserProfileMediaRepository media;

    private record Account(long id, String token) {}

    private Account account() throws Exception {
        String email = UUID.randomUUID() + "@example.test";
        var registered = mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("fullName", "Photo Test", "email", email,
                                "password", "integration-pass-123", "phone", "0771234567", "address", "Test Street",
                                "role", "CUSTOMER"))))
                .andExpect(status().isOk()).andReturn();
        long id = json.readTree(registered.getResponse().getContentAsString()).get("id").asLong();
        var login = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("email", email, "password", "integration-pass-123"))))
                .andExpect(status().isOk()).andReturn();
        return new Account(id, json.readTree(login.getResponse().getContentAsString()).get("accessToken").asText());
    }

    private static byte[] jpeg(int width, int height) throws Exception {
        BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        var graphics = image.createGraphics();
        graphics.setColor(Color.ORANGE);
        graphics.fillRect(0, 0, width, height);
        graphics.dispose();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "jpeg", out);
        return out.toByteArray();
    }

    @Test
    void ownerCanUploadReadReplaceWithAvatarAndReset() throws Exception {
        Account owner = account();
        Account other = account();
        String root = "/api/users/" + owner.id();
        mvc.perform(get(root + "/appearance")).andExpect(status().isUnauthorized());
        mvc.perform(get(root + "/appearance").header("Authorization", "Bearer " + other.token())).andExpect(status().isForbidden());
        mvc.perform(get(root + "/appearance").header("Authorization", "Bearer " + owner.token()))
                .andExpect(jsonPath("$.hasPhoto").value(false))
                .andExpect(header().string("Cache-Control", "no-store"));
        mvc.perform(put(root + "/profile").header("Authorization", "Bearer " + other.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("fullName", "Wrong Owner", "email", "wrong@example.test",
                                "phone", "0771234567", "address", "Test Street"))))
                .andExpect(status().isForbidden());
        var request = multipart(root + "/photo")
                .file(new MockMultipartFile("photo", "portrait.jpg", "image/jpeg", jpeg(800, 600)))
                .with(r -> { r.setMethod("PUT"); return r; });
        mvc.perform(request.header("Authorization", "Bearer " + other.token())).andExpect(status().isForbidden());
        mvc.perform(multipart(root + "/photo")
                        .file(new MockMultipartFile("photo", "portrait.jpg", "image/jpeg", jpeg(800, 600)))
                        .with(r -> { r.setMethod("PUT"); return r; })
                        .header("Authorization", "Bearer " + owner.token()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.hasPhoto").value(true));
        byte[] stored = media.findById(owner.id()).orElseThrow().getPhotoData();
        assertTrue(stored.length < 100_000);
        BufferedImage normalized = ImageIO.read(new java.io.ByteArrayInputStream(stored));
        assertEquals(256, normalized.getWidth());
        assertEquals(256, normalized.getHeight());
        mvc.perform(get(root + "/photo").header("Authorization", "Bearer " + owner.token()))
                .andExpect(status().isOk()).andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(content().contentType(MediaType.IMAGE_JPEG));
        mvc.perform(get(root + "/photo").header("Authorization", "Bearer " + other.token()))
                .andExpect(status().isForbidden());
        mvc.perform(put(root + "/avatar").header("Authorization", "Bearer " + owner.token())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"avatarId\":\"avatar-03\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.avatarId").value("avatar-03"));
        mvc.perform(put(root + "/avatar").header("Authorization", "Bearer " + owner.token())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"avatarId\":\"unknown\"}"))
                .andExpect(status().isBadRequest());
        assertNull(media.findById(owner.id()).orElseThrow().getPhotoData());
        mvc.perform(delete(root + "/appearance").header("Authorization", "Bearer " + owner.token()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.avatarId").isEmpty());
    }

    @Test
    void rejectsSpoofedMalformedAndOversizedImages() throws Exception {
        Account owner = account();
        String root = "/api/users/" + owner.id() + "/photo";
        for (MockMultipartFile file : new MockMultipartFile[] {
                new MockMultipartFile("photo", "script.svg", "image/svg+xml", "<svg/>".getBytes()),
                new MockMultipartFile("photo", "fake.jpg", "image/jpeg", "not a jpeg".getBytes()),
                new MockMultipartFile("photo", "large.jpg", "image/jpeg", new byte[5 * 1024 * 1024 + 1])
        }) {
            mvc.perform(multipart(root).file(file).with(r -> { r.setMethod("PUT"); return r; })
                    .header("Authorization", "Bearer " + owner.token())).andExpect(status().isBadRequest());
        }
        assertFalse(media.existsById(owner.id()));
    }

    @Test
    void decodesRealWebpAndRejectsOversizedDimensions() throws Exception {
        Account owner = account();
        String root = "/api/users/" + owner.id() + "/photo";
        Path frame = Path.of("../frontend/public/beyond-the-bite/frames/frame-000.webp");
        if (!Files.exists(frame)) frame = Path.of("frontend/public/beyond-the-bite/frames/frame-000.webp");
        byte[] webp = Files.readAllBytes(frame);
        mvc.perform(multipart(root).file(new MockMultipartFile("photo", "food.webp", "image/webp", webp))
                        .with(r -> { r.setMethod("PUT"); return r; })
                        .header("Authorization", "Bearer " + owner.token()))
                .andExpect(status().isOk());
        assertTrue(media.findById(owner.id()).orElseThrow().getPhotoData().length < 100_000);
        mvc.perform(multipart(root).file(new MockMultipartFile("photo", "wide.jpg", "image/jpeg", jpeg(4097, 1)))
                        .with(r -> { r.setMethod("PUT"); return r; })
                        .header("Authorization", "Bearer " + owner.token()))
                .andExpect(status().isBadRequest());
    }

    @Test
    void limitsRepeatedUploadsPerAccount() throws Exception {
        Account owner = account();
        byte[] photo = jpeg(300, 300);
        for (int attempt = 0; attempt < 6; attempt++) {
            mvc.perform(multipart("/api/users/" + owner.id() + "/photo")
                            .file(new MockMultipartFile("photo", "portrait.jpg", "image/jpeg", photo))
                            .with(r -> { r.setMethod("PUT"); return r; })
                            .header("Authorization", "Bearer " + owner.token()))
                    .andExpect(attempt < 5 ? status().isOk() : status().isTooManyRequests());
        }
    }
}
