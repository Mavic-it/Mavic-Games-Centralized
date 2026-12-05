-- Optional branch membership; existing player and historical records are retained.
CREATE TABLE "Branch" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    CONSTRAINT "Branch_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Branch_name_key" ON "Branch"("name");
ALTER TABLE "Player" ADD COLUMN "branchId" TEXT;
CREATE INDEX "Player_branchId_idx" ON "Player"("branchId");
ALTER TABLE "Player" ADD CONSTRAINT "Player_branchId_fkey"
    FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;
