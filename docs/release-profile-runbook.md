# Profile and account release runbook

Release candidate: `codex/homepage-redesign`, containing the clean account release and homepage/card commits. Original eight commits remain on `codex/archive-15aab36`. The live secured Azure JAR was recovered and tested on Java 25 with isolated H2; all packaged classes and libraries match the `320fa20` candidate, with only classpath-index order differing. Use the recovered live JAR for rollback.

## Before change

1. Record Azure subscription `ab57e4d2-602d-420b-bc7f-fe570ed53def`, App Service `quickbite-api-vinura` in `quickbite-rg`, Java 25/F1, and current Vercel deployment `dpl_ArnFom91cb8VD3SkojyPrHMkHdTx`. Confirm `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `QUICKBITE_JWT_SECRET_BASE64` and `SPRING_JPA_HIBERNATE_DDL_AUTO` exist; confirm the DDL override is `none` without displaying values. Keep the JWT secret unchanged.
2. Keep `C:\Users\user\Desktop\Food\quickbite-release-artifacts\live-production-20261212.jar` as the secured rollback artifact. SHA-256: `D6B5EC9DD8E0347B4486EC727508A8B5BED3C1E365CD21642BE9285FB5E55C68`. It is the byte-for-byte deployed `app.jar`; it started with Java 25 and isolated H2, served public APIs, returned 401 for protected APIs, and accepted production CORS.
3. A CA-verified Dumpling v8.5.3 snapshot is stored outside Git at `C:\Users\user\Desktop\Food\quickbite-release-artifacts\quickbite-prod-tidb-snapshot-20261212.zip` (SHA-256 `A3C057F1D3FDC87E3E9CB69D9DCE64D2F4AAB2F5F384C5C5DE8C356F3BCCBC4D`). Snapshot TSO `471093489142071487`. Archive integrity passed, and restoration into separate TiDB v8.5.3 reproduced 9 tables, 7 users, 10 orders, and 21 notifications. The archive is access restricted; protect it as customer data. Recheck `SHOW TABLES LIKE 'user_profile_media'` immediately before migration; stop if already present.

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

Deploy `C:\Users\user\Desktop\Food\quickbite-release-artifacts\release-cbdbfa3.jar` (SHA-256 `C53D4AF69EA1F93608196D011EFE5F555D767991B4DB162C47BC54F8FD53717B`) with `az webapp deploy --resource-group quickbite-rg --name quickbite-api-vinura --src-path <release-jar> --type jar`. Verify startup, public endpoints, JWT/RBAC, old frontend login and profile reads before pushing `codex/homepage-redesign` to `origin/main` by fast-forward. Confirm the Vercel production deployment is Ready and the canonical domain serves the new frontend. Do not change Azure settings, TiDB hosting or plan.

## Recovery

If the backend fails, redeploy the **recovered live secured JAR** using the same Azure deploy command and the existing JWT/DB settings. Leave the additive table in place; the previous backend ignores it. If the frontend fails, Vercel Hobby can roll back only to the immediately previous production deployment using `vercel rollback`; first confirm that deployment is the recorded known-good frontend. If another deployment intervened, use an approved clean revert/deployment, never a force-push. Verify login, public APIs and RBAC after recovery. Do not use the old permissive-security backend.

## Isolated TiDB validation (2026-12-12)

The exact additive table statement created five columns on TiDB v8.5.3. Against this isolated database, registration/login, avatar selection, WebP upload, JPEG retrieval, replacement, persistence after backend restart with `ddl-auto=none`, and removal passed. No production records were used for writes. The final candidate has no backend source changes after the verified release artifact revision. The frontend lockfile installs cleanly with `npm ci`; frontend tests, lint, and build passed.

For backend recovery, keep the JWT secret and `ddl-auto=none`, then run `az webapp deploy -g quickbite-rg -n quickbite-api-vinura --src-path <recovered-live-jar> --type jar`. Restore the immediately previous Vercel deployment `dpl_ArnFom91cb8VD3SkojyPrHMkHdTx` if the upgraded frontend is incompatible. Leave the additive media table intact. Verify public APIs, login, `/auth/me`, role restrictions, and CORS after recovery. The local backup archive requires the original application database credentials and a TiDB-compatible restore target; never commit or publish its contents.

## Production execution evidence (2026-12-12)

The CA-verified Dumpling snapshot was restored and its counts matched the live database before migration. The approved additive `CREATE TABLE user_profile_media` was applied once. Verification found five expected columns, only the primary-key constraint, zero new media rows, and unchanged counts of 7 users, 10 orders, and 21 notifications. `SPRING_JPA_HIBERNATE_DDL_AUTO=none` remained set. The previous backend continued to serve public APIs after the migration.

Azure OneDeploy `c6ab65aa-5d0e-4bc3-b13a-89678564ecb0` completed with status 4. The deployed `/home/site/wwwroot/app.jar` SHA-256 matches the release artifact. Java 25 remains configured. Public food, category, and collection endpoints return 200; unauthenticated `/auth/me`, profile appearance, and Admin orders return 401; production-origin profile preflight returns 200. The prior Vercel production deployment `dpl_ArnFom91cb8VD3SkojyPrHMkHdTx` was Ready before the frontend push and is the coordinated frontend recovery target.
