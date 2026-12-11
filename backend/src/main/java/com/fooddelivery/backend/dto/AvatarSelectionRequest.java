package com.fooddelivery.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record AvatarSelectionRequest(
        @NotBlank @Pattern(regexp = "avatar-0[1-8]") String avatarId
) {}
