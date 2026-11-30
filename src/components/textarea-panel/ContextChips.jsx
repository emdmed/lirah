import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { basename, getRelativePath } from "../../utils/pathUtils";
import { FILE_STATE_LABELS, FILE_STATE_ORDER } from "./FileStateSelector";
import { Chat, Code, File, Files, Folder } from "@/components/icons";
import { tokenBarScale } from "./contextSummary";
import { fmtTokens } from "@/features/file-analysis/Fig19Detail";

const NO_EXTRAS = [];
const CHIP = "inline-flex items-center shrink-0 max-w-full edge-engraved font-mono leading-none";
// sm: the prompt box. md: the context pane, where the tag (click to cycle)
// and the × sit side by side and need 20px to be hit apart.
const SIZES = {
  sm: { chip: "h-4 text-[11px]", tag: "h-4 px-1", remove: "h-4 w-4", list: "gap-1 max-h-[76px]" },
  md: { chip: "h-5 text-[11px]", tag: "h-5 px-1.5", remove: "h-5 w-5 text-[13px]", list: "gap-1.5 max-h-[68px]" },
};
// EDIT is the default intent: printed in ink, so colour marks only the
// files that differ from it.
const DEFAULT_STATE = 'modify';
const DEFAULT_TAG = 'text-foreground';
// EDIT chips carry the ink frame: the chip-sized form of the files pane's
// inverse video (DESIGN rule 9). An outline, since it paints above the
// segment hairlines (an inset shadow sits under them and showed gaps).
const INK_FRAME = { outline: "1px solid var(--color-foreground)", outlineOffset: "-1px" };
// Under 300 lines the whole file is sent (see buildPrompt).
const LEVEL_SHORT = { symbols: "sym", signatures: "sig", skeleton: "skel" };
function fileLevel(fileSymbols, abs) {
  const tokens = fileSymbols?.getLevelTokens(abs);
  if (!tokens) return null;
  const mode = fileSymbols.getLineCount(abs) >= 300 ? fileSymbols.getFileViewMode(abs) : "whole";
  return tokens[mode] == null ? null : { label: LEVEL_SHORT[mode] || "full", tokens: tokens[mode] };
}
// A hairline before each control splits a chip into its hit zones: name, intent, ×.
const SEGMENT = "shadow-[inset_1px_0_0_var(--tui-line)] hover:bg-foreground/5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";
const REMOVE = cn(SEGMENT, "flex items-center justify-center shrink-0 text-muted-foreground hover:text-foreground");
// The kind icon leads the chip; the kind word lives in the chip's title.
const ICON = "ml-1.5 shrink-0 text-muted-foreground";
const EXTRA_ICONS = { feature: Files, template: Chat, instructions: Chat };
const NAME = "px-1.5 truncate max-w-[32ch] text-foreground";
// The name's box, so the token bar can sit under it without being clipped by the truncation.
const LABEL = "relative self-stretch flex items-center min-w-0";
const BAR = "absolute left-1.5 bottom-px h-[2px] bg-[var(--ins-legend)]";
// One character of the 11px mono label.
const CH = 6.6;

/**
 * The prompt's attached context as removable chips: files (with their
 * EDIT/READ/COPY state, click to cycle; then the detail level and tokens
 * when `fileSymbols` (useFileSymbols) knows them, with a bar under the name
 * on one token scale for the list) and picked code elements. Each chip is
 * led by its kind's icon. `extras`
 * adds other things the prompt carries ({ key, tag, name, detail, title, onRemove }:
 * linked repos, the instruction template), so the list can be the
 * whole manifest.
 */
