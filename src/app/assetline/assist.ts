import {
  briefGapSuggestion, fakeModel, summarizeComments,
  type BriefField, type BriefGapModel, type BriefGapSuggestion, type CommentSummary, type CommentTag, type ReviewComment,
} from '@/assetline/engine';
import { env } from '@/core/env';
import fixture from './fake-model.json';

// The AI assist's flag and its only model (PHASE-4-PLAN, D-085 to D-089). On only when AI_ENABLED=1 (PRD design rule 7:
// off unless the flag is on). There is no provider here: the "model" is a fake that returns the fixture text written for
// an org's item, and with no fixture, one written for other facts (D-100), a blank reply or a throw the Phase 1 template runs. Nothing here writes anything.

/** The template's AI flag read the assetline way: on only for '1' (D-085). */
export const aiEnabled = (value: string | undefined = env.AI_ENABLED): boolean => value === '1';

/** Fixture text by org slug, then item code (D-097): an item code is unique only within its org. */
type ByItem<T> = Record<string, Record<string, T>>;
/** `writtenFor` holds the facts each text describes: the comments' tags, or the missing fields (D-100). */
type Fixture = { summary: ByItem<string>; briefGap: ByItem<string>; writtenFor: { summary: ByItem<string[]>; briefGap: ByItem<string[]> } };
const F = fixture as Fixture;

/** The fixture text for an item, only while the item's facts are the ones it was written for (any order); else undefined. */
function fixtureText(kind: 'summary' | 'briefGap', org: string, code: string, facts: readonly string[]): string | undefined {
  const expected = F.writtenFor[kind][org]?.[code];
  return expected && [...expected].sort().join() === [...facts].sort().join() ? F[kind][org]?.[code] : undefined;
}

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
  const reply = fixtureText('summary', org, code, input.map((c) => c.tag));
  return summarizeComments(input, { aiEnabled: ai, model: reply ? fakeModel(reply) : undefined });
}

/** The brief-gap suggestion for one item's missing R12 fields (D-089). */
export function briefGapFor(org: string, code: string, missing: readonly BriefField[], ai = aiEnabled()): BriefGapSuggestion {
  const reply = fixtureText('briefGap', org, code, missing);
  const model: BriefGapModel | undefined = reply ? { suggest: () => reply } : undefined;
  return briefGapSuggestion(missing, { aiEnabled: ai, model });
}
