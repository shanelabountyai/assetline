-- assetline Phase 2 (PHASE-2-PLAN 2.1, 2.2; PRD §5). Written by hand in Prisma's format because the schema engine could
-- not be downloaded in the cloud session (D-034); CI prints `prisma migrate diff` against prisma/schema to check it.
-- The billing tables the template migrations still create are left alone (D-019).

-- CreateTable
CREATE TABLE "Person" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" TEXT NOT NULL,

    CONSTRAINT "Person_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Item" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "assetType" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "priority" TEXT NOT NULL,
    "requesterId" UUID NOT NULL,
    "producerId" UUID,
    "stage" TEXT NOT NULL,
    "stageEnteredOn" DATE NOT NULL,
    "submittedOn" DATE NOT NULL,
    "neededBy" DATE NOT NULL,
    "publishedOn" DATE,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Brief" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "itemId" UUID NOT NULL,
    "audience" TEXT,
    "keyMessage" TEXT,
    "mandatories" TEXT,
    "references" TEXT,

    CONSTRAINT "Brief_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReviewRound" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "itemId" UUID NOT NULL,
    "round" INTEGER NOT NULL,
    "reviewerId" UUID NOT NULL,
    "enteredOn" DATE NOT NULL,
    "outcome" TEXT,
    "decidedOn" DATE,

    CONSTRAINT "ReviewRound_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReviewComment" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "itemId" UUID NOT NULL,
    "round" INTEGER NOT NULL,
    "reviewerId" UUID NOT NULL,
    "tag" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReviewComment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StageEvent" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "itemId" UUID NOT NULL,
    "seq" INTEGER NOT NULL,
    "fromStage" TEXT,
    "toStage" TEXT NOT NULL,
    "on" DATE NOT NULL,
    "priority" TEXT NOT NULL,
    "actorId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StageEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Person_orgId_email_key" ON "Person"("orgId", "email");

