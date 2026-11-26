-- CreateTable
CREATE TABLE "event_images" (
    "id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "is_cover" BOOLEAN NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_images_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "event_images_event_id_is_cover_created_at_idx" ON "event_images"("event_id", "is_cover", "created_at");

-- AddForeignKey
ALTER TABLE "event_images" ADD CONSTRAINT "event_images_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Hand-written constraints (the app checks the same rules first).
-- ---------------------------------------------------------------------------

-- At most one cover image per event.
CREATE UNIQUE INDEX "event_images_one_cover_per_event"
    ON "event_images" ("event_id")
    WHERE "is_cover";

-- Only the three image formats the app accepts.
ALTER TABLE "event_images" ADD CONSTRAINT "event_images_mime_type_allowed"
    CHECK ("mime_type" IN ('image/jpeg', 'image/png', 'image/webp'));

-- At most 2 MB, and the recorded size matches the stored bytes.
ALTER TABLE "event_images" ADD CONSTRAINT "event_images_size_limit"
    CHECK ("size_bytes" > 0 AND "size_bytes" <= 2097152 AND octet_length("data") = "size_bytes");
