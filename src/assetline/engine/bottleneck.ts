// Board totals and bottleneck ranking by stage and reviewer (R11).
import { stageClock, type SlaStatus } from './sla.ts';
import { DEFAULT_POLICY, STAGES, type AssetType, type Policy, type Priority, type Stage } from './policy.ts';

export interface OpenItem {
  id: string;
  stage: Stage;
  priority: Priority;
  assetType?: AssetType;
  stageEnteredOn: string;
  reviewer?: string;
}

export interface ItemClock extends OpenItem {
  age: number;
  sla: number;
  status: SlaStatus;
  daysOver: number;
}

export interface GroupRow {
  key: string;
  items: number;
  breached: number;
  dueToday: number;
  daysOver: number;
  totalAge: number;
}

export interface BoardView {
  items: ItemClock[];
  totals: { open: number; breached: number; dueToday: number; onTrack: number };
  stages: GroupRow[];
  reviewers: GroupRow[];
  topStage: string | null;
  topReviewer: string | null;
}

function emptyRow(key: string): GroupRow {
  return { key, items: 0, breached: 0, dueToday: 0, daysOver: 0, totalAge: 0 };
}

function add(row: GroupRow, c: ItemClock): void {
  row.items++;
  row.totalAge += c.age;
  row.daysOver += c.daysOver;
  if (c.status === 'breached') row.breached++;
  if (c.status === 'due_today') row.dueToday++;
}

function rank(rows: GroupRow[], tie: (a: GroupRow, b: GroupRow) => number): GroupRow[] {
  return [...rows].sort(
    (a, b) => b.daysOver - a.daysOver || b.breached - a.breached || b.totalAge - a.totalAge || tie(a, b),
  );
}

export function boardView(items: readonly OpenItem[], asOf: string, policy: Policy = DEFAULT_POLICY): BoardView {
  const clocks: ItemClock[] = items.map((it) => {
    const c = stageClock(
      { stage: it.stage, priority: it.priority, assetType: it.assetType, enteredOn: it.stageEnteredOn, asOf },
      policy,
    );
    return { ...it, age: c.age, sla: c.sla, status: c.status, daysOver: c.daysOver };
  });

  const stageRows = new Map<string, GroupRow>(STAGES.map((s) => [s, emptyRow(s)]));
  const reviewerRows = new Map<string, GroupRow>();
  for (const c of clocks) {
    add(stageRows.get(c.stage)!, c);
    if (c.stage === 'review' && c.reviewer) {
      if (!reviewerRows.has(c.reviewer)) reviewerRows.set(c.reviewer, emptyRow(c.reviewer));
      add(reviewerRows.get(c.reviewer)!, c);
    }
  }

  const stages = rank([...stageRows.values()], (a, b) => STAGES.indexOf(a.key as Stage) - STAGES.indexOf(b.key as Stage));
  const reviewers = rank([...reviewerRows.values()], (a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  const top = (rows: GroupRow[]) => (rows.length > 0 && rows[0]!.daysOver > 0 ? rows[0]!.key : null);

  return {
    items: clocks,
    totals: {
      open: clocks.length,
      breached: clocks.filter((c) => c.status === 'breached').length,
      dueToday: clocks.filter((c) => c.status === 'due_today').length,
      onTrack: clocks.filter((c) => c.status === 'on_track').length,
    },
    stages,
    reviewers,
    topStage: top(stages),
    topReviewer: top(reviewers),
  };
}
