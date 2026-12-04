import { forwardRef, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, memo } from "react";
import { cn } from "@/lib/utils";
import { TokenCostEstimate } from "../../features/token-budget/TokenCostEstimate";
import { basename } from "../../utils/pathUtils";
import { ProjectToolbar } from "./ProjectToolbar";
import { TemplateSelector, TemplateMenuItems } from "./TemplateSelector";
import { ContextChips } from "./ContextChips";
import { ModeSegment, InputModeSwitch } from "./ModeSegment";
import { MODE_TOKENS, FILE_STATE_LABELS, FILE_STATE_ORDER } from "./FileStateSelector";
import { PaneLegend } from "../instrument/PaneLegend";
import { Fig32FilesByIntent } from "./Fig32FilesByIntent";
import { Fig36FeatureFiles } from "../../features/feature-map/Fig36FeatureFiles";
import { focusPane, findVisiblePane } from "../../hooks/usePaneShortcuts";
import { PickerRow } from "../ui/picker";
import { matches } from "../../lib/shortcuts";
import { useToast } from "../../features/toast";
import { errorMessage } from "../../lib/errorMessage";
import { useFeatureMap } from "../../features/feature-map/useFeatureMap";
import { matchFeatures } from "../../features/feature-map/matchFeatures";
import { pinFeature, unpinFeature, useTabFeatures } from "../../features/feature-map/useTabFeatures";
import { getTypedLine, subscribeTypedLine } from "../../features/tabs/typedLine";
import { buttonVariants } from '@/components/ui/button';
import { ChevronDown } from "@/components/icons";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuShortcut,
  DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { FileGroupsMenuItems } from "../../features/file-groups";
import { usePromptTemplates } from "../../features/templates";

const NO_REPOS = [];
const NO_FILES = new Set();
const NO_ELEMENTS = new Map();
const NO_PROMPT = '';
// Up to this many files are listed by name; past it they fold to a tally
// while the files pane (which lists them all) is open.
const FILE_NAME_LIMIT = 8;
const TYPING = 'input, textarea, select, [contenteditable="true"]';
// Narrower than this the adders fold into one `+ add` menu (zen columns).
const FOLD_WIDTH = 700;
// The jumps among the adders: each goes to the pane that fills its kind of
// context, in pane order. Their keys are in the tooltips.
const GHOSTS = [
  { row: 'files', label: 'files', shortcut: 'Alt+1', pane: 1, title: 'Pick files in the files pane' },
  { row: 'repos', label: 'repos', shortcut: 'Alt+4', pane: 4, title: "Link another tab's repo from the workspace pane" },
  { row: 'features', label: 'feature', shortcut: 'Alt+5', title: 'Pin a feature from the feature map' },
];
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const GHOST = "inline-flex items-center gap-1.5 h-5 shrink-0 font-mono text-[11px] leading-none text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:text-foreground";

// One adder: `+ word`. A real button, so it can also be a menu's trigger.
const Ghost = forwardRef(function Ghost({ children, ...props }, ref) {
  return (
    <button ref={ref} type="button" {...props} className={`group/ghost ${GHOST}`}>
      <span className="text-faint group-hover/ghost:text-foreground group-focus-visible/ghost:text-foreground" aria-hidden>+</span>
      <span className="inline-flex items-center gap-1">{children}</span>
    </button>
  );
});

/**
 * The prompt pane without the prompt: what Lirah attaches to the next prompt
 * typed in the terminal. One header row, the same as the side panes', then the
 * attached things as one run of chips.
 *
 *   3 Attached ● 4 items ~2,412 tok  peek ····· + files + repos + instructions + saved set  terminal|prompt box
 *   [app.jsx edit ×] [README.md read ×] [fn parse ×] [api ×] [Bugfix ×]
 *
 * Empty, the pane is the header row alone. Filled, a floor of one chip row
 * and a ceiling of three keep its height steady while things come and go, so
 * the terminal above doesn't resize (and its CLI repaint) each time.
 *
 * More than FILE_NAME_LIMIT files fold to a tally while the files pane shows
 * them. Alt+3 lands on the chips; there i / p / k insert, peek and keep.
 * In a narrow pane the adders fold into one `+ add` menu.
 *
 * Delivery is the header's status: Lirah's Claude Code hook attaches the
 * context on submit, then the status says what went, for a moment.
 * Without the hook (other CLIs, hook off) an `insert` key types it instead.
 */
