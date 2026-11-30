import { useEffect } from 'react';
import { getContextFill } from '../../config/models';

// Each tab's last known context-window fill (0..1), for the tabs summary pane's
// moons. Token usage is only polled for the active tab, so a background tab
// keeps the fill it had when it was last active. Plain module state, like
// terminalActivity: the tab writes it and the pane reads it on its own tick.

const fills = new Map(); // tabId -> { used, max, ratio, sessionFile }

export function setTabContextFill(tabId, fill) {
  if (fill == null) fills.delete(tabId);
  else fills.set(tabId, fill);
}

export function getTabContextFill(tabId) {
  return fills.get(tabId)?.ratio ?? null;
}

// The whole reading (tokens used, window, ratio, session file), for the tab's
// papers card and the moon's rings.
export function getTabContextUsage(tabId) {
  return fills.get(tabId) ?? null;
}

const NEW_MOON = { used: 0, max: 0, ratio: 0 };

/**
 * Publishes `tabId`'s fill from its token usage. Usage is only polled while
 * the tab is active, so publish then and keep the last value. A live session
 * with no usage yet is a new moon (0), not no moon.
 */
export function useTabContextFill(tabId, isActive, tokenUsage, terminalSessionId) {
  useEffect(() => {
    if (!tabId || !isActive) return;
    const fill = getContextFill(tokenUsage);
    setTabContextFill(tabId, fill ? { ...fill, sessionFile: tokenUsage.session_file } : terminalSessionId ? NEW_MOON : null);
  }, [tabId, isActive, tokenUsage, terminalSessionId]);
  useEffect(() => () => setTabContextFill(tabId, null), [tabId]);
}
