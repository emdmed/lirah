import { describe, it, expect, vi } from 'vitest';

const invoke = vi.fn();
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...a) => invoke(...a) }));

const { artifactTitle, savedDate, fileSize, readArtifactTitle } = await import('./artifactFiles.js');

describe('artifactTitle', () => {
  it('reads the title, with entities decoded and whitespace collapsed', () => {
    expect(artifactTitle('<html><head><TITLE lang="en">\n  Tabs &amp; panes\n</TITLE></head>')).toBe('Tabs & panes');
  });

  it('is empty without a title, or with one past the first 8 KB', () => {
    expect(artifactTitle('<html><body>hi</body></html>')).toBe('');
    expect(artifactTitle(null)).toBe('');
    expect(artifactTitle(`${' '.repeat(8192)}<title>late</title>`)).toBe('');
  });
});

describe('savedDate and fileSize', () => {
  it('formats a save time, with or without the hour', () => {
    const at = new Date(2026, 10, 14, 23, 35).getTime();
    expect(savedDate(at)).toBe('Nov 14');
    expect(savedDate(at, true)).toBe('Nov 14, 23:35');
    expect(savedDate(new Date(2026, 10, 14, 0, 5).getTime(), true)).toBe('Nov 14, 00:05');
  });

  it('formats sizes', () => {
    expect(fileSize(512)).toBe('512 B');
    expect(fileSize(19 * 1024 + 300)).toBe('19 KB');
    expect(fileSize(1.4 * 1024 * 1024)).toBe('1.4 MB');
  });
});

describe('readArtifactTitle', () => {
  it('reads once per name and save time', async () => {
    invoke.mockResolvedValue('<title>One</title>');
    expect(await readArtifactTitle('/r', 'a.html', 1)).toBe('One');
    expect(await readArtifactTitle('/r', 'a.html', 1)).toBe('One');
    expect(invoke).toHaveBeenCalledTimes(1);
    invoke.mockResolvedValue('<p>no title</p>');
    expect(await readArtifactTitle('/r', 'a.html', 2)).toBe('');
    expect(invoke).toHaveBeenCalledTimes(2);
  });
});
