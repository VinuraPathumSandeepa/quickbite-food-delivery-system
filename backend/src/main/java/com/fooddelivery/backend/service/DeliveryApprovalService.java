package com.fooddelivery.backend.service;

import com.fooddelivery.backend.config.AccessGuard;
import com.fooddelivery.backend.dto.DeliveryApplicationResponse;
import com.fooddelivery.backend.entity.DeliveryApprovalAudit;
import com.fooddelivery.backend.entity.DeliveryApprovalStatus;
import com.fooddelivery.backend.entity.OrderStatus;
import com.fooddelivery.backend.entity.Role;
import com.fooddelivery.backend.entity.User;
import com.fooddelivery.backend.repository.CustomerOrderRepository;
import com.fooddelivery.backend.repository.DeliveryApprovalAuditRepository;
import com.fooddelivery.backend.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;

@Service
public class DeliveryApprovalService {
    private final UserRepository users;
    private final CustomerOrderRepository orders;
    private final DeliveryApprovalAuditRepository audits;

    public DeliveryApprovalService(UserRepository users, CustomerOrderRepository orders,
                                   DeliveryApprovalAuditRepository audits) {
        this.users = users;
        this.orders = orders;
        this.audits = audits;
    }

    public DeliveryApplicationResponse currentApplication() {
        AccessGuard.requireRole(Role.DELIVERY);
        return DeliveryApplicationResponse.from(deliveryUser(AccessGuard.userId()));
    }

    public List<DeliveryApplicationResponse> applications(DeliveryApprovalStatus status) {
        AccessGuard.requireRole(Role.ADMIN);
        return users.findByRole(Role.DELIVERY).stream()
                .filter(user -> status == null || user.getDeliveryApprovalStatus() == status
                        || (status == DeliveryApprovalStatus.PENDING && user.getDeliveryApprovalStatus() == null))
                .map(DeliveryApplicationResponse::from).toList();
    }

    public List<DeliveryApprovalAudit> audit(Long deliveryUserId) {
        AccessGuard.requireRole(Role.ADMIN);
        deliveryUser(deliveryUserId);
        return audits.findByDeliveryUserIdOrderByReviewedAtDesc(deliveryUserId);
    }

    @Transactional
    public DeliveryApplicationResponse decide(Long deliveryUserId, DeliveryApprovalStatus decision) {
        AccessGuard.requireRole(Role.ADMIN);
        if (decision != DeliveryApprovalStatus.APPROVED && decision != DeliveryApprovalStatus.REJECTED) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose Approve or Reject");
        }
        if (AccessGuard.userId().equals(deliveryUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Self-review is not allowed");
        }
        User user = users.findByIdForUpdate(deliveryUserId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Application not found"));
        if (user.getRole() != Role.DELIVERY) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Account is not a delivery application");
        }
        if (user.getDeliveryApprovalStatus() == decision) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Application already has this status");
        }
        if (decision == DeliveryApprovalStatus.REJECTED && orders.findByDeliveryPersonId(deliveryUserId)
                .stream().anyMatch(order -> order.getStatus() != OrderStatus.DELIVERED
                        && order.getStatus() != OrderStatus.CANCELLED)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Reassign active deliveries before rejection");
        }
        user.setDeliveryApprovalStatus(decision);
        user.setAvailable(decision == DeliveryApprovalStatus.APPROVED);
        users.save(user);
        audits.save(new DeliveryApprovalAudit(deliveryUserId, AccessGuard.userId(), decision,
                LocalDateTime.now(ZoneOffset.UTC)));
        return DeliveryApplicationResponse.from(user);
    }

    public void requireApprovedCurrentDelivery() {
        AccessGuard.requireRole(Role.DELIVERY);
        User user = deliveryUser(AccessGuard.userId());
        if (user.getDeliveryApprovalStatus() != DeliveryApprovalStatus.APPROVED) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Delivery account requires Admin approval");
        }
    }

    public User lockAssignableDelivery(Long userId) {
        User user = users.findByIdForUpdate(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Delivery person not found"));
        if (user.getRole() != Role.DELIVERY || user.getDeliveryApprovalStatus() != DeliveryApprovalStatus.APPROVED
                || !Boolean.TRUE.equals(user.getAvailable())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Delivery person is not approved and available");
        }
        return user;
    }

    private User deliveryUser(Long id) {
        User user = users.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Application not found"));
        if (user.getRole() != Role.DELIVERY) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Application not found");
        }
        return user;
    }
}
