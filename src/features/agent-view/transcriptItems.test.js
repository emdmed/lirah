import { describe, expect, it } from 'vitest';

import { parseSkills, rankSkills } from './skills';
import { appendRecords, editDelta, groupTurns, isTuiCommand, replyTag, showAgentView, trimTurns } from './transcriptItems';

const user = (content, extra) => ({ type: 'user', content, ...extra });
const assistant = (...content) => ({ type: 'assistant', content });
const toolUse = (id, name, input = {}) => ({ type: 'tool_use', id, name, input });
const toolResult = (id, content, is_error) => ({ type: 'tool_result', tool_use_id: id, content, is_error });

describe('replyTag', () => {
  it('reads a flag or a suggestion at the start of a line, and nothing else', () => {
    expect(replyTag('⚠ F1: the list fix')).toEqual({ flag: true, label: 'F1', rest: 'the list fix' });
    expect(replyTag('⚠️ F12:')).toEqual({ flag: true, label: 'F12', rest: '' });
    expect(replyTag('R2: drop it')).toEqual({ flag: false, label: 'R2', rest: 'drop it' });
    expect(replyTag('R2')).toMatchObject({ label: 'R2' });
    expect(replyTag('Decision: R2')).toEqual({ flag: false, label: 'Decision', rest: 'R2' });
    expect(replyTag('Assumed: dark theme')).toMatchObject({ flag: false, label: 'Assumed' });
    expect(replyTag('Decision was easy')).toBeNull();
    expect(replyTag('R2D2 is a robot')).toBeNull();
    expect(replyTag('See F1: above')).toBeNull();
  });
});

describe('appendRecords', () => {
  it('returns the same array when nothing is new', () => {
    const items = [{ kind: 'prompt', text: 'hi' }];
    expect(appendRecords(items, [])).toBe(items);
  });

  it('turns a split assistant message into rows and pairs results across other records', () => {
    const items = appendRecords([], [
      user('fix it'),
      assistant({ type: 'thinking', thinking: '' }),
      assistant({ type: 'text', text: 'Looking.' }),
      assistant(toolUse('a', 'Read', { file_path: '/x' })),
      assistant(toolUse('b', 'Bash', { command: 'ls' })),
      user([toolResult('b', [{ type: 'text', text: 'out' }, { type: 'image' }])]),
      user([toolResult('a', 'boom', true)]),
    ]);
    expect(items.map((i) => i.kind)).toEqual(['prompt', 'text', 'tool', 'tool']);
    expect(items[2]).toMatchObject({ name: 'Read', result: 'boom', isError: true });
    expect(items[3]).toMatchObject({ name: 'Bash', result: 'out\n[image]', isError: false });
  });

  it('keeps earlier rows untouched when a later read answers a tool', () => {
    const first = appendRecords([], [assistant(toolUse('a', 'Bash'))]);
    const second = appendRecords(first, [user([toolResult('a', '')])]);
    expect(first[0].result).toBeNull();
    expect(second[0].result).toBe('');
  });

  it('skips records that are not conversation', () => {
    const items = appendRecords([], [
      user('hidden', { isMeta: true }),
      user('side', { isSidechain: true }),
      user('<command-name>/clear</command-name>'),
      user('<local-command-caveat>Caveat</local-command-caveat>'),
      user([{ type: 'text', text: 'look' }, { type: 'image' }]),
    ]);
    expect(items).toEqual([{ kind: 'prompt', text: 'look' }]);
    expect(appendRecords([], [user([{ type: 'image' }])])).toEqual([{ kind: 'prompt', text: '[image]' }]);
  });

  it('marks compaction once and an interrupt', () => {
    const items = appendRecords([], [
      { type: 'system', subtype: 'compact_boundary' },
      user('summary of before', { isCompactSummary: true }),
      user([{ type: 'text', text: '[Request interrupted by user for tool use]' }]),
    ]);
    expect(items).toEqual([{ kind: 'marker', text: 'context compacted' }, { kind: 'marker', text: 'interrupted' }]);
  });
});

describe('groupTurns', () => {
  it('groups rows under their prompt, tool stretches as one run, with the turn\'s span', () => {
    const at = (s) => ({ timestamp: `2026-11-08T10:00:${s}.000Z` });
    const items = appendRecords([], [
      { ...assistant({ type: 'text', text: 'resumed' }), ...at('00') },
      { ...user('fix it'), ...at('10') },
      { ...assistant(toolUse('a', 'Read'), toolUse('b', 'Bash')), ...at('11') },
      { ...user([toolResult('a', 'x'), toolResult('b', 'y')]), ...at('15') },
      { ...assistant({ type: 'text', text: 'Done.' }), ...at('20') },
      { ...user('thanks'), ...at('30') },
    ]);
    const turns = groupTurns(items);
    expect(turns.map((t) => [t.n, t.prompt?.text, t.steps.length])).toEqual([[0, undefined, 1], [1, 'fix it', 2], [2, 'thanks', 0]]);
    expect(turns[1].steps[0].tools.map((t) => t.name)).toEqual(['Read', 'Bash']);
    expect(turns[1].steps[0].tools[0].doneAt - turns[1].steps[0].tools[0].at).toBe(4000);
    expect(turns[1].end - turns[1].start).toBe(10000);
  });
});

