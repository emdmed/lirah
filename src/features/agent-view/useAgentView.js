import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useSetting } from '../settings/settingsStore';
import { getAgentHookState, getAgentHookVersion, getAgentTranscript, settleIfInterrupted, subscribeAgentHooks } from '../tabs/agentHookState';
import { matches } from '../../lib/shortcuts';
import { appendRecords, showAgentView } from './transcriptItems';

const NONE = [];

// The rows of a terminal session's Claude transcript, read as the file grows.
// Polled, not watched: an unchanged file costs one stat, and /clear or a
// resume moves the session to another file, which the hooks report.
function useTranscript(sessionId, active) {
  const [items, setItems] = useState(NONE);
  const read = useRef({ path: null, offset: 0, items: NONE, busy: false });
  useEffect(() => {
    if (!sessionId || !active) return;
    let gone = false;
    const pull = async () => {
      const cur = read.current;
      const path = getAgentTranscript(sessionId);
      if (!path || cur.busy) return;
      if (path !== cur.path) Object.assign(cur, { path, offset: 0, items: NONE });
      cur.busy = true;
      try {
        const [records, offset] = await invoke('read_transcript', { sessionFile: path, offset: cur.offset });
        cur.offset = offset;
        cur.items = appendRecords(cur.items, records);
        if (!gone) setItems(cur.items);
      } catch (e) {
        console.debug('Transcript unavailable:', e);
      } finally {
        cur.busy = false;
      }
    };
    pull();
    const unsubscribe = subscribeAgentHooks(pull);
    const timer = setInterval(pull, 1000);
    return () => {
      gone = true;
      unsubscribe();
      clearInterval(timer);
    };
  }, [sessionId, active]);
  return items;
}

/**
 * The agent view of one terminal: its rows, whether it covers the terminal
 * right now, the switch back to the terminal and the interrupt. `hostRef` is any element
 * of the terminal pane, to tell which tab a key belongs to.
 */
export function useAgentView({ sessionId, cli, running, visible, hostRef }) {
  const [enabled] = useSetting('agentView');
  const on = enabled && cli === 'claude-code';
  const items = useTranscript(sessionId, on && visible);
  useSyncExternalStore(subscribeAgentHooks, getAgentHookVersion);
  const hookState = sessionId ? getAgentHookState(sessionId) : null;
  const working = hookState?.state === 'working';

  const [forcedTerminal, setForcedTerminal] = useState(false);
  const toggle = useCallback(() => setForcedTerminal((forced) => !forced), []);
  // A new turn brings the view back.
  useEffect(() => {
    if (working) setForcedTerminal(false);
  }, [working]);

  const shown = showAgentView({ enabled, cli, running, hookState, items, forcedTerminal });
  // The terminal is back because the TUI needs an answer, not because the user asked for it.
  const handoff = on && running && !shown && !forcedTerminal && items.length > 0;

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
    window.addEventListener('keydown', onToggleKey, true);
    window.addEventListener('keydown', onEscape);
    window.addEventListener('keydown', onType);
    return () => {
      window.removeEventListener('keydown', onToggleKey, true);
      window.removeEventListener('keydown', onEscape);
      window.removeEventListener('keydown', onType);
    };
  }, [on, visible, shown, working, hostRef, toggle, interrupt]);

  return { on, shown, handoff, items, working, forcedTerminal, toggle, interrupt, sessionFile: sessionId ? getAgentTranscript(sessionId) : null };
}
