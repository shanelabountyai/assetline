// Transition guard (PRD §6.6, check order: invalid → role → assignment/ownership → guards).
import { briefCompleteness, type BriefInput } from './intake.ts';
import type { EndState, Stage } from './policy.ts';

export type Role = 'requester' | 'producer' | 'reviewer' | 'ops_lead';
export type State = Stage | EndState;

export type DenyReason =
  | 'invalid_transition'
  | 'role_not_allowed'
  | 'not_assigned_reviewer'
  | 'not_own_item'
  | 'brief_incomplete'
  | 'no_reviewer_assigned';

export interface Actor {
  id: string;
  role: Role;
}

export interface ItemState {
  state: State;
  requesterId: string;
  reviewerId?: string;
  brief?: BriefInput;
}

export type TransitionResult = { allowed: true; to: State } | { allowed: false; reason: DenyReason };

const OPEN: readonly Stage[] = ['brief', 'production', 'review', 'publish'];

export function canTransition(item: ItemState, to: State, actor: Actor): TransitionResult {
  const from = item.state;
  const deny = (reason: DenyReason): TransitionResult => ({ allowed: false, reason });
  const ok: TransitionResult = { allowed: true, to };

  if (!(OPEN as readonly string[]).includes(from)) return deny('invalid_transition');

  if (to === 'cancelled') {
    if (actor.role === 'ops_lead') return ok;
    if (actor.role === 'requester' && from === 'brief') {
      return actor.id === item.requesterId ? ok : deny('not_own_item');
    }
    return deny('role_not_allowed');
  }

  const key = `${from}->${to}`;
  switch (key) {
    case 'brief->production':
      if (actor.role !== 'ops_lead') return deny('role_not_allowed');
      return briefCompleteness(item.brief ?? {}).complete ? ok : deny('brief_incomplete');
    case 'production->review':
      if (actor.role !== 'producer' && actor.role !== 'ops_lead') return deny('role_not_allowed');
      return item.reviewerId ? ok : deny('no_reviewer_assigned');
    case 'review->production':
    case 'review->publish':
      if (actor.role !== 'reviewer') return deny('role_not_allowed');
      return actor.id === item.reviewerId ? ok : deny('not_assigned_reviewer');
    case 'publish->published':
      return actor.role === 'producer' || actor.role === 'ops_lead' ? ok : deny('role_not_allowed');
    default:
      return deny('invalid_transition');
  }
}
