-- assetline D-073 (decides D-071 (1)): every child reference to "Item" or "Person" becomes a composite foreign key on
-- ("orgId", <ref>) -> parent ("orgId", "id"), so the database itself refuses a row in one org that points at a parent in
-- another (foreign-key checks bypass row-level security). Written by hand in Prisma's format and naming, like
-- 20261215000000_assetline_init (D-034): the schema engine cannot be downloaded in the cloud session (D-022). CI's gated
-- `prisma migrate diff` step (D-067) is the check that this SQL and prisma/schema agree.
--
-- Each new key keeps its relation's ON DELETE and ON UPDATE action. Nothing else changes: no column, CHECK, trigger or
-- RLS policy. "ReviewComment_itemId_round_fkey" stays as it is (D-075). ADD CONSTRAINT validates the rows already in
-- the table: if any existing row points across orgs, this migration fails on that statement and changes nothing (it
-- runs in one transaction), which is the intended answer to such a row.
--
-- That validation must see every row. The six tables FORCE row-level security, so a migrating role that owns them
-- without BYPASSRLS would validate only the rows its policy shows (none, with no app.org_id set), keep a cross-org row
-- and still mark the key valid (review of PR #8, D-098). With row_security off for this transaction such a role gets
-- "query would be affected by row-level security policy" instead and nothing changes; a superuser or BYPASSRLS role
-- (the documented owner, and CI) is not affected.
SET LOCAL row_security = off;

-- CreateIndex
CREATE UNIQUE INDEX "Person_orgId_id_key" ON "Person"("orgId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Item_orgId_id_key" ON "Item"("orgId", "id");

-- CreateIndex (Prisma asks for the pair to be unique on a one-to-one relation's own side, D-074; "Brief_itemId_key" stays)
CREATE UNIQUE INDEX "Brief_orgId_itemId_key" ON "Brief"("orgId", "itemId");

-- DropForeignKey
ALTER TABLE "Item" DROP CONSTRAINT "Item_requesterId_fkey";

-- DropForeignKey
ALTER TABLE "Item" DROP CONSTRAINT "Item_producerId_fkey";

-- DropForeignKey
ALTER TABLE "Brief" DROP CONSTRAINT "Brief_itemId_fkey";

-- DropForeignKey
ALTER TABLE "ReviewRound" DROP CONSTRAINT "ReviewRound_itemId_fkey";

-- DropForeignKey
ALTER TABLE "ReviewRound" DROP CONSTRAINT "ReviewRound_reviewerId_fkey";

-- DropForeignKey
ALTER TABLE "ReviewComment" DROP CONSTRAINT "ReviewComment_itemId_fkey";

-- DropForeignKey
ALTER TABLE "ReviewComment" DROP CONSTRAINT "ReviewComment_reviewerId_fkey";

-- DropForeignKey
ALTER TABLE "StageEvent" DROP CONSTRAINT "StageEvent_itemId_fkey";

-- DropForeignKey
ALTER TABLE "StageEvent" DROP CONSTRAINT "StageEvent_actorId_fkey";

-- AddForeignKey
ALTER TABLE "Item" ADD CONSTRAINT "Item_orgId_requesterId_fkey" FOREIGN KEY ("orgId", "requesterId") REFERENCES "Person"("orgId", "id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey ("producerId" is nullable: with the default MATCH SIMPLE a row with no producer is not checked)
ALTER TABLE "Item" ADD CONSTRAINT "Item_orgId_producerId_fkey" FOREIGN KEY ("orgId", "producerId") REFERENCES "Person"("orgId", "id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Brief" ADD CONSTRAINT "Brief_orgId_itemId_fkey" FOREIGN KEY ("orgId", "itemId") REFERENCES "Item"("orgId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewRound" ADD CONSTRAINT "ReviewRound_orgId_itemId_fkey" FOREIGN KEY ("orgId", "itemId") REFERENCES "Item"("orgId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewRound" ADD CONSTRAINT "ReviewRound_orgId_reviewerId_fkey" FOREIGN KEY ("orgId", "reviewerId") REFERENCES "Person"("orgId", "id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewComment" ADD CONSTRAINT "ReviewComment_orgId_itemId_fkey" FOREIGN KEY ("orgId", "itemId") REFERENCES "Item"("orgId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewComment" ADD CONSTRAINT "ReviewComment_orgId_reviewerId_fkey" FOREIGN KEY ("orgId", "reviewerId") REFERENCES "Person"("orgId", "id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StageEvent" ADD CONSTRAINT "StageEvent_orgId_itemId_fkey" FOREIGN KEY ("orgId", "itemId") REFERENCES "Item"("orgId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StageEvent" ADD CONSTRAINT "StageEvent_orgId_actorId_fkey" FOREIGN KEY ("orgId", "actorId") REFERENCES "Person"("orgId", "id") ON DELETE NO ACTION ON UPDATE CASCADE;
