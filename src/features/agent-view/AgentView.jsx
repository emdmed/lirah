import { Children, isValidElement, lazy, memo, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Picture } from '@/components/icons';
import { ContextMoon } from '@/components/instrument/ContextMoon';
import { Keycap } from '@/components/instrument/Keycap';
import { Scanner } from '@/components/instrument/Scanner';
import { getContextFill } from '@/config/models';
import { formatDuration, formatTimer } from '@/lib/formatDuration';
import { lastSepIndex } from '@/utils/pathUtils';
import { useTokenUsageValue } from '../token-budget/tokenUsageStore';
import { editDelta, groupTurns, replyTag } from './transcriptItems';
import '../markdown/markdown.css';
import './agentView.css';

// Lazy: markdown parsing is ~100 KB and must stay out of startup JS.
const Markdown = lazy(() =>
  Promise.all([import('react-markdown'), import('remark-gfm')]).then(([md, gfm]) => ({
    default: ({ children }) => <md.default remarkPlugins={[gfm.default]} components={TAGGED}>{children}</md.default>,
  })),
);
const DiffContent = lazy(() => import('../git/DiffContent').then((m) => ({ default: m.DiffContent })));

// A paragraph or list item that opens with a flag (`⚠ F1:`), a suggestion
// (`R1:`), `Decision:` or `Assumed:` gets that label in a box, and a flag a
// warn tint. The label may be plain text or bold (`⚠ **F1:**`).
function tagged(Tag) {
  return function Tagged({ node, children, ...props }) {
    let kids = Children.toArray(children);
    if (typeof kids[0] === 'string' && /^\s*⚠\uFE0F?\s*$/.test(kids[0])) kids = kids.slice(1);
    const [first, ...rest] = kids;
    const bold = isValidElement(first) && first.type === 'strong' && typeof first.props.children === 'string';
    const tag = bold ? replyTag(first.props.children) : typeof first === 'string' ? replyTag(first) : null;
    if (!tag || (bold && tag.rest)) return <Tag {...props}>{children}</Tag>;
    // After a bold number the colon may sit outside it.
    if (bold && typeof rest[0] === 'string') rest[0] = rest[0].replace(/^:?\s*/, '');
    return (
      <Tag {...props} className={tag.flag ? 'av-flag' : /^R\d/.test(tag.label) ? 'av-rec' : undefined}>
        <b className="av-tag-no">{/\d/.test(tag.label) && <span className="sr-only">{tag.flag ? 'flag' : 'suggestion'} </span>}{tag.label}</b>
        {tag.rest}{rest}
      </Tag>
    );
  };
}
const TAGGED = { p: tagged('p'), li: tagged('li') };

