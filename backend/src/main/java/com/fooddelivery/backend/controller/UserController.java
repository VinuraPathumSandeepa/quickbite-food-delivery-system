package com.fooddelivery.backend.controller;

import com.fooddelivery.backend.dto.UpdateProfileRequest;
import com.fooddelivery.backend.dto.AvatarSelectionRequest;
import com.fooddelivery.backend.dto.ProfileAppearanceResponse;
import com.fooddelivery.backend.entity.User;
import com.fooddelivery.backend.service.ProfileMediaService;
import com.fooddelivery.backend.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;
    private final ProfileMediaService profileMediaService;

    public UserController(UserService userService, ProfileMediaService profileMediaService) {
        this.userService = userService;
        this.profileMediaService = profileMediaService;
    }

    @GetMapping("/{userId}")
    public ResponseEntity<User> getUserProfile(@PathVariable Long userId) {
        return ResponseEntity.ok(userService.getUserProfile(userId));
    }

    @PutMapping("/{userId}/profile")
    public ResponseEntity<User> updateUserProfile(
            @PathVariable Long userId,
            @Valid @RequestBody UpdateProfileRequest request
    ) {
        return ResponseEntity.ok(userService.updateUserProfile(userId, request));
    }

    @GetMapping("/{userId}/appearance")
    public ResponseEntity<ProfileAppearanceResponse> appearance(@PathVariable Long userId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(profileMediaService.appearance(userId));
    }

    @GetMapping("/{userId}/photo")
    public ResponseEntity<byte[]> photo(@PathVariable Long userId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(MediaType.IMAGE_JPEG)
                .body(profileMediaService.photo(userId));
    }

    @PutMapping(value = "/{userId}/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ProfileAppearanceResponse uploadPhoto(@PathVariable Long userId, @RequestPart("photo") MultipartFile photo) {
        return profileMediaService.upload(userId, photo);
    }

    @PutMapping("/{userId}/avatar")
    public ProfileAppearanceResponse selectAvatar(@PathVariable Long userId, @Valid @RequestBody AvatarSelectionRequest request) {
        return profileMediaService.selectAvatar(userId, request.avatarId());
    }

    @DeleteMapping("/{userId}/appearance")
    public ProfileAppearanceResponse clearAppearance(@PathVariable Long userId) {
        return profileMediaService.clear(userId);
    }
}
