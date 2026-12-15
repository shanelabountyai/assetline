// Review-comment summary: optional AI behind a flag, deterministic fallback (R13, PRD §11).
// No live model calls: callers inject a model; tests and the demo use a fake.

export type CommentTag = 'copy' | 'brand' | 'legal' | 'visual' | 'data';

export interface ReviewComment {
  reviewer: string;
  tag: CommentTag;
  body?: string;
}

export interface SummaryModel {
  summarize(comments: readonly ReviewComment[]): string;
}

export interface CommentSummary {
  source: 'model' | 'template';
  text: string;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function templateSummary(comments: readonly ReviewComment[]): string {
  if (comments.length === 0) return 'No review comments.';
  const reviewers = new Set(comments.map((c) => c.reviewer)).size;
  const counts = new Map<string, number>();
  for (const c of comments) counts.set(c.tag, (counts.get(c.tag) ?? 0) + 1);
  const tags = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(([t, n]) => `${t} ${n}`)
    .join(', ');
  return `${plural(comments.length, 'comment')} from ${plural(reviewers, 'reviewer')}: ${tags}.`;
}

export function summarizeComments(
  comments: readonly ReviewComment[],
  opts: { aiEnabled: boolean; model?: SummaryModel },
): CommentSummary {
  if (opts.aiEnabled && opts.model) {
    try {
      const text = opts.model.summarize(comments);
      if (typeof text === 'string' && text.trim() !== '') return { source: 'model', text };
    } catch {
      // fall through to the template
    }
  }
  return { source: 'template', text: templateSummary(comments) };
}

/** Fake model for tests and the demo. Never calls a network. */
export function fakeModel(reply: string): SummaryModel {
  return { summarize: () => reply };
}
