package com.fooddelivery.backend.dto;

import com.fooddelivery.backend.entity.DeliveryApprovalStatus;
import jakarta.validation.constraints.NotNull;

public record DeliveryDecisionRequest(@NotNull DeliveryApprovalStatus decision) {}
