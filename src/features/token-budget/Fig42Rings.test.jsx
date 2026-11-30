import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Fig42Rings } from './Fig42Rings';

// Figure reads the figures setting through a client-only store; draw children bare.
vi.mock('@/components/instrument/figure', async (orig) => ({
  ...(await orig()),
  Figure: ({ children, label, title }) => <svg aria-label={label}><title>{title}</title>{children}</svg>,
  useFigureCompact: () => false,
}));

const count = (html, re) => (html.match(re) || []).length;

describe('Fig42Rings', () => {
  it('draws a dot per 1k, the added ones gold, and keeps every number in the label', () => {
    const breakdown = { total_tokens: 30_400, groups: [{ group: 'results', tokens: 20_000 }, { group: 'calls', tokens: 10_000 }, { group: 'images', tokens: 400 }] };
    const prev = { total_tokens: 27_400, groups: [{ group: 'results', tokens: 17_000 }, { group: 'calls', tokens: 10_000 }] };
    const html = renderToStaticMarkup(<Fig42Rings breakdown={breakdown} prev={prev} window={200_000} />);
    // Two rings: 120 + 108 slots, 30 of them lit, 3 of those gold.
    expect(count(html, /r="0.6"/g)).toBe(228 - 30);
    expect(count(html, /r="1.3" style="fill:var\(--ins-lamp\)"/g)).toBe(3);
    expect(html).toContain('aria-label="context 15% · 30.4k / 200k · tool results 20k · tool calls 10k · +1 more 400 · 170k left · 15% · +3k last turn"');
    expect(html).toContain('FIG.42 · CONTEXT · WHAT FILLS IT');
  });

  it('is one line of text without a breakdown', () => {
    expect(renderToStaticMarkup(<Fig42Rings window={200_000} used={124_000} />)).toBe('<p>context 62% · 124k / 200k</p>');
  });
});
