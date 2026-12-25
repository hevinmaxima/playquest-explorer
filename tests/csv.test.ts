import { expect, it } from 'vitest';
import { toCsv } from '@/lib/csv';
import { game } from './helpers';

it('exports text safely', () => {
  const [header, row] = [...toCsv([game({ title: '=HYPERLINK("http://x")', developer: 'A, "B"', rating: null, genre: 'ROLE_PLAYING' })])];
  expect(header!.startsWith('\uFEFFTitle,Developer,Genre')).toBe(true);
  expect(row!.startsWith(`"'=HYPERLINK(""http://x"")","A, ""B""",Role Playing (RPG),,`)).toBe(true);
  expect(row!.endsWith('\r\n')).toBe(true);
});
