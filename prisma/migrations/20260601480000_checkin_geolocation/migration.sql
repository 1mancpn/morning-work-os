-- GPS captured at ONSITE check-in (geofence): latitude, longitude, accuracy (meters).
ALTER TABLE "CheckIn" ADD COLUMN IF NOT EXISTS "lat" DOUBLE PRECISION;
ALTER TABLE "CheckIn" ADD COLUMN IF NOT EXISTS "lng" DOUBLE PRECISION;
ALTER TABLE "CheckIn" ADD COLUMN IF NOT EXISTS "accuracy" DOUBLE PRECISION;
