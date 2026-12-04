import { describe, expect, it } from 'vitest';
import { refuseSandboxed } from './sandboxRefusal';

describe('refuseSandboxed', () => {
  it('refuses tabs.send from a sandboxed tab', () => {
    expect(() => refuseSandboxed('tabs.send', true)).toThrow(/sandboxed/);
  });

  it('lets unsandboxed callers and harmless commands through', () => {
    expect(() => refuseSandboxed('tabs.send', false)).not.toThrow();
    expect(() => refuseSandboxed('tabs.list', true)).not.toThrow();
  });
});
