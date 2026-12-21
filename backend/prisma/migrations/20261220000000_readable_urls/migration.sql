-- Change 3: readable URLs. Releases get a short unique code, the public slug becomes unique per
-- organisation (/releases/{organisation}/{release}), and the old global slug is kept for 301s.

-- Short code for dashboard and admin URLs (existing rows: 8 hex characters).
ALTER TABLE "Release" ADD COLUMN "code" TEXT, ADD COLUMN "legacySlug" TEXT;
UPDATE "Release" SET "code" = substr(md5(random()::text || "id"), 1, 8);
ALTER TABLE "Release" ALTER COLUMN "code" SET NOT NULL;
CREATE UNIQUE INDEX "Release_code_key" ON "Release"("code");

-- The slug exists only from first publication on; drafts lose their provisional one.
DROP INDEX "Release_slug_key";
ALTER TABLE "Release" ALTER COLUMN "slug" DROP NOT NULL;
UPDATE "Release" SET "slug" = NULL WHERE "publishedAt" IS NULL;

-- Keep every published release's old address for the redirect from /releases/{slug}.
UPDATE "Release" SET "legacySlug" = "slug" WHERE "slug" IS NOT NULL;

-- New slugs: at most 60 characters, cut at a word boundary (slugs are already lowercase a-z,
-- 0-9 and hyphens), then made unique within each organisation with -2, -3...
UPDATE "Release"
SET "slug" = left(regexp_replace(left("slug", 61), '-[^-]*$', ''), 60)
WHERE length("slug") > 60;

WITH ranked AS (
  SELECT "id", row_number() OVER (
    PARTITION BY "organisationId", "slug" ORDER BY "publishedAt", "id"
  ) AS rn
  FROM "Release"
  WHERE "slug" IS NOT NULL
)
UPDATE "Release" r
SET "slug" = r."slug" || '-' || ranked.rn
FROM ranked
WHERE r."id" = ranked."id" AND ranked.rn > 1;

CREATE UNIQUE INDEX "Release_organisationId_slug_key" ON "Release"("organisationId", "slug");
CREATE INDEX "Release_legacySlug_idx" ON "Release"("legacySlug");
