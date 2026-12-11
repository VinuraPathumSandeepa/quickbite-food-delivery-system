# Profile appearance storage

The optional photo and avatar ID live in a separate `user_profile_media` row keyed by the existing user ID. Existing users need no backfill; a missing row displays initials. Photos are private JPEGs fetched with the user's JWT and are never embedded in authentication responses or browser storage.

## Production migration (manual, before deploying the backend)

Confirm the table does not already exist, back up the schema, and apply this additive statement to the existing TiDB database. Do not change the current production `SPRING_JPA_HIBERNATE_DDL_AUTO=none` override.

```sql
CREATE TABLE user_profile_media (
  user_id BIGINT NOT NULL PRIMARY KEY,
  avatar_id VARCHAR(16) NULL,
  photo_data MEDIUMBLOB NULL,
  photo_content_type VARCHAR(32) NULL,
  image_version BIGINT NOT NULL DEFAULT 0
);
```

The new table does not alter `users`, orders, notifications, or existing records. A previous backend release ignores it. Keep the table during rollback.

## API and limits

Authenticated owner-only endpoints: `GET /api/users/{id}/appearance`, `GET /api/users/{id}/photo`, `PUT /api/users/{id}/photo` (multipart `photo`), `PUT /api/users/{id}/avatar` (`avatarId` from `avatar-01` through `avatar-08`), and `DELETE /api/users/{id}/appearance` (restore initials). Access checks use the JWT subject, not the submitted ID alone.

Uploads accept decoded JPEG, PNG, or WebP with matching file signatures, at most 5 MB, 4096 pixels on either side, and 12 megapixels total. The server center-crops to 256×256 JPEG below 100 KB and discards source metadata. Uploads are limited to five attempts per account per minute per application instance. Responses use `no-store`; the frontend reloads photos after replacement. The Azure Free F1 instance is currently single-instance; a scaled-out deployment would need a shared rate-limit store.