-- CreateIndex
CREATE UNIQUE INDEX "Item_orgId_code_key" ON "Item"("orgId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "Brief_itemId_key" ON "Brief"("itemId");

-- CreateIndex
CREATE INDEX "ReviewRound_orgId_idx" ON "ReviewRound"("orgId");

-- CreateIndex
CREATE UNIQUE INDEX "ReviewRound_itemId_round_key" ON "ReviewRound"("itemId", "round");

-- CreateIndex
CREATE INDEX "ReviewComment_itemId_round_idx" ON "ReviewComment"("itemId", "round");

-- CreateIndex
CREATE INDEX "ReviewComment_orgId_idx" ON "ReviewComment"("orgId");

-- CreateIndex
CREATE INDEX "StageEvent_orgId_idx" ON "StageEvent"("orgId");

-- CreateIndex
CREATE UNIQUE INDEX "StageEvent_itemId_seq_key" ON "StageEvent"("itemId", "seq");

-- AddForeignKey
ALTER TABLE "Person" ADD CONSTRAINT "Person_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Org"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Item" ADD CONSTRAINT "Item_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Org"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Item" ADD CONSTRAINT "Item_requesterId_fkey" FOREIGN KEY ("requesterId") REFERENCES "Person"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Item" ADD CONSTRAINT "Item_producerId_fkey" FOREIGN KEY ("producerId") REFERENCES "Person"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Brief" ADD CONSTRAINT "Brief_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Org"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Brief" ADD CONSTRAINT "Brief_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewRound" ADD CONSTRAINT "ReviewRound_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Org"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewRound" ADD CONSTRAINT "ReviewRound_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewRound" ADD CONSTRAINT "ReviewRound_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "Person"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewComment" ADD CONSTRAINT "ReviewComment_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Org"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewComment" ADD CONSTRAINT "ReviewComment_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewComment" ADD CONSTRAINT "ReviewComment_itemId_round_fkey" FOREIGN KEY ("itemId", "round") REFERENCES "ReviewRound"("itemId", "round") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewComment" ADD CONSTRAINT "ReviewComment_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "Person"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StageEvent" ADD CONSTRAINT "StageEvent_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Org"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StageEvent" ADD CONSTRAINT "StageEvent_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StageEvent" ADD CONSTRAINT "StageEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "Person"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- Closed sets (D-029): the Phase 1 engine's types (src/assetline/engine/policy.ts, review.ts, transitions.ts), held by
-- the database too. Prisma does not model CHECK constraints, so migrate diff does not report them.
ALTER TABLE "Person" ADD CONSTRAINT "Person_role_check" CHECK ("role" IN ('requester', 'producer', 'reviewer', 'ops_lead'));
ALTER TABLE "Person" ADD CONSTRAINT "Person_email_lower_check" CHECK ("email" = lower("email"));
ALTER TABLE "Item" ADD CONSTRAINT "Item_assetType_check" CHECK ("assetType" IN ('social_post', 'email', 'display_banner_set', 'landing_page', 'video_short'));
ALTER TABLE "Item" ADD CONSTRAINT "Item_priority_check" CHECK ("priority" IN ('standard', 'rush'));
ALTER TABLE "Item" ADD CONSTRAINT "Item_stage_check" CHECK ("stage" IN ('brief', 'production', 'review', 'publish', 'published', 'cancelled'));
ALTER TABLE "Item" ADD CONSTRAINT "Item_code_check" CHECK ("code" ~ '^AL-[0-9]{3,}$');
ALTER TABLE "ReviewRound" ADD CONSTRAINT "ReviewRound_round_check" CHECK ("round" >= 1);
ALTER TABLE "ReviewRound" ADD CONSTRAINT "ReviewRound_outcome_check" CHECK ("outcome" IS NULL OR "outcome" IN ('approved', 'changes_requested'));
ALTER TABLE "ReviewRound" ADD CONSTRAINT "ReviewRound_decided_check" CHECK (("outcome" IS NULL) = ("decidedOn" IS NULL));
ALTER TABLE "ReviewComment" ADD CONSTRAINT "ReviewComment_tag_check" CHECK ("tag" IN ('copy', 'brand', 'legal', 'visual', 'data'));
ALTER TABLE "StageEvent" ADD CONSTRAINT "StageEvent_seq_check" CHECK ("seq" >= 1);
ALTER TABLE "StageEvent" ADD CONSTRAINT "StageEvent_fromStage_check" CHECK ("fromStage" IS NULL OR "fromStage" IN ('brief', 'production', 'review', 'publish'));
ALTER TABLE "StageEvent" ADD CONSTRAINT "StageEvent_toStage_check" CHECK ("toStage" IN ('brief', 'production', 'review', 'publish', 'published', 'cancelled'));
ALTER TABLE "StageEvent" ADD CONSTRAINT "StageEvent_priority_check" CHECK ("priority" IN ('standard', 'rush'));

-- StageEvent is append-only (PRD §5, D-032). UPDATE is always refused. DELETE is let through only once the org row is
-- gone: the cascade of a deleted org (src/core/tenancy/delete.ts). Same row trigger as stackline's stack_append_only().
-- Row triggers do not fire on TRUNCATE, so a statement trigger below refuses it with the template's AuditEvent rule
-- (core_hardening A-12): allowed in a *_test database (test helpers empty every table) unless app.truncate_guard =
-- 'strict', or when the session sets app.allow_truncate = 'on' (D-043).
CREATE FUNCTION assetline_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' AND NOT EXISTS (SELECT 1 FROM "Org" WHERE id = OLD."orgId") THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME;
END;
$$;

CREATE TRIGGER "StageEvent_append_only"
  BEFORE UPDATE OR DELETE ON "StageEvent"
  FOR EACH ROW EXECUTE FUNCTION assetline_append_only();

CREATE FUNCTION assetline_no_truncate() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF current_setting('app.allow_truncate', true) = 'on'
     OR (current_database() LIKE '%\_test' AND current_setting('app.truncate_guard', true) IS DISTINCT FROM 'strict') THEN
    RETURN NULL;
  END IF;
  RAISE EXCEPTION '% is append-only: TRUNCATE refused (SET LOCAL app.allow_truncate = ''on'' to override)', TG_TABLE_NAME;
END;
$$;

CREATE TRIGGER "StageEvent_no_truncate"
  BEFORE TRUNCATE ON "StageEvent"
  FOR EACH STATEMENT EXECUTE FUNCTION assetline_no_truncate();

-- Row-level security for the six tables, as `npm run rls:policies` writes it (scripts/rls-policies.ts policySql(),
-- output pasted below unchanged) so this phase stays one migration (D-034).
-- Person
ALTER TABLE "Person" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Person" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS org_isolation ON "Person";
DROP POLICY IF EXISTS org_insert ON "Person";
DROP POLICY IF EXISTS org_select ON "Person";
DROP POLICY IF EXISTS org_update ON "Person";
DROP POLICY IF EXISTS org_delete ON "Person";
CREATE POLICY org_isolation ON "Person" FOR ALL USING ("orgId" = nullif(current_setting('app.org_id', true), '')::uuid) WITH CHECK ("orgId" = nullif(current_setting('app.org_id', true), '')::uuid);

-- Item
ALTER TABLE "Item" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Item" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS org_isolation ON "Item";
DROP POLICY IF EXISTS org_insert ON "Item";
DROP POLICY IF EXISTS org_select ON "Item";
DROP POLICY IF EXISTS org_update ON "Item";
DROP POLICY IF EXISTS org_delete ON "Item";
CREATE POLICY org_isolation ON "Item" FOR ALL USING ("orgId" = nullif(current_setting('app.org_id', true), '')::uuid) WITH CHECK ("orgId" = nullif(current_setting('app.org_id', true), '')::uuid);

-- Brief
ALTER TABLE "Brief" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Brief" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS org_isolation ON "Brief";
DROP POLICY IF EXISTS org_insert ON "Brief";
DROP POLICY IF EXISTS org_select ON "Brief";
DROP POLICY IF EXISTS org_update ON "Brief";
DROP POLICY IF EXISTS org_delete ON "Brief";
CREATE POLICY org_isolation ON "Brief" FOR ALL USING ("orgId" = nullif(current_setting('app.org_id', true), '')::uuid) WITH CHECK ("orgId" = nullif(current_setting('app.org_id', true), '')::uuid);

-- ReviewRound
ALTER TABLE "ReviewRound" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ReviewRound" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS org_isolation ON "ReviewRound";
DROP POLICY IF EXISTS org_insert ON "ReviewRound";
DROP POLICY IF EXISTS org_select ON "ReviewRound";
DROP POLICY IF EXISTS org_update ON "ReviewRound";
DROP POLICY IF EXISTS org_delete ON "ReviewRound";
CREATE POLICY org_isolation ON "ReviewRound" FOR ALL USING ("orgId" = nullif(current_setting('app.org_id', true), '')::uuid) WITH CHECK ("orgId" = nullif(current_setting('app.org_id', true), '')::uuid);

-- ReviewComment
ALTER TABLE "ReviewComment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ReviewComment" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS org_isolation ON "ReviewComment";
DROP POLICY IF EXISTS org_insert ON "ReviewComment";
DROP POLICY IF EXISTS org_select ON "ReviewComment";
DROP POLICY IF EXISTS org_update ON "ReviewComment";
DROP POLICY IF EXISTS org_delete ON "ReviewComment";
CREATE POLICY org_isolation ON "ReviewComment" FOR ALL USING ("orgId" = nullif(current_setting('app.org_id', true), '')::uuid) WITH CHECK ("orgId" = nullif(current_setting('app.org_id', true), '')::uuid);

-- StageEvent
ALTER TABLE "StageEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StageEvent" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS org_isolation ON "StageEvent";
DROP POLICY IF EXISTS org_insert ON "StageEvent";
DROP POLICY IF EXISTS org_select ON "StageEvent";
DROP POLICY IF EXISTS org_update ON "StageEvent";
DROP POLICY IF EXISTS org_delete ON "StageEvent";
CREATE POLICY org_isolation ON "StageEvent" FOR ALL USING ("orgId" = nullif(current_setting('app.org_id', true), '')::uuid) WITH CHECK ("orgId" = nullif(current_setting('app.org_id', true), '')::uuid);
