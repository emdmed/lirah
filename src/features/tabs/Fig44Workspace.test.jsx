import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Fig44Workspace, bodyAngle, bodyRadius, orbitBodies, pickLabels } from './Fig44Workspace';

// useFigureCompact reads the figures setting through a client-only store.
vi.mock('@/components/instrument/figure', async (orig) => ({ ...(await orig()), useFigureCompact: () => false }));
// DiffBar (for compactCount) loads the calibrated kit, which needs a window.
vi.mock('@/components/instrument/calibrated', () => ({}));
vi.mock('@/components/instrument/useCalSvg', () => ({}));

const ORBIT = { cx: 100, cy: 50, rx: 60, ry: 30 };
const tab = (i, lines = 0, state = null) => ({ id: `t${i}`, name: `Tab ${i}`, lines, state });

describe('FIG.44 geometry', () => {
  it('spreads 3 tabs round the orbit from 12 o\'clock, with ordinals outside it', () => {
    const bodies = orbitBodies([tab(1), tab(2, 99), tab(3)], ORBIT);
    expect([1, 2, 3].map((i) => bodyAngle(i, 3))).toEqual([-90, 30, 150]);
    expect(bodies[0].x).toBeCloseTo(100);
    expect(bodies[0].y).toBeCloseTo(20);
    expect(bodies[1].x).toBeGreaterThan(100);
    expect(bodies[2].x).toBeLessThan(100);
    expect(bodies[0].ordinal.y).toBeLessThan(bodies[0].y);
    expect(bodies[0].r).toBeCloseTo(2.2);
    expect(bodies[1].r).toBeCloseTo(bodyRadius(99));
    expect(bodyRadius(99)).toBeCloseTo(4.3);
  });

  it('drops the ordinals past 12 tabs and keeps 20 bodies apart', () => {
    const twelve = orbitBodies(Array.from({ length: 12 }, (_, i) => tab(i)), ORBIT);
    expect(twelve.every((b) => b.ordinal)).toBe(true);
    const bodies = orbitBodies(Array.from({ length: 20 }, (_, i) => tab(i)), ORBIT);
    expect(bodies.every((b) => b.ordinal === null)).toBe(true);
    expect(new Set(bodies.map((b) => `${b.x.toFixed(1)},${b.y.toFixed(1)}`)).size).toBe(20);
  });

  it('labels waiting tabs first, then live, then the biggest diffs, three at most', () => {
    const bodies = orbitBodies([tab(1, 500), tab(2, 18_000), tab(3, 0, 'live'), tab(4), tab(5, 2, 'wait')], ORBIT);
    expect(pickLabels(bodies).map((b) => b.id)).toEqual(['t5', 't3', 't2']);
    expect(pickLabels(orbitBodies([tab(1), tab(2, 7)], ORBIT)).map((b) => b.id)).toEqual(['t2']);
  });
});

describe('Fig44Workspace', () => {
  it('draws a button per tab, the labels and the totals', () => {
    const tabs = [{ ...tab(1, 18_000), name: 'Alkor' }, tab(2, 0, 'live'), tab(3, 12_000, 'wait'), tab(4)];
    const html = renderToStaticMarkup(<Fig44Workspace tabs={tabs} workspace="main" width={300} />);
    expect((html.match(/role="button"/g) || []).length).toBe(4);
    expect(html).toContain('aria-label="1 Alkor, +18k lines"');
    expect(html).toContain('NEEDS YOU');
    expect(html).toContain('WORKING');
    expect(html).toContain('30k in 2 tabs');
  });

  it('draws nothing without tabs', () => {
    expect(renderToStaticMarkup(<Fig44Workspace tabs={[]} width={300} />)).toBe('');
  });
});
