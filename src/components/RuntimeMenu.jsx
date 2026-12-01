import { ChevronDown } from '@/components/icons';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuCheckboxItem, DropdownMenuLabel,
  DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuTrigger,
} from './ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import { cn } from '@/lib/utils';
import { CLI_OPTIONS } from '../features/cli-selection/CliSelectionModal';
import { Lamp } from './instrument/Lamp';
import { useConfirm } from '../features/dialogs/DialogProvider';
import { IS_WINDOWS } from '../utils/pathUtils';
import { shortcutKeys } from '../lib/shortcuts';
import { Fig10Sandbox } from '../features/settings/Fig10Sandbox';
import { useFigureCompact } from './instrument/figure';
import { tabCliLabel } from '../lib/agentClis';

/**
 * What a tab's terminal runs, as one word on its legend and one menu behind
 * it: `claude · sandboxed · no net · index ⌄`. Off says nothing. The menu
 * picks the agent and flips sandbox, network and index. Hover shows FIG.10
 * while the sandbox is on and running.
 */
export function RuntimeMenu({
  cli, onCliChange, cliAvailability = {}, sessionId, projectPath,
  sandboxEnabled, sandboxFailed, networkIsolation, onToggleSandbox, onToggleNetworkIsolation,
  compactionEnabled = false, onToggleCompaction,
}) {
  const confirm = useConfirm();
  const compact = useFigureCompact();
  const cliName = cli === 'claude-code' ? 'claude' : tabCliLabel(cli);
  const netBlocked = sandboxEnabled && networkIsolation;
  const on = [sandboxEnabled && 'sandboxed', netBlocked && 'no net', onToggleCompaction && compactionEnabled && 'index'].filter(Boolean);
  const drawn = sandboxEnabled && !sandboxFailed && !IS_WINDOWS;

  // Sandbox and network restart the terminal, so a live session asks first.
  const restart = async (title, isolation, apply) => {
    if (sessionId && !(await confirm({
      title,
      description: 'Anything running in this terminal ends.',
      facts: [
        { label: 'Terminal', value: `${cliName} restarts` },
        { label: 'Isolation', value: isolation },
      ],
      confirmLabel: 'Restart',
    }))) return;
    apply();
  };
  const toggleSandbox = () => restart(
    sandboxEnabled ? 'Turn sandbox off' : 'Turn sandbox on',
    sandboxEnabled ? 'file system sandboxed → open' : 'file system open → sandboxed',
    onToggleSandbox,
  );
  const toggleNetwork = () => restart(
    networkIsolation ? 'Restore network' : 'Block network',
    networkIsolation ? 'network blocked → open' : 'network open → blocked',
    onToggleNetworkIsolation,
  );

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={`Agent: ${[cliName, ...on].join(', ')}. Change the agent, sandbox or index`}
              className="ins-pane-legend-note inline-flex items-center gap-1.5 cursor-pointer hover:text-foreground focus-ring"
            >
              <span className="text-foreground">{cliName}</span>
              {on.map((word) => (
                <span key={word} className="inline-flex items-center gap-1.5">
                  <span className="text-faint" aria-hidden="true">·</span>
                  {word}
                </span>
              ))}
              {sandboxEnabled && sandboxFailed && <Lamp state="fault" label="Sandbox failed" />}
              <ChevronDown size={12} className="text-faint" />
            </button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        {drawn ? (
          <TooltipContent side="bottom" className={cn('px-0 py-0 text-left text-wrap', compact ? 'w-[332px] max-w-[332px]' : 'w-[492px] max-w-[492px]')}>
            <Fig10Sandbox
              projectPath={projectPath}
              networkIsolation={networkIsolation}
              paper="var(--ins-raised)"
              className="px-4 pt-2 pb-3"
              fallback={<div className="px-2 py-1">Sandbox · on</div>}
            />
          </TooltipContent>
        ) : (
          <TooltipContent title="Agent" hint="click to change">
            {cliName}{sandboxEnabled && sandboxFailed ? ' · sandbox failed' : ''} · agent, sandbox and index
          </TooltipContent>
        )}
      </Tooltip>
      <DropdownMenuContent align="start" className="w-60 text-xs">
        <DropdownMenuLabel>Agent</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={cli} onValueChange={onCliChange}>
          {CLI_OPTIONS.map((o) => {
            const installed = cliAvailability[o.id] ?? true;
            return (
              <DropdownMenuRadioItem key={o.id} value={o.id} disabled={!installed} className="cursor-pointer py-1">
                {o.name}
                {!installed && <span className="ml-auto text-faint">not installed</span>}
              </DropdownMenuRadioItem>
            );
          })}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Runs with</DropdownMenuLabel>
        <DropdownMenuCheckboxItem checked={!!sandboxEnabled} onCheckedChange={toggleSandbox} disabled={IS_WINDOWS} className="cursor-pointer py-1">
          sandbox
          <span className="ml-auto pl-3 text-faint">{IS_WINDOWS ? 'not on Windows' : 'restarts'}</span>
        </DropdownMenuCheckboxItem>
        {sandboxEnabled && (
          <DropdownMenuCheckboxItem checked={!networkIsolation} onCheckedChange={toggleNetwork} disabled={IS_WINDOWS} className="cursor-pointer py-1">
            network
            <span className="ml-auto pl-3 text-faint">restarts</span>
          </DropdownMenuCheckboxItem>
        )}
        {onToggleCompaction && (
          <DropdownMenuCheckboxItem checked={compactionEnabled} onCheckedChange={onToggleCompaction} className="cursor-pointer py-1" title="This tab's agent gets a fresh project index to grep on each prompt">
            index
            <DropdownMenuShortcut keys={shortcutKeys('compact')} />
          </DropdownMenuCheckboxItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
