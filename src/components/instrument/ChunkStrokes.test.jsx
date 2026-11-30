import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ChunkStrokes } from './ChunkStrokes';

const count = (html, re) => (html.match(re) || []).length;

describe('ChunkStrokes', () => {
  it('draws one stroke per chunk, coloured by state, the skipped one short', () => {
    const states = [...Array(6).fill('done'), 'skipped', 'done', 'live', 'todo'];
    const html = renderToStaticMarkup(<ChunkStrokes states={states} label="7 of 9 chunks" />);
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="7 of 9 chunks"');
    expect(count(html, /<line/g)).toBe(10);
    expect(count(html, /data-state="done"/g)).toBe(7);
    expect(count(html, /stroke:var\(--ins-lamp\)/g)).toBe(1);
    expect(count(html, /stroke:var\(--ins-faint\);stroke-width:1[;"]/g)).toBe(1);
    // The skipped stroke stops at 65% of the height (y2 = 11 × 0.35).
    expect(html).toMatch(/data-state="skipped"[^>]*y2="3.8[45]/);
    expect(html).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });

  it('is unchanged by maxWidth until the tally reaches it', () => {
    const states = ['done', 'live'];
    const html = renderToStaticMarkup(<ChunkStrokes states={states} label="1 of 2" maxWidth={72} />);
    expect(html).toBe(renderToStaticMarkup(<ChunkStrokes states={states} label="1 of 2" />));
    // One 6px pitch plus the stroke's lean and its end room.
    expect(Number(html.match(/width="([\d.]+)"/)[1])).toBeCloseTo(14.05);
  });

  it.each([30, 45])('packs %i chunks into maxWidth as a hatch rule', (n) => {
    const states = [...Array(12).fill('done'), 'live', ...Array(n - 13).fill('todo')];
    const label = `12 of ${n} chunks done, chunk 13 running`;
    const html = renderToStaticMarkup(<ChunkStrokes states={states} label={label} maxWidth={72} />);
    expect(Number(html.match(/width="([\d.]+)"/)[1])).toBeLessThanOrEqual(72);
    expect(html).toContain(`aria-label="${label}"`);
    expect(count(html, /<line/g)).toBe(n);
    expect(count(html, /data-state="done"/g)).toBe(12);
    expect(count(html, /stroke:var\(--color-foreground\);stroke-width:1[;"]/g)).toBe(12);
    expect(count(html, /stroke:var\(--ins-lamp\);stroke-width:1[;"]/g)).toBe(1);
    expect(count(html, /stroke:var\(--ins-faint\);stroke-width:0\.7[;"]/g)).toBe(n - 13);
    expect(html).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});
