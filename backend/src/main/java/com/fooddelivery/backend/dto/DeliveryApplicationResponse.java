package com.fooddelivery.backend.dto;

import com.fooddelivery.backend.entity.DeliveryApprovalStatus;
import com.fooddelivery.backend.entity.User;

public record DeliveryApplicationResponse(Long id, String fullName, String email,
                                          String vehicleType, String vehicleNumber,
                                          DeliveryApprovalStatus status, boolean available) {
    public static DeliveryApplicationResponse from(User user) {
        return new DeliveryApplicationResponse(user.getId(), user.getFullName(), user.getEmail(),
                user.getVehicleType(), user.getVehicleNumber(), user.getDeliveryApprovalStatus(),
                Boolean.TRUE.equals(user.getAvailable()));
    }
}
