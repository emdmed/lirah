// Which tabs got a prompt through `lirah tabs send`, and from which terminal.
// Plain module state: empty after a restart, and a restarted master has a new
// session, so its old sends stop counting. No emitter: a send always moves the
// tab's agent state, which already redraws the readers.
const senders = new Map(); // tabId -> the sender's sessionId

export function markSent(tabId, senderSession) {
  senders.set(tabId, senderSession);
}

export const sentBy = (tabId, senderSession) => !!senderSession && senders.get(tabId) === senderSession;

// One stroke per tab, in tab order: done = sent and its turn ended, live = sent
// and still in its turn (a permission prompt has not ended it), todo = the rest.
export function masterStrokes(tabs, isSent, stateOf) {
  const states = tabs.map((t) => {
    if (!isSent(t)) return 'todo';
    const s = stateOf(t);
    return s === 'working' || s === 'permission' ? 'live' : 'done';
  });
  return { states, sent: states.filter((s) => s !== 'todo').length };
}
