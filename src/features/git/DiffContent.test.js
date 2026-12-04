import { describe, expect, it } from 'vitest';
import { buildDiffRows } from './DiffContent';

describe('buildDiffRows', () => {
  it('drops the empty row after a trailing newline in a new file', () => {
    const { oldLines, newLines } = buildDiffRows('', 'a\nb\n', true, false);
    expect(newLines.map((l) => l.content)).toEqual(['a', 'b']);
    expect(oldLines).toHaveLength(2);
  });

  it('drops the empty row after a trailing newline in a deleted file', () => {
    expect(buildDiffRows('a\nb\n', '', false, true).oldLines).toHaveLength(2);
  });
});
