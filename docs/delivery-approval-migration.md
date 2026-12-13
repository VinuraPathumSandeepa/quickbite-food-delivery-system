# Delivery approval release gate

Production must not be changed by this branch alone. Keep the existing JWT secret and `SPRING_JPA_HIBERNATE_DDL_AUTO=none`.

## Existing accounts and review

The recoverable 2026-12-12 production snapshot contains **two Delivery accounts and no assigned orders for either at snapshot time**. A read-only live TiDB query on 2026-12-13 found **three** Delivery accounts (the two historical accounts plus the dedicated QA account), all marked available and none assigned to an order. This inventory can change. Before rollout, take a fresh consistent backup and run read-only queries against the live TiDB database:

```sql
SELECT u.id, u.available, COUNT(o.id) AS total_orders,
       SUM(CASE WHEN o.status NOT IN ('DELIVERED', 'CANCELLED') THEN 1 ELSE 0 END) AS active_orders
FROM users u LEFT JOIN customer_orders o ON o.delivery_person_id = u.id
WHERE u.role = 'DELIVERY'
GROUP BY u.id, u.available ORDER BY u.id;
```

An authorized Admin must review **every** existing Delivery ID and its assignments. Record whether that account remains operational. Specifically leave the dedicated QA Delivery account unapproved. Do not infer approval from `available`, historical role, or account age. Stop if any active assignment lacks a reviewed approved driver.

## Additive TiDB migration, after backup and approval

Apply once, before deploying the new backend. Existing rows remain `NULL` until individually reviewed; no existing account is automatically approved.

```sql
ALTER TABLE users ADD COLUMN delivery_approval_status VARCHAR(16) NULL;
CREATE TABLE delivery_approval_audit (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  delivery_user_id BIGINT NOT NULL,
  reviewer_user_id BIGINT NOT NULL,
  decision VARCHAR(16) NOT NULL,
  reviewed_at DATETIME(6) NOT NULL,
  INDEX idx_delivery_approval_audit_user_time (delivery_user_id, reviewed_at)
);
```

For **each reviewed** existing account, an authorized operator must apply the Admin's specific decision in one transaction. Substitute reviewed IDs; never run a bulk `WHERE role='DELIVERY'` approval. Keep existing `available` for approved historic drivers. Set unapproved accounts unavailable. Record the real reviewer ID in the audit record. Example for one explicitly approved account:

```sql
START TRANSACTION;
UPDATE users SET delivery_approval_status = 'APPROVED'
WHERE id = :reviewed_delivery_id AND role = 'DELIVERY' AND delivery_approval_status IS NULL;
-- Require ROW_COUNT() = 1 before proceeding.
INSERT INTO delivery_approval_audit (delivery_user_id, reviewer_user_id, decision, reviewed_at)
VALUES (:reviewed_delivery_id, :reviewer_admin_id, 'APPROVED', UTC_TIMESTAMP(6));
COMMIT;
```

For an explicitly rejected or still pending account, use that decision in the update and audit insert and set `available = 0`. Check that the count of Delivery accounts equals the count with a non-NULL approval status and that all active assignments point to `APPROVED` accounts before backend deployment. Verify Admin, Customer, order, and notification counts against the backup.

The old backend ignores these additive objects, so the migration itself is backward compatible. **Do not publicly roll back to the old backend after enabling approval**: its JWT checks ignore the approval state. Preserve this secured backend build as the recovery artifact, or roll forward with the same JWT secret. New code denies `NULL`, `PENDING`, and `REJECTED` on every operational request, including requests bearing an older JWT. A fresh production account inventory, reviewed decisions, TiDB migration verification, and a secured recovery artifact are deployment blockers.
