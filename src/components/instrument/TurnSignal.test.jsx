import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { TurnSignal } from './TurnSignal';

const turn = (n, mins, files, running) => ({
  n,
  startedAt: 0,
  endedAt: running ? null : mins * 60000,
  edited: new Set(Array.from({ length: files }, (_, i) => `f${i}`)),
});

describe('TurnSignal', () => {
  it('draws a dash for a turn that edited files and a dot for one that did not', () => {
    const html = renderToStaticMarkup(
      <TurnSignal turns={[turn(6, 1, 0), turn(7, 9, 4), turn(8, 60, 1), turn(9, 2, 1, true)]} now={2 * 60000} />,
    );
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="last 4 turns, 3 edited files, one running"');
    expect(html).toMatch(/title="turn 6 · talk" data-mark="dot" style="width:2px;height:2px/);
    // 6 + 1.6 × 9 minutes.
    expect(html).toMatch(/title="turn 7 · 9m · 4 files" data-mark="dash" style="width:20.4px;height:5px/);
    expect(html).toMatch(/title="turn 8 · 60m · 1 file" data-mark="dash" style="width:28px/);
    expect((html.match(/var\(--ins-lamp\)/g) || []).length).toBe(1);
    expect(html).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });

  it('draws nothing without turns', () => {
    expect(renderToStaticMarkup(<TurnSignal turns={[]} />)).toBe('');
  });
});
