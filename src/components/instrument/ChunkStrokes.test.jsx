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
});
