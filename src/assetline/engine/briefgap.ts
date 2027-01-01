// Brief-gap suggestion (PRD §11, PHASE-4-PLAN K, D-089): which R12 fields are missing and what to ask the requester.
// Same pattern as the R13 comment summary: an injected model behind a flag, a deterministic template whenever the flag is
// off, the model throws or returns blank. The text is a suggestion for a person; it never sets a field.
import { REQUIRED_BRIEF_FIELDS, type BriefField } from './intake.ts';

/** One question per R12 field (rules are data). */
export const BRIEF_GAP_QUESTIONS: Readonly<Record<BriefField, string>> = {
  title: 'What should the asset be called?',
  assetType: 'Which asset type is it?',
  channel: 'Where will it run?',
  audience: 'Who is it for?',
  keyMessage: 'What one thing should they take away?',
  neededBy: 'When is it needed?',
  requester: 'Who is asking for it?',
};

const LABELS: Readonly<Record<BriefField, string>> = {
  title: 'title',
  assetType: 'asset type',
  channel: 'channel',
  audience: 'audience',
  keyMessage: 'key message',
  neededBy: 'needed by',
  requester: 'requester',
};

export interface BriefGapModel {
  suggest(missing: readonly BriefField[]): string;
}

export interface BriefGapSuggestion {
  source: 'model' | 'template';
  text: string;
}

/** The template text. Fields in R12 order whatever the input order. */
export function templateBriefGap(missing: readonly BriefField[]): string {
  const ordered = REQUIRED_BRIEF_FIELDS.filter((f) => missing.includes(f));
  if (ordered.length === 0) return 'Brief complete: nothing to ask.';
  const n = ordered.length;
  return (
    `Missing ${n} of ${REQUIRED_BRIEF_FIELDS.length} fields: ${ordered.map((f) => LABELS[f]).join(', ')}. ` +
    `Ask the requester: ${ordered.map((f) => BRIEF_GAP_QUESTIONS[f]).join(' ')}`
  );
}

export function briefGapSuggestion(
  missing: readonly BriefField[],
  opts: { aiEnabled: boolean; model?: BriefGapModel },
): BriefGapSuggestion {
  const ordered = REQUIRED_BRIEF_FIELDS.filter((f) => missing.includes(f));
  if (ordered.length > 0 && opts.aiEnabled && opts.model) {
    try {
      const text = opts.model.suggest(ordered);
      if (typeof text === 'string' && text.trim() !== '') return { source: 'model', text };
    } catch {
      // fall through to the template
    }
  }
  return { source: 'template', text: templateBriefGap(ordered) };
}
