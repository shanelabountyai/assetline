import {
  briefGapSuggestion, fakeModel, summarizeComments,
  type BriefField, type BriefGapModel, type BriefGapSuggestion, type CommentSummary, type CommentTag, type ReviewComment,
} from '@/assetline/engine';
import { env } from '@/core/env';
import fixture from './fake-model.json';

// The AI assist's flag and its only model (PHASE-4-PLAN, D-085 to D-089). On only when AI_ENABLED=1 (PRD design rule 7:
// off unless the flag is on). There is no provider here: the "model" is a fake that returns the fixture text written for
// an org's item, and with no fixture, a blank reply or a throw the Phase 1 template runs. Nothing here writes anything.

/** The template's AI flag read the assetline way: on only for '1' (D-085). */
export const aiEnabled = (value: string | undefined = env.AI_ENABLED): boolean => value === '1';

/** Fixture text by org slug, then item code (D-097): an item code is unique only within its org. */
type Fixture = { summary: Record<string, Record<string, string>>; briefGap: Record<string, Record<string, string>> };
const F = fixture as Fixture;

/** PRD design rule 7's labels. */
export const SOURCE_LABEL = { model: 'AI-assisted (fake model in demo)', summary: 'Template summary', suggestion: 'Template suggestion' } as const;

const TAGS: readonly CommentTag[] = ['copy', 'brand', 'legal', 'visual', 'data'];
const isTag = (t: string): t is CommentTag => (TAGS as readonly string[]).includes(t);

/** R13 for one item's comments (all rounds, D-088). */
export function commentSummaryFor(org: string, code: string, comments: readonly { reviewer: string; tag: string }[], ai = aiEnabled()): CommentSummary {
  const input: ReviewComment[] = comments.map((c) => {
    if (!isTag(c.tag)) throw new Error(`${code}: unexpected comment tag ${c.tag}`);
    return { reviewer: c.reviewer, tag: c.tag };
  });
  const reply = F.summary[org]?.[code];
  return summarizeComments(input, { aiEnabled: ai, model: reply ? fakeModel(reply) : undefined });
}

/** The brief-gap suggestion for one item's missing R12 fields (D-089). */
export function briefGapFor(org: string, code: string, missing: readonly BriefField[], ai = aiEnabled()): BriefGapSuggestion {
  const reply = F.briefGap[org]?.[code];
  const model: BriefGapModel | undefined = reply ? { suggest: () => reply } : undefined;
  return briefGapSuggestion(missing, { aiEnabled: ai, model });
}
