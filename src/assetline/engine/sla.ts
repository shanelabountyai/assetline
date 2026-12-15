// Stage age and SLA status (PRD R4–R6, R14).
import { addBusinessDays, businessDaysBetween, effectiveStart } from './calendar.ts';
import { DEFAULT_POLICY, slaFor, type AssetType, type Policy, type Priority, type Stage } from './policy.ts';

export type SlaStatus = 'on_track' | 'due_today' | 'breached';

export interface StageClockInput {
  stage: Stage;
  /** Priority at the moment the item entered this stage (R14). */
  priority: Priority;
  assetType?: AssetType;
  enteredOn: string;
  asOf: string;
}

export interface StageClock {
  sla: number;
  age: number;
  dueDate: string;
  status: SlaStatus;
  daysOver: number;
}

export function stageAge(enteredOn: string, asOf: string, policy: Policy = DEFAULT_POLICY): number {
  return businessDaysBetween(effectiveStart(enteredOn, policy.holidays), asOf, policy.holidays);
}

export function slaStatus(age: number, sla: number): { status: SlaStatus; daysOver: number } {
  if (age < sla) return { status: 'on_track', daysOver: 0 };
  if (age === sla) return { status: 'due_today', daysOver: 0 };
  return { status: 'breached', daysOver: age - sla };
}

export function stageClock(input: StageClockInput, policy: Policy = DEFAULT_POLICY): StageClock {
  const sla = slaFor(input.stage, input.priority, input.assetType, policy);
  const age = stageAge(input.enteredOn, input.asOf, policy);
  const dueDate = addBusinessDays(input.enteredOn, sla, policy.holidays);
  return { sla, age, dueDate, ...slaStatus(age, sla) };
}
