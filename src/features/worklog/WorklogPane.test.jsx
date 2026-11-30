import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { WorklogList } from './WorklogPane';

const at = new Date(2026, 10, 30, 9, 5).getTime();
const entry = (id, mins, files) => ({
  id,
  at,
  prompt: `prompt ${id}`,
  endedAt: mins == null ? undefined : at + mins * 60000,
  files: mins == null ? undefined : Array.from({ length: files }, (_, i) => `f${i}`),
});

describe('WorklogList', () => {
  it('draws a running entry gold and the others in ink', () => {
    const html = renderToStaticMarkup(<WorklogList entries={[entry('a', 4, 4), entry('b', 60, 1), entry('c', 2, 0), entry('d')]} />);
    // 4 + 4.5 × 4 minutes.
    expect(html).toMatch(/title="4m · 4 files"[^>]*><span[^>]*data-mark="dash" style="width:22px/);
    expect(html).toMatch(/title="60m · 1 file"[^>]*><span[^>]*data-mark="dash" style="width:38px/);
    expect(html).toMatch(/title="2m · talk"[^>]*><span[^>]*data-mark="dot" style="width:1\.5px/);
    expect(html).toMatch(/title="running"[^>]*><span[^>]*data-mark="dot" style="[^"]*background:var\(--ins-lamp\)/);
    expect((html.match(/var\(--ins-lamp\)/g) || []).length).toBe(1);
    expect((html.match(/background:var\(--ins-legend\)/g) || []).length).toBe(3);
  });

  it('heads each day with its weekday and sums', () => {
    const html = renderToStaticMarkup(<WorklogList entries={[entry('a', 9, 4), entry('b', 90, 1), entry('d')]} />);
    expect(html).toContain(new Date(at).toLocaleDateString(undefined, { weekday: 'long' }));
    expect(html).toContain('3 prompts · busiest 09:00 · 1h 39m working');
  });
});
