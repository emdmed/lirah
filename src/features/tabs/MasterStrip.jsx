import { useSyncExternalStore } from 'react';
import { Best } from '@/components/icons';
import { cn } from '@/lib/utils';
import { ChunkStrokes } from '../../components/instrument/ChunkStrokes';
import { Lamp } from '../../components/instrument/Lamp';
import { PanelButton } from '../../components/instrument/PanelButton';
import { masterTabOf, useTabManager } from './TabContext';
import { getAgentHookState, getAgentHookVersion, subscribeAgentHooks } from './agentHookState';
import { masterStrokes, sentBy } from './masterSends';
import { getTabSession } from './terminalActivity';
import { useDialog } from '../dialogs/DialogProvider';

const agentState = (tab) => getAgentHookState(getTabSession(tab.id))?.state;

// Only live states light the lamp; resting ones are a word (DESIGN rule 4).
const MASTER_STATE = {
  working: { lamp: 'on', blink: true, word: 'working' },
  permission: { lamp: 'wait', word: 'needs you' },
};

// The workspace terminal as one plain row above its tabs: mark, name, a stroke
// per tab and how many of them it has sent work; its keys show under the pointer, on focus and while it
// is the terminal on screen.
export function MasterStrip() {
  const { tabs, workspaceTabs, activeWorkspaceId, activeTabId, openMaster, switchTab } = useTabManager();
  useSyncExternalStore(subscribeAgentHooks, getAgentHookVersion);
  const dialog = useDialog();
  const master = masterTabOf(tabs, activeWorkspaceId);
  const showing = !!master && master.id === activeTabId;
  const live = master ? MASTER_STATE[agentState(master)] : null;
  const busy = workspaceTabs.filter((t) => agentState(t) === 'working').length;
  const n = workspaceTabs.length;
  const masterSession = master && getTabSession(master.id);
  const { states, sent } = masterStrokes(workspaceTabs, (t) => sentBy(t.id, masterSession), agentState);
  const drives = `${n} ${n === 1 ? 'tab' : 'tabs'}${busy ? `, ${busy} working` : ''}`;
  // Resting prints nothing: the open key already says it's there.
  const word = live?.word ?? (master ? null : 'not started');

  const toggle = () => {
    if (showing && workspaceTabs[0]) switchTab(workspaceTabs[0].id);
    else openMaster();
  };

  return (
    <div
      className={cn(
        'group flex h-8 shrink-0 items-center gap-2 pl-3 pr-2 edge-b-engraved text-[11px]',
        showing ? 'ins-tab-current' : 'hover:bg-foreground/5',
      )}
    >
      {/* The tab rows' 16px icon column, so the crown sits over their lamps and
          the label starts on their names' line (12 + 16 + 8 = 36px). */}
      <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center" aria-hidden="true">
        <Best
     strokeWidth={1.75}
     className={cn(
      'h-3.5 w-3.5 transition-colors',
      // Lamps warm fast and cool slowly.
      live ? 'text-[var(--ins-lamp)] duration-[var(--ins-warm)]' : 'text-foreground duration-[var(--ins-cool)]',
     )} />
      </span>
      {/* Named after :master, so it never reads as pane 2's terminal. */}
      <span className={cn('ins-name shrink-0 text-[15px] font-semibold! leading-5', showing ? 'text-foreground' : 'text-foreground/80')}>
        master
      </span>
      {master && <ChunkStrokes states={states} label={`sent work to ${sent} of ${n} ${n === 1 ? 'tab' : 'tabs'}`} maxWidth={72} />}
      <span
        className="min-w-0 truncate tabular-nums text-muted-foreground"
        title={`${busy} of the ${n} ${n === 1 ? 'tab' : 'tabs'} it drives ${busy === 1 ? 'is' : 'are'} working`}
      >
        {/* Not started, it drives nothing: the row has room for that word only. */}
        {master && <span aria-hidden="true">drives {sent} of {n}</span>}
        <span className="sr-only">workspace terminal, drives {drives}{master && !live ? ', idle' : ''}</span>
      </span>
      {/* The lamp and lit crown carry live state; its word is for readers only. */}
      <span role="status" className="ml-auto flex min-w-0 shrink items-center gap-1.5 pl-2 text-muted-foreground">
        {live && <Lamp state={live.lamp} blink={live.blink} />}
        {word && <span className={cn('truncate', live && 'sr-only')}>{word}</span>}
      </span>
      {/* Opacity and zero width, not visibility: Tab still reaches the keys, and at rest they leave the row to its facts. */}
      <span className={cn('flex shrink-0 items-center gap-2', !showing && 'max-w-0 overflow-hidden opacity-0 group-hover:max-w-none group-hover:opacity-100 group-focus-within:max-w-none group-focus-within:opacity-100')}>
      <PanelButton
        onClick={() => dialog.open('workspaceChanges', {}, null)}
        title="This week's changes of every tab in the workspace"
        className="shrink-0"
      >
        changes
      </PanelButton>
      <PanelButton
        onClick={toggle}
        aria-pressed={showing}
        title={showing ? 'Back to the tabs' : `Show the workspace terminal (:master). It drives ${drives}.`}
        className="shrink-0"
      >
        {showing ? 'back' : master ? 'open' : 'start'}
      </PanelButton>
      </span>
    </div>
  );
}
