import { describe, expect, it } from 'vitest';
import { asOfFrom } from '@/app/o/[org]/assetline/ui';

// The pages' as-of date (D-049) is bounded (D-099): the engines step one calendar day at a time, so a far-off year in the
// address kept the server busy for seconds per item. Outside the bound it reads as today, like any other invalid date.
const T = '2027-01-14';
const at = (asOf: string | string[] | undefined) => asOfFrom({ asOf }, T);

describe('asOfFrom', () => {
  it('takes a real date up to 5 calendar years either side of today', () => {
    for (const d of ['2027-01-13', '2026-02-28', '2032-12-31', '2022-01-01']) expect(at(d), d).toEqual({ asOf: d, today: T, chosen: true });
  });
  it('reads a date further off as today', () => {
    for (const d of ['2033-01-01', '2021-12-31', '9998-01-01', '9999-12-31', '0001-01-01']) expect(at(d), d).toEqual({ asOf: T, today: T, chosen: false });
  });
  it('still reads a missing, repeated or unreal date as today', () => {
    for (const d of [undefined, '', '2027-02-30', '<script>', ['2027-01-13', '2027-01-12']]) expect(at(d), String(d)).toEqual({ asOf: T, today: T, chosen: false });
  });
});
