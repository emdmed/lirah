import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useSetting } from '../settings/settingsStore';
import { getAgentHookState, getAgentTranscript, settleIfInterrupted, subscribeAgentHooks } from '../tabs/agentHookState';
import { matches } from '../../lib/shortcuts';
import { createEmitter } from '../../lib/createStore';
import { appendRecords, isTuiCommand, showAgentView, trimTurns } from './transcriptItems';
import { noteSkills } from './skills';

const NONE = [];

const asides = createEmitter();
const sends = createEmitter();
/** Tells the agent view that `text` was sent to this session's TUI, so it can show the prompt at once, or step aside for a command's menu. */
export function agentViewSent(sessionId, text) {
  if (isTuiCommand(text)) asides.emit(sessionId);
  // A slash command may never reach the transcript as a prompt.
  else if (!/^\s*\//.test(text)) sends.emit(sessionId, text);
}

// Prompts sent from the prompt box that the transcript does not hold yet, as
// `{ text, queued }`: typed but not submitted, or queued behind a running turn.
// `dropped` counts prompts trimmed off the front, so the count keeps rising.
function usePending(sessionId, items, dropped, working) {
  const prompts = useMemo(() => dropped + items.reduce((n, item) => n + (item.kind === 'prompt'), 0), [items, dropped]);
  const promptsRef = useRef(prompts);
  promptsRef.current = prompts;
  const workingRef = useRef(working);
  workingRef.current = working;
  // `base` is the prompt count at the first send; each prompt past it settles one text.
  const [sent, setSent] = useState(null);
  useEffect(() => {
    setSent(null);
    return sends.subscribe((id, text) => {
      if (id === sessionId) setSent((s) => ({ base: s?.base ?? promptsRef.current, texts: [...(s?.texts ?? []), { text, queued: workingRef.current }] }));
    });
  }, [sessionId]);
  // A /clear drops below the base.
  const pending = sent && prompts >= sent.base ? sent.texts.slice(prompts - sent.base) : NONE;
  const settled = sent && pending.length === 0;
  useEffect(() => {
    if (settled) setSent(null);
  }, [settled]);
  // An idle agent takes a prompt within seconds; one that never lands (Esc in the TUI) must not stay up.
  useEffect(() => {
    if (!sent || working) return;
    const timer = setTimeout(() => setSent(null), 10_000);
    return () => clearTimeout(timer);
  }, [sent, working]);
  return pending;
}

// The rows of a terminal session's Claude transcript, read as the file grows.
// Polled, not watched: an unchanged file costs one stat, and /clear or a
// resume moves the session to another file, which the hooks report.
function useTranscript(sessionId, active) {
  const [view, setView] = useState({ items: NONE, dropped: 0 });
  const read = useRef({ path: null, offset: 0, items: NONE, dropped: 0, busy: false });
  useEffect(() => {
    if (!sessionId || !active) return;
    let gone = false;
    const pull = async (change) => {
      if (change && change.sessionId !== sessionId) return;
      const cur = read.current;
      const path = getAgentTranscript(sessionId);
      if (!path || cur.busy) return;
      if (path !== cur.path) {
        Object.assign(cur, { path, offset: 0, items: NONE, dropped: 0 });
        // The new file may not exist yet; the old conversation must not stay up.
        setView({ items: NONE, dropped: 0 });
      }
      cur.busy = true;
      try {
        const [records, offset] = await invoke('read_transcript', { sessionFile: path, offset: cur.offset });
        cur.offset = offset;
        for (const r of records) if (r.type === 'skills') noteSkills(path, r.content, r.initial);
        const appended = appendRecords(cur.items, records);
        if (appended === cur.items) return;
        const [kept, dropped] = trimTurns(appended);
        cur.items = kept;
        cur.dropped += dropped;
        if (!gone) setView({ items: kept, dropped: cur.dropped });
      } catch (e) {
        console.debug('Transcript unavailable:', e);
      } finally {
        cur.busy = false;
      }
    };
    pull();
    // Only this session's events; the interval also passes no change.
    const unsubscribe = subscribeAgentHooks(pull);
    const timer = setInterval(() => pull(), 1000);
    return () => {
      gone = true;
      unsubscribe();
      clearInterval(timer);
    };
  }, [sessionId, active]);
  return view;
}

/**
 * The agent view of one terminal: its rows, whether it covers the terminal
 * right now, the switch back to the terminal and the interrupt. `hostRef` is any element
 * of the terminal pane, to tell which tab a key belongs to.
 */
export function useAgentView({ sessionId, cli, running, visible, hostRef }) {
  const [enabled] = useSetting('agentView');
  const on = enabled && cli === 'claude-code';
  const { items, dropped } = useTranscript(sessionId, on && visible);
  // The state object is replaced only on change, so other sessions' events keep the snapshot.
  const hookState = useSyncExternalStore(subscribeAgentHooks, () => getAgentHookState(sessionId));
  const working = hookState?.state === 'working';
  const pending = usePending(sessionId, items, dropped, working);

  const [forcedTerminal, setForcedTerminal] = useState(false);
  // The terminal is up for a slash command's menu or readout; Enter or Esc there closes it.
  const aside = useRef(false);
  const toggle = useCallback(() => {
    aside.current = false;
    setForcedTerminal((forced) => !forced);
  }, []);
  // A new turn brings the view back.
  useEffect(() => {
    if (!working) return;
    aside.current = false;
    setForcedTerminal(false);
  }, [working]);
  const workingRef = useRef(working);
  workingRef.current = working;
  useEffect(() => asides.subscribe((id) => {
    // Mid-turn the command only queues.
    if (id !== sessionId || workingRef.current) return;
    aside.current = true;
    setForcedTerminal(true);
  }), [sessionId]);

  const shown = showAgentView({ enabled, cli, running, hookState, items, forcedTerminal });
  // The terminal is back because the TUI needs an answer, not because the user asked for it.
  const handoff = on && running && !shown && !forcedTerminal && !!hookState;

  // Esc in the TUI, which interrupts a turn.
  const interrupt = useCallback(() => {
    invoke('write_to_terminal', { sessionId, data: '\x1b' });
    // Claude Code sends no Stop hook on an interrupt.
    setTimeout(() => settleIfInterrupted(sessionId), 1500);
  }, [sessionId]);

  useEffect(() => {
    if (!on || !visible) return;
    const mine = () => !!hostRef.current?.closest('[data-tab-active]');
    // Capture, so the terminal never sees the key.
    const onToggleKey = (e) => {
      if (!matches('agent-view', e) || !mine()) return;
      e.preventDefault();
      e.stopPropagation();
      toggle();
    };
    // Esc interrupts, as it does in the TUI. Only mid-turn: at an idle prompt
    // Esc clears Claude's input and a second one opens its rewind menu.
    const onEscape = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented || !shown || !working || !mine()) return;
      if (!e.target.closest?.('[data-pane="2"], [data-pane="3"]')) return;
      interrupt();
    };
    // A character typed at the view goes to the prompt box: focus moves on
    // keydown, so the key itself lands there. Bubble phase, after `[ ]` and `:`.
    const onType = (e) => {
      if (e.key.length !== 1 || e.key === ' ' || e.ctrlKey || e.altKey || e.metaKey || e.defaultPrevented || !shown || !mine()) return;
      // The body has focus when the covered terminal had it.
      if (e.target !== document.body && !e.target.closest?.('[data-agent-view]')) return;
      hostRef.current.closest('[data-tab-active]').querySelector('[data-pane="3"] textarea')?.focus({ preventScroll: true });
    };
    // Capture: xterm keeps its keys from bubbling. The delay lets the TUI take the key first.
    const onAsideKey = (e) => {
      if (!aside.current || (e.key !== 'Enter' && e.key !== 'Escape') || !mine() || !e.target.closest?.('[data-pane="2"]')) return;
      aside.current = false;
      setTimeout(() => setForcedTerminal(false), 400);
    };
    window.addEventListener('keydown', onAsideKey, true);
    window.addEventListener('keydown', onToggleKey, true);
    window.addEventListener('keydown', onEscape);
    window.addEventListener('keydown', onType);
    return () => {
      window.removeEventListener('keydown', onAsideKey, true);
      window.removeEventListener('keydown', onToggleKey, true);
      window.removeEventListener('keydown', onEscape);
      window.removeEventListener('keydown', onType);
    };
  }, [on, visible, shown, working, hostRef, toggle, interrupt]);

  return { on, shown, handoff, items, dropped, pending, working, forcedTerminal, toggle, interrupt };
}