export function ContextChips({
  selectedFiles,
  fileStates,
  selectedElements,
  currentPath,
  onSetFileState,
  onRemoveFile,
  onRemoveElement,
  extras = NO_EXTRAS,
  size = "sm",
  fileSymbols,
}) {
  const sz = SIZES[size];
  // Grouped by intent (EDIT, then READ, then COPY), selection order within.
  const files = useMemo(() => Array.from(selectedFiles || [])
    .map((abs) => ({
      abs,
      name: basename(abs),
      rel: getRelativePath(abs, currentPath),
      state: fileStates?.get(abs) || DEFAULT_STATE,
    }))
    .sort((a, b) => FILE_STATE_ORDER.indexOf(a.state) - FILE_STATE_ORDER.indexOf(b.state)),
  [selectedFiles, fileStates, currentPath]);

  const elements = useMemo(() => {
    const out = [];
    selectedElements?.forEach((els, filePath) => {
      const rel = getRelativePath(filePath, currentPath);
      els.forEach((el) => out.push({ filePath, rel, el }));
    });
    return out;
  }, [selectedElements, currentPath]);

  if (files.length === 0 && elements.length === 0 && extras.length === 0) {
    return (
      <p className="px-1 text-[11px] font-mono text-muted-foreground">
        No context. Select files in the sidebar or type @ to mention one.
      </p>
    );
  }

  const levels = files.map((f) => fileLevel(fileSymbols, f.abs));
  const scale = tokenBarScale(files.map((f, i) => ({ tokens: levels[i]?.tokens, labelWidth: Math.min(f.name.length, 32) * CH })));

  return (
    <ul className={cn("flex flex-wrap overflow-y-auto", sz.list)} aria-label="Context attached to the prompt">
      {files.map(({ abs, name, rel, state }, i) => {
        const next = FILE_STATE_ORDER[(FILE_STATE_ORDER.indexOf(state) + 1) % FILE_STATE_ORDER.length];
        const on = state === DEFAULT_STATE;
        const level = levels[i];
        return (
          <li key={abs} className={cn(CHIP, sz.chip)} style={on ? INK_FRAME : undefined} title={`file · ${rel}`}>
            <File size={12} className={cn(ICON, on && "text-foreground")} aria-hidden />
            <span className={LABEL}>
              <span className={NAME}>{name}</span>
              {level && <span className={BAR} style={{ width: level.tokens * scale }} aria-hidden />}
            </span>
            <button
              type="button"
              onClick={() => onSetFileState?.(abs, next)}
              disabled={!onSetFileState}
              aria-label={`${name}: ${FILE_STATE_LABELS[state]}. Change to ${FILE_STATE_LABELS[next]}`}
              title={onSetFileState ? `${FILE_STATE_LABELS[state]} · click to cycle ${FILE_STATE_ORDER.map((s) => FILE_STATE_LABELS[s]).join(' → ')}` : undefined}
              className={cn(sz.tag, SEGMENT, "shrink-0 lowercase hover:text-foreground disabled:hover:bg-transparent", on ? DEFAULT_TAG : "text-muted-foreground")}
            >
              {FILE_STATE_LABELS[state]}
            </button>
            {level && <span className="pr-1.5 shrink-0 whitespace-nowrap tabular-nums text-[var(--ins-faint)]">{level.label} {fmtTokens(level.tokens)}</span>}
            {onRemoveFile && (
              <button type="button" onClick={() => onRemoveFile(abs)} aria-label={`Remove ${name} from context`} className={cn(REMOVE, sz.remove)}>
                ×
              </button>
            )}
          </li>
        );
      })}
      {elements.map(({ filePath, rel, el }) => {
        const lines = el.line === el.endLine ? `${el.line}` : `${el.line}-${el.endLine}`;
        return (
          <li key={`${filePath}:${el.key}`} className={cn(CHIP, sz.chip)} title={`${el.type} · ${rel}:${lines}`}>
            <Code size={12} className={ICON} aria-hidden />
            <span className={NAME}>{el.displayName}</span>
            {onRemoveElement && (
              <button type="button" onClick={() => onRemoveElement(filePath, el.key)} aria-label={`Remove ${el.displayName} from context`} className={cn(REMOVE, sz.remove)}>
                ×
              </button>
            )}
          </li>
        );
      })}
      {extras.map(({ key, tag, name, detail, title, onRemove }) => {
        const KindIcon = EXTRA_ICONS[tag] || Folder;
        return (
        <li key={key} className={cn(CHIP, sz.chip)} title={`${tag} · ${title || name}`}>
          <KindIcon size={12} className={ICON} aria-hidden />
          <span className={NAME}>{name}</span>
          {detail && <span className="pr-1.5 shrink-0 whitespace-nowrap tabular-nums text-[var(--ins-faint)]">{detail}</span>}
          {onRemove && (
            <button type="button" onClick={onRemove} aria-label={`Remove ${name} from context`} className={cn(REMOVE, sz.remove)}>
              ×
            </button>
          )}
        </li>
        );
      })}
    </ul>
  );
}
