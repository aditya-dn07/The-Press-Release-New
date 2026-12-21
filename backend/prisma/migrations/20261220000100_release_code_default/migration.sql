-- A database default for Release.code, for rows inserted outside the app (seed scripts, tests).
-- The app itself always picks a checked unique code (services/slug.ts).
ALTER TABLE "Release" ALTER COLUMN "code" SET DEFAULT substr(md5((random())::text || (clock_timestamp())::text), 1, 8);
