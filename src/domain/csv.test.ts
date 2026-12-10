import { describe, expect, it } from 'vitest';
import { toCsv } from './csv';

describe('toCsv', () => {
  it('escapes quotes, commas and newlines and guards formulas', () => {
    const csv = toCsv(
      [{ a: 'x,y', b: 'say "hi"', c: '=SUM(A1)', d: 3 }],
      [
        { header: 'A', value: (r) => r.a },
        { header: 'B', value: (r) => r.b },
        { header: 'C', value: (r) => r.c },
        { header: 'D', value: (r) => r.d },
      ],
    );
    expect(csv).toBe('A,B,C,D\r\n"x,y","say ""hi""",\'=SUM(A1),3\r\n');
  });
});
