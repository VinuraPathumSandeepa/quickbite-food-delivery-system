# Profile and account release runbook

Release branch: `codex/release-profile-account`. Original eight commits remain on `codex/archive-15aab36`. Do not deploy until the live Azure backend revision and a matching secured rollback JAR are proven. The tested `320fa20` JAR is a candidate, not yet proven to be the live revision.

## Before change

1. Record Azure subscription `ab57e4d2-602d-420b-bc7f-fe570ed53def`, App Service `quickbite-api-vinura` in `quickbite-rg`, Java 25/F1, and current Vercel deployment `dpl_ArnFom91cb8VD3SkojyPrHMkHdTx`. Confirm `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `QUICKBITE_JWT_SECRET_BASE64` and `SPRING_JPA_HIBERNATE_DDL_AUTO` exist; confirm the DDL override is `none` without displaying values. Keep the JWT secret unchanged.
2. Establish the actual live secured backend artifact/revision. Hash a recoverable copy and verify it starts with isolated configuration. Do not treat the unproven `rollback-candidate-320fa20.jar` as production rollback merely because its source predates the latest Azure OneDeploy event.
3. Create and verify a recoverable TiDB schema/data backup or export with authorized tooling. Record user and order counts. Check `SHOW TABLES LIKE 'user_profile_media'`; stop if it already exists unexpectedly. No existing account or order row is changed by the migration.

## Migration and rollout (only after approval)

```sql
CREATE TABLE user_profile_media (
  user_id BIGINT NOT NULL PRIMARY KEY,
  avatar_id VARCHAR(16) NULL,
  photo_data MEDIUMBLOB NULL,
  photo_content_type VARCHAR(32) NULL,
  image_version BIGINT NOT NULL DEFAULT 0
);
```

Verify `SHOW CREATE TABLE user_profile_media`, the five columns, `PRIMARY KEY (user_id)`, and unchanged user/order counts. The primary key is the only index; there is no foreign key or backfill. Existing users without a media row display initials. Server-side uploads are at most 5 MB and stored as JPEGs below 100 KB.

Deploy `C:\Users\user\Desktop\Food\quickbite-release-artifacts\release-cbdbfa3.jar` with `az webapp deploy --resource-group quickbite-rg --name quickbite-api-vinura --src-path <release-jar> --type jar`. Verify startup, public endpoints, JWT/RBAC, old frontend login and profile reads before pushing `codex/release-profile-account` to `origin/main` by fast-forward. Confirm the Vercel production deployment is Ready and the canonical domain serves the new frontend. Do not change Azure settings, TiDB hosting or plan.

## Recovery

If the backend fails, redeploy the **verified matching previous secured JAR** using the same Azure deploy command and the existing JWT/DB settings. Leave the additive table in place; the previous backend ignores it. If the frontend fails, Vercel Hobby can roll back only to the immediately previous production deployment using `vercel rollback`; first confirm that deployment is the recorded known-good frontend. If another deployment intervened, use an approved clean revert/deployment, never a force-push. Verify login, public APIs and RBAC after recovery. Do not use the old permissive-security backend.