describe('editDelta', () => {
  it('counts only the lines that changed', () => {
    expect(editDelta('a\nb\nc', 'a\nx\ny\nc')).toEqual({ removed: 1, added: 2 });
    expect(editDelta('', 'a\nb')).toEqual({ removed: 0, added: 2 });
    expect(editDelta('a\nb', 'a\nb')).toEqual({ removed: 0, added: 0 });
  });
});

describe('a skill run as a slash command', () => {
  it('is a prompt of its name and arguments, and a built-in is none', () => {
    const rows = appendRecords([], [
      user('<command-message>impeccable:impeccable</command-message>\n<command-name>/impeccable:impeccable</command-name>\n<command-args>polish the tabs</command-args>'),
      user('<command-message>run</command-message>\n<command-name>/run</command-name>'),
      user('<command-name>/clear</command-name>\n<command-message>clear</command-message>'),
    ]);
    expect(rows).toMatchObject([{ kind: 'prompt', text: '/impeccable:impeccable polish the tabs', skill: true }, { kind: 'prompt', text: '/run', skill: true }]);
    expect(rows).toHaveLength(2);
  });
});

describe('skills', () => {
  it('reads a listing and ranks what was typed', () => {
    const list = parseSkills('- impeccable:impeccable: Use to design\n  more text\n- animate: Build an animation\n- improve-animations: Survey\n- bare');
    expect(list).toEqual({ 'impeccable:impeccable': 'Use to design', animate: 'Build an animation', 'improve-animations': 'Survey', bare: '' });
    expect(rankSkills(list, 'impecc').map((s) => s.name)).toEqual(['impeccable:impeccable']);
    expect(rankSkills(list, 'anim').map((s) => s.name)).toEqual(['animate', 'improve-animations']);
    expect(rankSkills(list, '')).toHaveLength(4);
    expect(appendRecords([], [{ type: 'skills', content: '- a: x' }])).toEqual([]);
  });
});

describe('isTuiCommand', () => {
  it('is a slash command that answers in the TUI', () => {
    expect(isTuiCommand('/model')).toBe(true);
    expect(isTuiCommand(' /resume last\n')).toBe(true);
    expect(isTuiCommand('/clear')).toBe(false);
    expect(isTuiCommand('/compact keep the plan')).toBe(false);
    expect(isTuiCommand('/home/me/file.js is broken')).toBe(false);
    expect(isTuiCommand('fix /model')).toBe(false);
  });
});

describe('showAgentView', () => {
  const items = appendRecords([], [user('go'), assistant({ type: 'text', text: 'ok' })]);
  const on = { enabled: true, cli: 'claude-code', running: true, hookState: { state: 'working' }, items, forcedTerminal: false };

  it('covers the terminal while Claude talks or idles', () => {
    expect(showAgentView(on)).toBe(true);
    expect(showAgentView({ ...on, hookState: { state: 'waiting', notice: true } })).toBe(true);
    // Before the first prompt and after /clear.
    expect(showAgentView({ ...on, hookState: { state: 'waiting' }, items: [] })).toBe(true);
  });

  it('leaves the terminal when the view has nothing to show or the TUI needs an answer', () => {
    expect(showAgentView({ ...on, enabled: false })).toBe(false);
    expect(showAgentView({ ...on, cli: 'opencode' })).toBe(false);
    expect(showAgentView({ ...on, running: false })).toBe(false);
    expect(showAgentView({ ...on, hookState: null })).toBe(false);
    expect(showAgentView({ ...on, forcedTerminal: true })).toBe(false);
    expect(showAgentView({ ...on, hookState: { state: 'permission' } })).toBe(false);
    const asking = appendRecords(items, [assistant(toolUse('q', 'AskUserQuestion'))]);
    expect(showAgentView({ ...on, items: asking })).toBe(false);
    expect(showAgentView({ ...on, items: appendRecords(asking, [user([toolResult('q', 'yes')])]) })).toBe(true);
  });
});

describe('trimTurns', () => {
  const prompt = (text) => ({ kind: 'prompt', text });
  const reply = (text) => ({ kind: 'text', text });

  it('keeps the last prompts and counts the ones cut, so numbering carries on', () => {
    const items = [reply('resumed'), prompt('a'), reply('1'), prompt('b'), reply('2'), prompt('c'), reply('3')];
    const [kept, dropped] = trimTurns(items, 2);
    expect(kept).toEqual([prompt('b'), reply('2'), prompt('c'), reply('3')]);
    expect(dropped).toBe(1);
    expect(groupTurns(kept, dropped).map((t) => t.n)).toEqual([2, 3]);
  });

  it('leaves a short transcript alone', () => {
    const items = [prompt('a'), reply('1')];
    expect(trimTurns(items, 2)).toEqual([items, 0]);
    expect(trimTurns(items, 1)).toEqual([items, 0]);
  });
});