export const ContextStatus = memo(function ContextStatus({
  selectedFiles,
  fileStates,
  selectedElements,
  currentPath,
  fileSymbols,
  linkedRepos = NO_REPOS,
  onSetFileState,
  onRemoveFile,
  onRemoveElement,
  onUnlinkRepo,
  keepFilesAfterSend = false,
  onToggleKeepFiles,
  selectedTemplateId,
  templateTitle,
  onSelectTemplate,
  onManageTemplates,
  templateDropdownOpen,
  onTemplateDropdownOpenChange,
  projectPath,
  onLoadGroup,
  onSaveGroup,
  promptBase,
  filesPaneOpen = true,
  hookDelivers = false,
  attachedSummary = null,
  onInsert,
  onOpenBox,
  tabId,
  sessionId,
  featureProject,
}) {
  const fileCount = selectedFiles?.size || 0;
  const hasContext = !!promptBase?.text;
  const [peekOpen, setPeekOpen] = useState(false);
  const peeking = peekOpen && hasContext;
  const peekId = useId();

  const elementCount = useMemo(() => {
    let count = 0;
    selectedElements?.forEach((els) => { count += els.length; });
    return count;
  }, [selectedElements]);

  // Feature map context: pinned features (sent as FEATURE lines) and the ones
  // the prompt being typed names, which the hook adds on submit.
  const toast = useToast();
  const rootRef = useRef(null);
  const manifestRef = useRef(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const featureMap = useFeatureMap(featureProject);
  const mapFeatures = featureMap.map?.features;
  const hasMap = Array.isArray(mapFeatures) && mapFeatures.length > 0;
  const { pinnedFeatures } = useTabFeatures(tabId);
  // A key of the matches, so keystrokes that change nothing don't re-render.
  const matchKey = useSyncExternalStore(subscribeTypedLine, () => (hasMap
    ? matchFeatures(featureMap.map, getTypedLine(sessionId)).map((m) => `${m.id}\t${m.word}\t${m.files.length}`).join('\n')
    : ''));
  const matched = useMemo(() => {
    if (!matchKey) return [];
    const pinnedIds = new Set(pinnedFeatures.map((f) => f.id));
    return matchFeatures(featureMap.map, getTypedLine(sessionId)).filter((m) => !pinnedIds.has(m.id));
  }, [matchKey, pinnedFeatures, featureMap.map, sessionId]);
  const pin = (id) => {
    const f = mapFeatures?.find((x) => x.id === id);
    if (f) pinFeature(tabId, featureProject, f).catch((e) => toast.error(errorMessage(e)));
  };
  const featureChips = useMemo(() => pinnedFeatures.map((f) => ({
    key: `feature:${f.id}`,
    tag: 'feature',
    name: f.name,
    detail: plural(f.files.length, 'file'),
    title: f.files.join('\n'),
    onRemove: () => unpinFeature(tabId, f.id),
  })), [pinnedFeatures, tabId]);
  // What goes: every pinned file, plus the hook's matches (matchFeatures caps those).
  const featureCount = pinnedFeatures.length + matched.length;

  // Alt+5 opens the picker in the tab on screen. Capture, so xterm can't take it.
  useEffect(() => {
    if (!hasMap) return undefined;
    const onKeyDown = (e) => {
      if (!matches('add-feature', e)) return;
      if (!rootRef.current || findVisiblePane(3) !== rootRef.current) return;
      e.preventDefault();
      e.stopPropagation();
      setPickerOpen(true);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [hasMap]);
  const closePicker = () => {
    setPickerOpen(false);
    manifestRef.current?.focus({ preventScroll: true });
  };

  const repoChips = useMemo(() => linkedRepos.map((r) => ({
    key: `repo:${r.path}`,
    tag: r.role || 'repo',
    name: r.name || basename(r.path, r.path),
    title: r.path,
    onRemove: onUnlinkRepo ? () => onUnlinkRepo(r.path) : undefined,
  })), [linkedRepos, onUnlinkRepo]);

  const instructionChips = useMemo(() => {
    const out = [];
    if (selectedTemplateId && templateTitle) {
      out.push({ key: 'template', tag: 'template', name: templateTitle, onRemove: () => onSelectTemplate?.(null) });
    }
    return out;
  }, [selectedTemplateId, templateTitle, onSelectTemplate]);

  const extras = useMemo(() => [...featureChips, ...repoChips, ...instructionChips], [featureChips, repoChips, instructionChips]);
  const count = fileCount + elementCount + featureCount + repoChips.length + instructionChips.length;

  // The lamp carries the emphasis; the words stay in ink.
  let status = 'nothing';
  let lamp;
  if (attachedSummary) {
    status = `${attachedSummary} went with your prompt`;
    lamp = 'ok';
  } else if (count > 0) {
    status = hasContext && !hookDelivers ? `${plural(count, 'item')} · not sent` : plural(count, 'item');
    lamp = hookDelivers ? 'on' : undefined;
  }

  // Zen columns are narrow: there the adders fold into one menu.
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([entry]) => setNarrow(entry.contentRect.width < FOLD_WIDTH));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const [addOpen, setAddOpen] = useState(false);
  // Runs once the add menu has closed, so the jump's focus isn't taken back by the trigger.
  const afterAdd = useRef(null);
  const { templates } = usePromptTemplates();
  // Folded, the templates shortcut opens the add menu that holds them.
  useEffect(() => {
    if (!narrow || !templateDropdownOpen) return;
    onTemplateDropdownOpenChange?.(false);
    setAddOpen(true);
  }, [narrow, templateDropdownOpen, onTemplateDropdownOpenChange]);

  // Keep lives in the files pane's context header; here only while it's closed.
  const showKeep = !filesPaneOpen && onToggleKeepFiles;
  const showInsert = hasContext && !hookDelivers && !attachedSummary;

  const keepShown = !!onToggleKeepFiles;
  const toggleKeep = () => onToggleKeepFiles?.(!keepFilesAfterSend);
  const togglePeek = () => setPeekOpen((v) => !v);

  // Pane keys, lazygit style: only while focus is in this pane and not in
  // something you type into; menus portal out, so they never see these.
  const onPaneKeyDown = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.target instanceof Element && e.target.closest(TYPING)) return;
    const key = e.key.toLowerCase();
    if (key === 'i' && showInsert) onInsert?.();
    else if (key === 'p' && hasContext) togglePeek();
    else if (key === 'k' && keepShown) toggleKeep();
    else return;
    e.preventDefault();
  };

  const chipProps = {
    fileStates,
    currentPath,
    onSetFileState,
    onRemoveFile,
    onRemoveElement,
    size: "md",
    fileSymbols,
  };
  const ghosts = GHOSTS.filter((g) => g.row !== 'features' || hasMap);
  const jump = (g) => (g.pane ? focusPane(g.pane) : setPickerOpen(true));

  // Too many files to name: a tally stands in while the files pane lists them.
  const tallied = filesPaneOpen && fileCount > FILE_NAME_LIMIT;
  const hasChips = (!tallied && fileCount > 0) || elementCount > 0 || extras.length > 0;
  const listed = !attachedSummary && (tallied || hasChips || matched.length > 0);

  // Beside the status: what you can do with what is attached.
  const note = (
    <span className="inline-flex items-center gap-2">
      <span title={count > 0 || attachedSummary ? undefined : 'Prompts go as typed'}>{status}</span>
      {hasContext && !attachedSummary && <TokenCostEstimate promptBase={promptBase} textareaContent={NO_PROMPT} projectPath={currentPath} />}
      {hasContext && (
        <ModeSegment
          size="md"
          onClick={togglePeek}
          aria-expanded={peeking}
          aria-controls={peekId}
          label={peeking ? 'Hide the text that will be appended' : 'Read the text that will be appended'}
          title="Read the exact text appended to your prompt  ·  p"
        >
          {peeking ? 'hide text' : 'peek'}
        </ModeSegment>
      )}
      {showInsert && (
        <ModeSegment
          size="md"
          lit
          onClick={onInsert}
          label="Insert the context into the terminal"
          title="This CLI has no Lirah hook: type the context into the terminal, then add your prompt  ·  i  ·  :insert"
          className="px-2 shadow-[inset_0_0_0_1px_var(--ins-lamp)]"
        >
          insert
        </ModeSegment>
      )}
      {showKeep && (
        <ModeSegment
          size="md"
          lit={keepFilesAfterSend}
          lamp={keepFilesAfterSend ? 'ok' : 'off'}
          pressed={keepFilesAfterSend}
          onClick={toggleKeep}
          label={keepFilesAfterSend ? 'Keep attached items after send is on. Turn off' : 'Keep attached items after send is off. Turn on'}
          title="Keep this context for the prompt after the next one  ·  k"
        >
          keep
        </ModeSegment>
      )}
    </span>
  );

  // The ways to add, in pane order; folded into one menu when the pane is narrow.
  const adders = narrow ? (
    <DropdownMenu hover open={addOpen} onOpenChange={setAddOpen}>
      <DropdownMenuTrigger asChild>
        <Ghost title="Add to what goes with your next prompt" aria-label="Add to what goes with your next prompt">
          add
          <ChevronDown size={12} className="text-faint" />
        </Ghost>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        side="top"
        className="w-52 text-xs"
        onCloseAutoFocus={(e) => {
          if (!afterAdd.current) return;
          e.preventDefault();
          afterAdd.current();
          afterAdd.current = null;
        }}
      >
        {ghosts.map((g) => (
          <DropdownMenuItem key={g.row} title={g.title} onSelect={() => { afterAdd.current = () => jump(g); }} className="cursor-pointer py-1">
            {g.label}
            <DropdownMenuShortcut>{g.shortcut}</DropdownMenuShortcut>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="py-1">instructions</DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="w-60 text-xs">
            <TemplateMenuItems templates={templates} selectedTemplateId={selectedTemplateId} onSelectTemplate={onSelectTemplate} onManageTemplates={onManageTemplates} onClose={() => setAddOpen(false)} />
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="py-1">saved set</DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="w-56 text-xs">
            <FileGroupsMenuItems projectPath={projectPath} onLoadGroup={onLoadGroup} onSaveGroup={onSaveGroup} hasSelectedFiles={fileCount > 0} />
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  ) : (
    <>
      {ghosts.map((g) => (
        <Ghost key={g.row} onClick={() => jump(g)} title={`${g.title}  ·  ${g.shortcut}`} aria-label={g.title} aria-keyshortcuts={g.shortcut}>
          {g.label}
        </Ghost>
      ))}
      <TemplateSelector
        selectedTemplateId={selectedTemplateId}
        onSelectTemplate={onSelectTemplate}
        onManageTemplates={onManageTemplates}
        open={templateDropdownOpen}
        onOpenChange={onTemplateDropdownOpenChange}
        showSelectedBadge={false}
        trigger={<Ghost title="Add instructions: a template appended to your prompt" aria-label="Add instructions">instructions</Ghost>}
      />
      <ProjectToolbar
        projectPath={projectPath}
        onLoadGroup={onLoadGroup}
        onSaveGroup={onSaveGroup}
        fileCount={fileCount}
        trigger={<Ghost title="Load or save a set of attached files for this project" aria-label="Saved sets">saved set</Ghost>}
      />
    </>
  );

  return (
    <div ref={rootRef} data-pane="3" data-title="[3] attached" data-legend data-empty={listed || peeking || pickerOpen ? undefined : ''} className="tui-pane flex flex-col px-px pt-[7px] pb-[7px]" onKeyDown={onPaneKeyDown}>
      <PaneLegend
        index={3}
        header
        title="Attached"
        note={note}
        lamp={lamp}
        trailing={(
          <span className="ml-auto flex shrink-0 items-center gap-3 whitespace-nowrap pr-1">
            {adders}
            {onOpenBox && <InputModeSwitch mode="terminal" onChange={onOpenBox} />}
          </span>
        )}
      />
      {/* Announces pending / attached for screen readers; the header shows it. */}
      <span className="sr-only" role="status" aria-live="polite">
        {count > 0 || attachedSummary ? `Attached: ${status}` : 'Nothing attached. Prompts go as typed.'}
      </span>

      {/* What gets appended, as one run of chips: a floor of one row and a
          ceiling of three keep the pane's height steady. Alt+3 lands here
          (data-pane-focus), so the pane keys work at once and the list
          scrolls with the arrow keys; empty, it keeps the focus and no height. */}
      <section
        aria-label="Attached to your next prompt"
        ref={manifestRef}
        tabIndex={0}
        data-pane-focus
        className={cn('focus:outline-none', listed ? 'flex flex-col gap-1 px-3 py-2 max-h-[84px] overflow-y-auto' : 'h-0 overflow-hidden')}
      >
        {listed && (
          <>
            {tallied && (
              <Fig32FilesByIntent
                selectedFiles={selectedFiles}
                fileStates={fileStates}
                fallback={<FileTally selectedFiles={selectedFiles} fileStates={fileStates} />}
              />
            )}
            {hasChips && (
              <ContextChips {...chipProps} selectedFiles={tallied ? NO_FILES : selectedFiles} selectedElements={selectedElements || NO_ELEMENTS} extras={extras} />
            )}
            {featureChips.length > 0 && <Fig36FeatureFiles features={pinnedFeatures} />}
            {matched.length > 0 && (
              <ul className="flex flex-wrap gap-1" aria-label="Features your prompt names, added on submit">
                {matched.map((m) => (
                  <li
                    key={m.id}
                    className="inline-flex items-center shrink-0 max-w-full h-5 border border-dashed border-[var(--ins-faint)] font-mono text-[11px] leading-none"
                    title={`"${m.word}" in your prompt · the hook adds ${plural(m.files.length, 'file')} on submit`}
                  >
                    <span className="pl-1 text-muted-foreground">{m.word}</span>
                    <span className="px-1 truncate text-foreground">{m.name}</span>
                    <button
                      type="button"
                      onClick={() => pin(m.id)}
                      aria-label={`Pin ${m.name} to the context`}
                      className={buttonVariants({ variant: 'ghost', size: 'panel' })}
                    >
                      pin
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>

      {pickerOpen && hasMap && (
        <FeaturePicker
          features={mapFeatures}
          pinnedIds={new Set(pinnedFeatures.map((f) => f.id))}
          onAdd={(f) => { pin(f.id); closePicker(); }}
          onClose={closePicker}
        />
      )}

      {peeking && (
        <pre
          id={peekId}
          className="max-h-48 overflow-auto edge-engraved mx-3 my-2 px-3 py-2 text-[11px] leading-relaxed font-mono whitespace-pre-wrap break-words text-muted-foreground"
          aria-label="Text appended to your next prompt"
        >
          {promptBase.text}
        </pre>
      )}
    </div>
  );
});

// `+ add feature`: filter the map by name or alias, ↑ ↓ to move, Enter pins,
// Esc closes. Already pinned features are left out.
function FeaturePicker({ features, pinnedIds, onAdd, onClose }) {
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const listId = useId();
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return features.filter((f) => f?.id && !pinnedIds.has(f.id)
      && (!q || [f.name, f.id, ...(Array.isArray(f.aliases) ? f.aliases : [])].some((w) => String(w ?? '').toLowerCase().includes(q))));
  }, [features, pinnedIds, query]);
  const at = Math.min(cursor, shown.length - 1);
  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') setCursor(Math.min(at + 1, shown.length - 1));
    else if (e.key === 'ArrowUp') setCursor(Math.max(at - 1, 0));
    else if (e.key === 'Enter') { if (shown[at]) onAdd(shown[at]); }
    else if (e.key === 'Escape') onClose();
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  return (
    <div className="edge-engraved mx-3 my-2 flex flex-col" onKeyDown={onKeyDown}>
      <input
        autoFocus
        value={query}
        onChange={(e) => { setQuery(e.target.value); setCursor(0); }}
        onBlur={(e) => { if (!e.currentTarget.parentElement.contains(e.relatedTarget)) onClose(); }}
        placeholder="add feature · filter by name or alias"
        aria-label="Filter features by name or alias"
        role="combobox"
        aria-expanded="true"
        aria-controls={listId}
        aria-activedescendant={shown[at] ? `${listId}-${at}` : undefined}
        className="h-7 px-3 bg-transparent font-mono text-[12px] text-foreground placeholder:text-muted-foreground border-b border-[var(--ins-edge)] focus:outline-none"
      />
      <div id={listId} role="listbox" aria-label="Features" className="max-h-40 overflow-y-auto py-1">
        {shown.length === 0 ? (
          <p className="px-3.5 py-1 font-mono text-[11px] text-muted-foreground">no feature matches</p>
        ) : shown.map((f, i) => (
          <PickerRow
            key={f.id}
            id={`${listId}-${i}`}
            tabIndex={-1}
            glyph={i === at ? '›' : ''}
            name={String(f.name || f.id)}
            path={Array.isArray(f.aliases) ? f.aliases.join(', ') : ''}
            tag={plural(Array.isArray(f.files) ? f.files.length : 0, 'file')}
            selected={i === at}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onAdd(f)}
          />
        ))}
      </div>
    </div>
  );
}

// FIG.32's fallback: files as a tally by intent, once there are too many to
// list and the files pane shows them: `12 files: 8 EDIT · 3 READ · 1 COPY · listed in the files pane`,
// or `19 files, all EDIT · listed in the files pane` when they share one intent.
// Plain text: only chips are boxed, because only chips respond.
function FileTally({ selectedFiles, fileStates }) {
  const total = selectedFiles?.size || 0;
  const counts = {};
  selectedFiles?.forEach((path) => {
    const state = fileStates?.get(path) || 'modify';
    counts[state] = (counts[state] || 0) + 1;
  });
  const parts = FILE_STATE_ORDER.filter((s) => counts[s]);
  const tone = (state) => (state === 'modify' ? 'text-foreground' : TALLY_TONE[state]);
  if (parts.length === 1) {
    const [state] = parts;
    return (
      <p className="flex flex-wrap items-center gap-x-1.5 min-h-5 text-[11px] font-mono">
        <span className="text-foreground">{total} files, all</span>
        <span className={cn("tracking-[0.08em]", tone(state))}>{FILE_STATE_LABELS[state]}</span>
        <span className="text-faint" aria-hidden="true">·</span>
        <span className="text-muted-foreground">listed in the files pane</span>
      </p>
    );
  }
  return (
    <p className="flex flex-wrap items-center gap-x-1.5 min-h-5 text-[11px] font-mono">
      <span className="text-foreground">{total} files:</span>
      {parts.map((state, i) => (
        <span key={state} className="inline-flex items-center gap-x-1.5">
          {i > 0 && <span className="text-faint" aria-hidden="true">·</span>}
          <span className="text-foreground">{counts[state]}</span>
          <span className={cn("tracking-[0.08em]", tone(state))}>
            {FILE_STATE_LABELS[state]}
          </span>
        </span>
      ))}
      <span className="text-faint" aria-hidden="true">·</span>
      <span className="text-muted-foreground">listed in the files pane</span>
    </p>
  );
}

// The chips' intent colours, as text only.
const TALLY_TONE = Object.fromEntries(
  Object.entries(MODE_TOKENS).map(([state, cls]) => [state, cls.split(' ').filter((c) => c.startsWith('text-')).join(' ')]),
);