// shortcut: only the newest turns are drawn, add windowing when long sessions need their history on screen.
const MAX_TURNS = 40;
const FOLD_AT = 3; // finished steps in a row that fold into one line
const OUT_LINES = 8;
const SGN_MARKS = 16; // past this many steps, neighbours on the same line share a mark
// Where Claude Code notes an attached image in a prompt, or the path of one pasted in the prompt box.
const IMAGE = /\[(?:Image #(\d+)|image)\]|\S*\.lirah[\\/]pastes[\\/]\S+/;
const PROMPT_LINES = 4; // a longer prompt (a pasted log) shows this much until asked
const FULL_HATCH = 600_000; // a turn this long hatches the whole rule
const CAPS = 'font-[family-name:var(--font-legend)] uppercase tracking-[.04em]';
const MUTED = 'text-[var(--av-muted)]';
const PRE = 'm-0 whitespace-pre-wrap break-words px-2.5 py-1.5 font-mono leading-[1.5]';
// Tools that change something; the rest only look.
const ACTS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit', 'Bash']);
const AGENTS = new Set(['Agent', 'Task']);

const tookMs = (tool) => (tool.doneAt && tool.at ? tool.doneAt - tool.at : 0);
const clock = (ms) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const baseAt = (path) => lastSepIndex(path) + 1;
const isAct = (name) => ACTS.has(name) || AGENTS.has(name);
const stateOf = (item, live) => (item.result === null ? (live ? 'live' : undefined) : item.isError ? 'fault' : undefined);

function Target({ input }) {
  if (input.file_path) {
    const cut = baseAt(input.file_path);
    return <><span className={MUTED}>{input.file_path.slice(0, cut)}</span><span className="text-[var(--av-ink)]">{input.file_path.slice(cut)}</span></>;
  }
  if (input.command) return <><span className={MUTED}>$ </span>{input.command}</>;
  return input.description ?? input.pattern ?? '';
}

// What a step came to: lines changed, lines read, failed, or how long it took.
function Readout({ item }) {
  const { name, input, result } = item;
  if (result === null) return null;
  if (item.isError) return <span className="text-[var(--ins-fault)]">failed</span>;
  if (name === 'Edit' && typeof input.old_string === 'string' && typeof input.new_string === 'string') {
    const { removed, added } = editDelta(input.old_string, input.new_string);
    return <><span className="text-git-added">+{added}</span> <span className="text-git-deleted">−{removed}</span></>;
  }
  if (name === 'Write' && typeof input.content === 'string') return <span className="text-git-added">+{input.content.split('\n').length}</span>;
  if (name === 'Read') return `${result.split('\n').length} lines`;
  const ms = tookMs(item);
  return ms >= 1000 ? formatDuration(ms) : null;
}

// An open step: the command over its output in a well, or the edit as a diff.
function ToolBody({ item }) {
  const [all, setAll] = useState(false);
  const { name, input, result } = item;
  const edit = name === 'Edit' && typeof input.old_string === 'string' && typeof input.new_string === 'string';
  const write = name === 'Write' && typeof input.content === 'string';
  const lines = result ? result.split('\n') : [];
  const cut = !all && lines.length > OUT_LINES;
  return (
    <div className="my-1.5 border border-[var(--av-edge)] bg-[var(--ins-well)] text-[12px]">
      {edit || write ? (
        <Suspense fallback={null}>
          <DiffContent oldContent={edit ? input.old_string : ''} newContent={edit ? input.new_string : input.content} isNewFile={write} oldLabel="before" newLabel="after" />
        </Suspense>
      ) : (
        <pre className={`${PRE} ${result ? 'border-b border-[var(--av-edge)]' : ''}`}>
          {input.command ? <><span className={MUTED}>$ </span>{input.command}</> : (input.prompt ?? JSON.stringify(input, null, 2))}
        </pre>
      )}
      {result && <pre className={`${PRE} text-[11px] ${item.isError ? 'text-[var(--ins-fault)]' : MUTED}`}>{cut ? lines.slice(0, OUT_LINES).join('\n') : result}</pre>}
      {cut && <button className="av-key px-2.5 pb-1.5" onClick={() => setAll(true)}>[all {lines.length} lines]</button>}
    </div>
  );
}

function ToolLine({ item, live, open, onToggle }) {
  const state = stateOf(item, live);
  return (
    <button className="av-row flex w-full min-w-0 items-center gap-2 py-px text-left" data-live={state === 'live' || undefined} aria-expanded={open} onClick={onToggle}>
      <i className="av-body rounded-full" data-state={state} role={state ? 'img' : undefined} aria-label={state === 'live' ? 'running' : state === 'fault' ? 'failed' : undefined} />
      <span className={`${CAPS} av-tool min-w-[42px] shrink-0 text-[11px]`} data-act={isAct(item.name) || undefined}>{item.name}</span>
      <span className="min-w-0 flex-1 truncate text-[12px] text-[var(--av-legend)]"><Target input={item.input} /></span>
      <span className={`shrink-0 whitespace-nowrap text-[11px] ${MUTED}`}>{state === 'live' ? <span className="ins-pulse text-[var(--ins-lamp)]">running</span> : <Readout item={item} />}</span>
    </button>
  );
}

const ToolRow = memo(function ToolRow({ item, live }) {
  // The body mounts only while open: a long session holds hundreds of results.
  const [open, setOpen] = useState(false);
  return (
    <div>
      <ToolLine item={item} live={live} open={open} onToggle={() => setOpen((o) => !o)} />
      {open && <ToolBody item={item} />}
    </div>
  );
});

// A run's signature: a mark per step, as long as the step took. Steps that
// change something sit on the upper line, steps that only look on the lower.
// In a long run, neighbours on the same line share one mark, each counting
// for at least a second so a stretch of quick steps still shows its size.
function signature(tools) {
  const merge = tools.length > SGN_MARKS;
  const marks = [];
  for (const t of tools) {
    const act = ACTS.has(t.name), secs = tookMs(t) / 1000, last = marks.at(-1);
    if (merge && last && last.act === act && !last.fault && !t.isError) last.secs += Math.max(1, secs);
    else marks.push({ id: t.id, act, fault: t.isError, secs: merge ? Math.max(1, secs) : secs });
  }
  return marks;
}

// Three or more finished steps in a row, as one strip. The rows mount only while unfolded.
function Fold({ tools, live }) {
  const [open, setOpen] = useState(false);
  const kinds = new Map();
  for (const t of tools) kinds.set(t.name, (kinds.get(t.name) ?? 0) + 1);
  const fails = tools.filter((t) => t.isError).length;
  const ms = tools.reduce((sum, t) => sum + tookMs(t), 0);
  return (
    <div>
      <button className="av-fold" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <i className="av-body rounded-full" />
        <span className="av-sgn" aria-hidden="true">
          {signature(tools).map((m) => (
            <i key={m.id} className="ins-round" data-act={m.act || undefined} data-fault={m.fault || undefined} style={{ width: Math.round(4 + 9 * Math.log10(1 + m.secs)) }} />
          ))}
        </span>
        <span className="whitespace-nowrap font-medium">{tools.length} steps</span>
        <span className={`${CAPS} min-w-0 truncate text-[10px] ${MUTED}`}>
          {[...kinds].map(([name, n], i) => <span key={name}>{i > 0 && ' · '}<span className="av-tool" data-act={isAct(name) || undefined}>{n} {name}</span></span>)}
        </span>
        {fails > 0 && <span className="whitespace-nowrap text-[11px] text-[var(--ins-fault)]">{fails} failed</span>}
        <span className={`ml-auto whitespace-nowrap text-[11px] ${MUTED}`}>{ms >= 1000 && formatDuration(ms)}</span>
        <span className="av-key">[{open ? 'fold' : 'unfold'}]</span>
      </button>
      {open && <div className="mt-[3px] flex flex-col gap-[3px]">{tools.map((t) => <ToolRow key={t.id} item={t} live={live} />)}</div>}
    </div>
  );
}

// Claude in the middle, one ring per agent, a leader from each body to its row (24px each).
function Orbit({ tools, live }) {
  const n = tools.length, H = n * 24, cx = 40, cy = H / 2, R = Math.min(cy - 3, 36);
  // The row nearest the centre takes the inner ring, so no leader crosses a ring twice.
  const order = tools.map((_, k) => k).sort((a, b) => Math.abs(12 + 24 * a - cy) - Math.abs(12 + 24 * b - cy));
  const marks = order.map((k, ring) => {
    const r = 10 + ((R - 10) * (ring + 1)) / n, y = 12 + 24 * k;
    const sin = Math.max(-0.9, Math.min(0.9, (y - cy) / r));
    return { k, r, y, bx: cx + r * Math.sqrt(1 - sin * sin), by: cy + r * sin };
  });
  return (
    <svg className="av-orbit" viewBox={`0 0 128 ${H}`} height={H} aria-hidden="true">
      {marks.map((m) => <circle key={m.k} className="ring" cx={cx} cy={cy} r={m.r} />)}
      {marks.map((m) => (
        <g key={m.k}>
          <path className="lead" d={`M${m.bx} ${m.by}L${cx + R + 10} ${m.y}H124`} />
          <circle className="body" data-state={stateOf(tools[m.k], live)} cx={m.bx} cy={m.by} r="2.5" />
        </g>
      ))}
      <circle className="sun" data-state={live && tools.some((t) => t.result === null) ? 'live' : undefined} cx={cx} cy={cy} r="3" />
    </svg>
  );
}

// Agents sent out together. Open results go under the figure, so the leaders keep meeting their rows.
function Fan({ tools, live }) {
  const [open, setOpen] = useState(() => new Set());
  const toggle = (id) => setOpen((was) => {
    const next = new Set(was);
    if (!next.delete(id)) next.add(id);
    return next;
  });
  return (
    <div>
      <Orbit tools={tools} live={live} />
      <div className="av-fan-rows">
        {tools.map((t) => <ToolLine key={t.id} item={t} live={live} open={open.has(t.id)} onToggle={() => toggle(t.id)} />)}
      </div>
      {tools.filter((t) => open.has(t.id)).map((t) => <ToolBody key={t.id} item={t} />)}
    </div>
  );
}

function Run({ tools, live }) {
  if (tools.length > 1 && tools.every((t) => AGENTS.has(t.name))) return <Fan tools={tools} live={live} />;
  // The run Claude is in stays open.
  if (tools.length >= FOLD_AT && !(live && tools.some((t) => t.result === null))) return <Fold tools={tools} live={live} />;
  return <div className="flex flex-col gap-[3px]">{tools.map((t) => <ToolRow key={t.id} item={t} live={live} />)}</div>;
}

// `reply` is the text that ends a turn, in full ink; what Claude says on the way is muted.
const Say = memo(function Say({ item, reply }) {
  if (item.kind === 'thinking') return <p className={`m-0 max-w-[84ch] whitespace-pre-wrap text-[12px] italic ${MUTED}`}>{item.text}</p>;
  if (item.kind === 'marker') {
    return (
      <div className={`flex items-center gap-2 ${MUTED}`} role="separator">
        <span className="h-px flex-1 bg-[var(--av-edge)]" />
        <span className={`${CAPS} text-[11px]`}>{item.text}</span>
        <span className="h-px flex-1 bg-[var(--av-edge)]" />
      </div>
    );
  }
  return (
    <div className={`max-w-[84ch] ${reply ? 'av-reply' : `av-note ${MUTED}`}`}>
      {reply && <i className="av-body rounded-full" data-state="reply" />}
      <div className="markdown-body" style={{ color: 'inherit', margin: 0 }}>
        <Suspense fallback={<p className="whitespace-pre-wrap">{item.text}</p>}>
          <Markdown>{item.text}</Markdown>
        </Suspense>
      </div>
    </div>
  );
});

function Prompt({ text: raw, skill }) {
  const [all, setAll] = useState(false);
  // A paste arrives wrapped in tags the user never typed.
  const text = raw.replace(/<\/?pasted_content[^>]*>\n?/g, '').trim();
  const long = text.length > 400 || text.split('\n').length > PROMPT_LINES;
  return (
    <div className="av-prompt">
      <span className="av-chev" aria-hidden="true">❯</span>
      <span className="av-said min-w-0">
        {skill && <span className={`${CAPS} mr-2 text-[10px] font-normal ${MUTED}`}>skill</span>}
        <span className={long && !all ? 'av-clamp' : undefined} style={{ '--lines': PROMPT_LINES }}>
          {/* Split on a pattern with one group: odd parts are the image numbers (none for a bare [image]). */}
          {text.split(IMAGE).map((part, i) => (i % 2
            ? <span key={i} className="av-img" role="img" aria-label={`image ${part ?? ''}`}><Picture size={14} />{part}</span>
            : part))}
        </span>
        {long && <button className="av-key block font-normal" onClick={() => setAll((a) => !a)}>[{all ? 'fold' : 'whole prompt'}]</button>}
      </span>
    </div>
  );
}

// `now` is set only on the running turn, so finished turns skip the clock's ticks.
const Turn = memo(function Turn({ turn, now }) {
  const live = now !== undefined;
  const ms = turn.start ? (live ? now : turn.end ?? turn.start) - turn.start : 0;
  // The reply is the text that ends the turn; a marker after it does not take that away.
  const replyAt = turn.steps.findLastIndex((step) => step.item?.kind !== 'marker');
  return (
    <section className="av-turn" data-turn={turn.n} data-live={live || undefined}>
      <header className="av-plate">
        <span className="av-tno">{turn.prompt ? <>T<i>/</i>{String(turn.n).padStart(2, '0')}</> : 'resumed'}</span>
        {live && <span className="av-tag">running</span>}
        <span className="av-hatch">{ms > 0 && <i style={{ width: `${Math.min(100, (ms / FULL_HATCH) * 100)}%` }} />}</span>
        {!live && ms >= 1000 && <span>{formatDuration(ms)}</span>}
        {turn.start && <span>{clock(turn.start)}</span>}
      </header>
      {turn.prompt && <Prompt text={turn.prompt.text} skill={turn.prompt.skill} />}
      {(live || turn.steps.length > 0) && (
        <div className="av-steps">
          {turn.steps.map((step, i) => (step.tools
            ? <Run key={step.key} tools={step.tools} live={live} />
            : <Say key={step.key} item={step.item} reply={step.item.kind === 'text' && i === replyAt} />))}
          {/* Between steps nothing else in the turn moves; a running step spins on its own row. */}
          {live && !turn.steps.at(-1)?.tools?.some((t) => t.result === null) && (
            <div className={`av-row ${MUTED}`}><i className="av-body rounded-full" data-state="live" /><span className="ins-pulse">thinking</span></div>
          )}
        </div>
      )}
    </section>
  );
});

// Reads the usage store itself, so its ticks redraw this card and nothing above it.
function Papers({ project, sessionFile, startedAt, tokenUsageStore }) {
  const usage = useTokenUsageValue(tokenUsageStore);
  const model = usage?.last_model || usage?.model;
  const contextRatio = getContextFill(usage)?.ratio;
  const session = sessionFile?.slice(baseAt(sessionFile), baseAt(sessionFile) + 8);
  return (
    <section className="av-papers">
      <div>
        <div className="ins-name text-[32px] leading-[1.1]">Claude</div>
        {project && <div className={MUTED}>{project}</div>}
      </div>
      <dl>
        {session && <><dt>session</dt><dd>{session}</dd></>}
        {model && <><dt>model</dt><dd>{model}</dd></>}
        {startedAt && <><dt>started</dt><dd>{clock(startedAt)}</dd></>}
        {contextRatio != null && <><dt>context</dt><dd><ContextMoon ratio={contextRatio} size={11} />{Math.round(contextRatio * 100)}%</dd></>}
      </dl>
    </section>
  );
}

// What Claude is doing, from the newest row.
function doing(turn) {
  const run = turn.steps.at(-1)?.tools?.filter((t) => t.result === null) ?? [];
  if (!run.length) return 'is thinking';
  if (run.length > 1 && run.every((t) => AGENTS.has(t.name))) return `has ${run.length} agents out`;
  const { name, input } = run.at(-1);
  if (input.file_path) return `is ${name === 'Read' ? 'reading' : 'editing'} ${input.file_path.slice(baseAt(input.file_path))}`;
  return `is running ${input.command ?? input.description ?? name}`;
}

function LiveLine({ turns, working, now, current, atEnd, onJump, onLatest, onInterrupt, onClear }) {
  const last = turns.at(-1);
  const took = last.start && last.end ? ` in ${formatDuration(last.end - last.start)}` : '';
  return (
    <div className="av-live">
      {working ? (
        <>
          <Scanner label="Claude is working" />
          <span className="ins-name text-[15px] text-[var(--av-ink)]">Claude</span>
          <span className="min-w-0 truncate">{doing(last)}</span>
          {last.start && <span className="whitespace-nowrap text-[var(--av-ink)]">{formatTimer(now - last.start)}</span>}
        </>
      ) : <span className="min-w-0 truncate">turn {last.n} done{took} · {turns.length} turns</span>}
      <span className="flex-1" />
      <span className="av-print">
        {turns.map((t, i) => {
          const live = working && i === turns.length - 1;
          const secs = t.start && t.end ? (t.end - t.start) / 1000 : 0;
          return <button key={t.n} className="av-fp" data-live={live || undefined} aria-current={t.n === current} aria-label={`Turn ${t.n}`} title={`turn ${t.n} · ${t.prompt?.text.slice(0, 80) ?? 'resumed'}`} style={{ '--w': `${live ? 3 : Math.round(3 + 4 * Math.log10(1 + secs))}px` }} onClick={() => onJump(t.n)} />;
        })}
      </span>
      {!atEnd && <button className="av-key" onClick={onLatest}>[↓ latest]</button>}
      {working
        ? <button className="av-key inline-flex items-center gap-1.5" onClick={onInterrupt}><Keycap>esc</Keycap>interrupt</button>
        : (
          <>
            {onClear && <button className="av-key" title="Start a fresh conversation with /clear (Ctrl+Shift+L)" onClick={onClear}>[clear]</button>}
            <span className="inline-flex items-center gap-1 whitespace-nowrap"><Keycap>[</Keycap><Keycap>]</Keycap>turns</span>
          </>
        )}
    </div>
  );
}

// The time, ticking each second while `active`.
function useNow(active) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}

/**
 * Claude's conversation as turns, over the terminal it runs in (see
 * useAgentView). `color` is the terminal's ink; `palette` is the terminal's
 * theme, whose colours mark what changes, what looks and code.
 */
export function AgentView({ items, working, color, palette, project, sessionFile, tokenUsageStore, onInterrupt, onClear }) {
  const scroller = useRef(null);
  const [atEnd, setAtEnd] = useState(true);
  const [current, setCurrent] = useState(null);
  const now = useNow(working);
  const all = useMemo(() => groupTurns(items), [items]);
  const turns = all.slice(-MAX_TURNS);
  const lastN = turns.at(-1)?.n;

  useLayoutEffect(() => {
    const el = scroller.current;
    if (atEnd) el.scrollTop = el.scrollHeight;
  }, [items, working, atEnd]);

  const turnAt = (n) => scroller.current.querySelector(`[data-turn="${n}"]`);
  const jump = (n) => {
    const el = turnAt(Math.max(turns[0].n, Math.min(lastN, n)));
    if (el) scroller.current.scrollTo({ top: el.offsetTop - 4 });
  };
  const onScroll = (e) => {
    const el = e.currentTarget;
    const end = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
    setAtEnd(end);
    let cur = turns[0]?.n;
    if (end) cur = lastN;
    else for (const t of turns) if (turnAt(t.n)?.offsetTop <= el.scrollTop + 40) cur = t.n;
    setCurrent(cur);
  };
  const onKeyDown = (e) => {
    if (e.key !== '[' && e.key !== ']') return;
    e.preventDefault();
    const cur = current ?? lastN;
    // [ goes to the top of this turn first, then to the one before.
    const here = turnAt(cur);
    jump(e.key === ']' ? cur + 1 : here && scroller.current.scrollTop > here.offsetTop + 4 ? cur : cur - 1);
  };

  // --grow-overlay: a prompt box grown past one line lies over the terminal's last rows (Layout); the view ends above it.
  return (
    <div data-agent-view className="av absolute inset-0 z-10 flex flex-col pb-[calc(10px+var(--grow-overlay,0px))] text-[12px]" style={{ '--av-ink': color ?? 'var(--color-foreground)', '--av-act': palette?.magenta, '--av-look': palette?.blue, '--av-code': palette?.cyan }}>
      <div ref={scroller} data-pane-focus tabIndex={0} className="relative min-h-0 flex-1 overflow-y-auto px-[14px] pb-5 pt-[10px] outline-none" onScroll={onScroll} onKeyDown={onKeyDown}>
        {all.length <= MAX_TURNS && <Papers project={project} sessionFile={sessionFile} startedAt={all[0]?.start} tokenUsageStore={tokenUsageStore} />}
        {turns.length === 0 && <p className={`m-0 ${MUTED}`}>No turns yet. Type to prompt.</p>}
        {turns.map((turn) => <Turn key={turn.n} turn={turn} now={working && turn.n === lastN ? now : undefined} />)}
      </div>
      {turns.length > 0 && (
        <LiveLine turns={turns} working={working} now={now} current={current ?? lastN} atEnd={atEnd} onJump={jump} onLatest={() => scroller.current.scrollTo({ top: scroller.current.scrollHeight })} onInterrupt={onInterrupt} onClear={onClear} />
      )}
    </div>
  );
}
