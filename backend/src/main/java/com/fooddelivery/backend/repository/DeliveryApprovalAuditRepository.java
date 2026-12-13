package com.fooddelivery.backend.repository;

import com.fooddelivery.backend.entity.DeliveryApprovalAudit;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface DeliveryApprovalAuditRepository extends JpaRepository<DeliveryApprovalAudit, Long> {
    List<DeliveryApprovalAudit> findByDeliveryUserIdOrderByReviewedAtDesc(Long deliveryUserId);
}
