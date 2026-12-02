import { useRef, useEffect, useCallback, forwardRef, memo } from 'react';
import { useTerminal } from '../hooks/useTerminal';
import { TerminalSearchBar } from './TerminalSearchBar';
import { PaneLegend } from './instrument/PaneLegend';
import { PanelButton } from './instrument/PanelButton';
import { Lamp } from './instrument/Lamp';
import { ChevronLeft, Terminal as TerminalIcon } from '@/components/icons';
import { ClaudeMark } from './ClaudeMark';
import { tabCliLabel } from '../lib/agentClis';
import { paneDragAware } from '../lib/paneDrag';
import { RuntimeMenu } from './RuntimeMenu';
import { AgentView } from '../features/agent-view/AgentView';
import { useAgentView } from '../features/agent-view/useAgentView';

export const Terminal = memo(forwardRef(({ theme, onResize, onSessionReady, onReady, onSearchFocus, onToggleGitFilter, onFocusChange, sandboxEnabled, networkIsolation, projectDir, onSandboxFailed, isActive = true, reattachKey = null, cli = 'claude-code', cliRunning = false, master = false, paneIndex = 2, name, plan, onPlanBack, onCliChange, cliAvailability, onToggleSandbox, onToggleNetworkIsolation, compactionEnabled, onToggleCompaction, onAgentViewChange, onClearContext, tokenUsageStore }, ref) => {
  const terminalRef = useRef(null);
  const { handleResize, sessionId, reattached, isReady, isFocused, sandboxFailed, searchAddon, searchOpen, searchDecorations, closeSearch } =
    useTerminal(terminalRef, theme, ref, onSearchFocus, onToggleGitFilter, onFocusChange, sandboxEnabled, networkIsolation, projectDir, null, false, isActive, reattachKey);

  // Claude's conversation as rows, covering the terminal it runs in.
  const agentView = useAgentView({ sessionId, cli, running: cliRunning, visible: isActive, hostRef: terminalRef });
  const agentViewOn = agentView.on;
  const agentViewShown = agentView.shown;
  useEffect(() => {
    if (agentViewOn) onAgentViewChange?.(agentViewShown);
  }, [agentViewOn, agentViewShown, onAgentViewChange]);

  // Notify parent when session is ready
  useEffect(() => {
    if (sessionId && onSessionReady) {
      onSessionReady(sessionId, { reattached });
    }
  }, [sessionId, reattached, onSessionReady]);

  // Notify parent when terminal is fully ready
  useEffect(() => {
    if (isReady && onReady) {
      onReady();
    }
  }, [isReady, onReady]);

  // Notify parent if sandbox failed
  useEffect(() => {
    if (sandboxFailed && onSandboxFailed) {
      onSandboxFailed();
    }
  }, [sandboxFailed, onSandboxFailed]);

  // Coalesce rapid-fire ResizeObserver events to one fit per frame. The
  // SIGWINCH itself is debounced inside handleResize, so we no longer need a
  // trailing rAF here — that just doubled the local fit work without helping.
  const rafRef = useRef(null);
  const debouncedResize = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      handleResize();
    });
  }, [handleResize]);

  // Setup resize observer
  useEffect(() => {
    if (!terminalRef.current) return;

    // A sidebar drag would refit (and reflow scrollback) every frame; wait for it to pause.
    const [onBoxResize, cancelSettle] = paneDragAware(debouncedResize);
    const resizeObserver = new ResizeObserver(onBoxResize);
    resizeObserver.observe(terminalRef.current);
    window.addEventListener('resize', onBoxResize);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', onBoxResize);
      cancelSettle();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [debouncedResize]);

  const project = !name && !plan && projectDir?.split(/[\\/]/).filter(Boolean).pop();

  return (
    <div
      data-pane="2"
      data-title="[2] terminal"
      data-legend
      data-plan={plan ? '' : undefined}
      className={`tui-pane tui-pane-screen terminal-wrapper flex flex-col ${isFocused
        ? 'terminal-live'
        : ''
        }`}

      style={{
        width: '100%',
        flex: 1,
        minHeight: 0,
        minWidth: 0,
        position: 'relative',
      }}
    >
      <PaneLegend
        header
        index={paneIndex}
        title={master ? 'Workspace terminal'
          // The plan's name is the identity here, so it takes the name slot; the kind drops to the note.
          : plan ? <span className="inline-block max-w-[48ch] truncate pr-0.5 align-bottom" title={plan}>{plan}</span>
          : (name ?? 'Terminal')}
        status={cli === 'claude-code'
          ? <ClaudeMark idle={!cliRunning} />
          // The runtime menu names the agent itself.
          : onCliChange ? undefined : <span className={cliRunning ? 'text-foreground' : undefined}>{tabCliLabel(cli)}</span>}
        note={onCliChange ? (
          // The agent and what it runs with are this terminal's, so its menu lives here.
          <span className="inline-flex items-center gap-1.5">
            {plan && <span>plan terminal ·</span>}
            <RuntimeMenu
              cli={cli}
              onCliChange={onCliChange}
              cliAvailability={cliAvailability}
              sessionId={sessionId}
              projectPath={projectDir}
              sandboxEnabled={sandboxEnabled}
              sandboxFailed={sandboxFailed}
              networkIsolation={networkIsolation}
              onToggleSandbox={onToggleSandbox}
              onToggleNetworkIsolation={onToggleNetworkIsolation}
              compactionEnabled={compactionEnabled}
              onToggleCompaction={onToggleCompaction}
            />
            {project && <span>· {project}</span>}
          </span>
        ) : ([plan ? 'plan terminal' : null, cli === 'claude-code' ? 'claude' : null, project].filter(Boolean).join(' · ') || undefined)}
        lit={isFocused}
        trailing={(onPlanBack || (agentViewOn && cliRunning)) && (
          <>
            {agentViewOn && cliRunning && (
              <PanelButton icon={TerminalIcon} latched={agentView.forcedTerminal} onClick={agentView.toggle} title="Show the agent's own terminal instead of the agent view (Alt+G); the next prompt brings the view back">
                terminal
              </PanelButton>
            )}
            {onPlanBack && (
              <PanelButton icon={ChevronLeft} onClick={onPlanBack} title="Back to this tab's own terminal; the plan's keeps running">
                tab terminal
              </PanelButton>
            )}
          </>
        )}
      />
      {agentView.handoff && (
        <div className="flex items-center gap-2.5 border-b border-border px-[14px] py-1.5 text-[11px] text-[var(--ins-legend)]" role="status">
          <Lamp state="on" />
          <span><span className="ins-name text-[15px] text-foreground">Claude</span> needs an answer in its terminal. Answer here; the view comes back by itself.</span>
        </div>
      )}
      {/* The screen carries the inset; the ref div stays unpadded so FitAddon
          measures exactly the cell area. */}
      <div className="ins-glass relative" style={{ width: '100%', flex: 1, minHeight: 0, padding: '10px 14px', overflow: 'hidden' }}>
        <div
          ref={terminalRef}
          // Covered by the agent view: keys and focus must not reach a TUI nobody sees.
          inert={agentViewShown || undefined}
          style={{
            width: '100%',
            height: '100%',
            overflow: 'hidden',
          }}
        />
        {agentViewShown && (
          <AgentView items={agentView.items} working={agentView.working} color={theme?.foreground} palette={theme} project={projectDir?.split(/[\\/]/).filter(Boolean).pop()} sessionFile={agentView.sessionFile} tokenUsageStore={tokenUsageStore} onInterrupt={agentView.interrupt} onClear={onClearContext} />
        )}
        {searchOpen && <TerminalSearchBar searchAddon={searchAddon} decorations={searchDecorations} onClose={closeSearch} />}
      </div>
    </div>
  );
}));

Terminal.displayName = 'Terminal';
