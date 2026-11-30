import { Fragment } from 'react';
import { TooltipContent } from '@/components/ui/tooltip';
import { Keycap } from '@/components/instrument/Keycap';
import { TurnSignal } from '@/components/instrument/TurnSignal';
import { fmtTokens } from '@/features/file-analysis/Fig19Detail';
import { plural } from '../../lib/plural';
import { formatDuration } from '../../lib/formatDuration';
import { chunkRuler } from '../plans/Fig16Chunks';
import { repoRoleLabel } from './repoRoles';
import { OWN_BUSY } from './tabActivity';

const CAPS = 'font-[family-name:var(--font-legend)] text-[10.5px] uppercase tracking-wider text-faint';
const HINTS = [['F2', 'rename'], ['d', 'diff'], ['→', 'unfold']];

/**
 * A tab's papers: the card a row shows under the pointer. Name and number,
 * path, then a sheet of what the row knows; rows with nothing to say are left out.
 */
export function TabPapers({ tab, index, name, activity, info, context, turns, plan, flag, lastTurn, workLabel, closable }) {
  const chunks = plan?.chunks?.length ? chunkRuler(plan) : null;
  const latest = turns?.at(-1);
  const rows = [
    ['doing', activity.label && (
      <span className={OWN_BUSY.has(activity.kind) ? 'text-[var(--ins-lamp)]' : undefined}>
        {activity.label}{activity.since && ` · ${activity.since}`}
      </span>
    )],
    ['branch', info?.branch && (
      <span className="flex min-w-0 gap-[1ch]">
        <span className="min-w-0 truncate">{info.branch}</span>
        <span className="shrink-0 whitespace-nowrap tabular-nums">
          · {info.files === 0 ? 'clean' : `${plural(info.files, 'file')} · +${info.added} −${info.deleted}`}
        </span>
      </span>
    )],
    ['context', context && (
      <span className="tabular-nums">
        {context.max > 0 && `${fmtTokens(context.used)} / ${fmtTokens(context.max)} · `}{Math.round(context.ratio * 100)}%
      </span>
    )],
    ['plan', plan && `${plan.title || 'untitled'}${chunks ? ` · ${chunks.done}/${chunks.total}` : ''}`],
    ['last turn', lastTurn],
    ['note', tab.note],
    ['flag', flag],
    ['agent here', workLabel],
  ].filter(([, value]) => value);

  return (
    <TooltipContent side="right" align="start" sideOffset={6} className="w-max max-w-[380px] px-3 py-2.5 text-left text-wrap">
      <div className="flex items-start justify-between gap-4">
        <span className="ins-name min-w-0 break-words text-[26px] leading-[1.1] text-foreground">{name}</span>
        <span className={`${CAPS} flex shrink-0 flex-col items-end gap-1 pt-1.5 whitespace-nowrap`}>
          <span>tab {index + 1}</span>
          {tab.role && <span>{repoRoleLabel(tab.role)}</span>}
        </span>
      </div>
      <div className="mt-1 break-all text-[11px] text-muted-foreground">{tab.projectPath}</div>
      <div className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1 border-t border-[var(--ins-edge)] pt-2 text-[11px] text-foreground">
        {rows.map(([key, value]) => (
          <Fragment key={key}>
            <span className={`${CAPS} whitespace-nowrap`}>{key}</span>
            <span className="min-w-0 break-words">{value}</span>
          </Fragment>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 border-t border-[var(--ins-edge)] pt-2 text-[11px] text-muted-foreground">
        {/* The session's turns since the app started, and the time they took. */}
        {latest && (
          <span className="flex basis-full items-center justify-between gap-4 pb-1">
            <span className="flex min-w-0 justify-end overflow-hidden"><TurnSignal turns={turns} /></span>
            <span className="shrink-0 whitespace-nowrap tabular-nums">
              {plural(latest.n, 'turn')} · {formatDuration(latest.before + (latest.endedAt ?? Date.now()) - latest.startedAt)}
            </span>
          </span>
        )}
        {HINTS.map(([key, label]) => (
          <span key={key} className="inline-flex items-center gap-1 whitespace-nowrap"><Keycap size="sm">{key}</Keycap>{label}</span>
        ))}
        {closable && <span className="whitespace-nowrap">drag ⇅</span>}
      </div>
    </TooltipContent>
  );
}
