package com.fooddelivery.backend.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "delivery_approval_audit")
public class DeliveryApprovalAudit {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "delivery_user_id", nullable = false)
    private Long deliveryUserId;

    @Column(name = "reviewer_user_id", nullable = false)
    private Long reviewerUserId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private DeliveryApprovalStatus decision;

    @Column(name = "reviewed_at", nullable = false)
    private LocalDateTime reviewedAt;

    public DeliveryApprovalAudit() {}

    public DeliveryApprovalAudit(Long deliveryUserId, Long reviewerUserId,
                                 DeliveryApprovalStatus decision, LocalDateTime reviewedAt) {
        this.deliveryUserId = deliveryUserId;
        this.reviewerUserId = reviewerUserId;
        this.decision = decision;
        this.reviewedAt = reviewedAt;
    }

    public Long getId() { return id; }
    public Long getDeliveryUserId() { return deliveryUserId; }
    public Long getReviewerUserId() { return reviewerUserId; }
    public DeliveryApprovalStatus getDecision() { return decision; }
    public LocalDateTime getReviewedAt() { return reviewedAt; }
}
