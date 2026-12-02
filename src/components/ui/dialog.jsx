"use client"

import * as React from "react"
import * as DialogPrimitive from "@radix-ui/react-dialog"

import { cn } from "@/lib/utils"
import { Keycap } from "@/components/instrument/Keycap"
import { FrameHints, joinKeys } from "@/components/instrument/FrameHints"
import { Lamp } from "@/components/instrument/Lamp"
import { EmptyPlate } from "@/components/EmptyState"
import { DialogScopeContext } from "@/features/dialogs/dialogStore"

// What DialogContent tells DialogTitle to draw in the head row: the shortcut
// that opened the dialog, its lamp and its status.
const ShellContext = React.createContext(null)

// A dialog opened from a tab follows that tab: while another tab is active it
// is closed on screen (its component and state stay mounted) and it comes
// back when you return. Only controlled dialogs are gated.
function Dialog({
  open,
  ...props
}) {
  const scope = React.useContext(DialogScopeContext)
  const shown = open !== undefined && scope && !scope.active ? false : open
  return <DialogPrimitive.Root data-slot="dialog" open={shown} {...props} />;
}

function DialogTrigger({
  ...props
}) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogClose({
  ...props
}) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

function DialogPortal({
  ...props
}) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}

function DialogOverlay({
  className,
  ...props
}) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(
        "fixed inset-0 z-50 bg-black/60",
        className
      )}
      {...props} />
  );
}

const SIZES = {
  sm: "max-w-[440px]",
  md: "max-w-[540px]",
  lg: "max-w-[720px]",
  xl: "max-w-[960px]",
  full: "max-w-[calc(100vw-8px)] h-[calc(100vh-12px)]",
}

// A dialog is a pane floating over the app. Everything sits inside its frame:
//
//   ┌───────────────────────────────────────┐
//   │ New tab ^T                     status │
//   │ body                                  │
//   │ ───────────────────────────────────── │
//   │ FIG. 03        ↑ ↓ move ✦ ↵ open ✦ esc │
//   └───────────────────────────────────────┘
//
// The title is set in the name face (italic) and the status as a mono note in
// the head row (DialogTitle draws it); the FIG caption and key hints are the
// foot row.
// keys    shortcut that opens it, as a lit keycap after the title (['^','T'])
// lamp    only when it says something: 'blink' while work runs | 'ok' | 'warn' | 'fault'
// status  short text or a Scanner at the right end of the head row
// hints   [{ keys: ['↵'], label: 'open' }, …] in the foot row;
//         a clickable esc cap is always appended (escLabel, default "close")
// size    sm 440 | md 540 | lg 720 | xl 960 | full (window minus the gutter)
// tone    'fault' for destructive confirms: fault hairline and fault lamp
// kind    the engraved band under the top edge: 'ask' (default, waves) | 'run' (lines) |
//         'destroy' (dither, implied by tone 'fault'); full-size dialogs have no band
// fig     optional caption, printed FIG. <fig> at the left of the foot row
function DialogContent({
  className,
  children,
  overlayClassName,
  instant,
  size,
  tone,
  kind,
  keys,
  lamp,
  status,
  hints,
  escLabel = "close",
  fig,
  ...props
}) {
  const shell = React.useMemo(
    () => ({ keys, status, lamp: lamp === undefined ? (tone === "fault" ? "fault" : null) : lamp }),
    [keys, lamp, tone, status]
  )
  const hintList = Array.isArray(hints) ? hints : []
  const band = size === "full" ? undefined : tone === "fault" ? "destroy" : kind || "ask"
  return (
    <DialogPortal>
      <DialogOverlay className={instant ? "!animate-none" : overlayClassName} />
      <div className="fixed inset-0 z-50 flex items-center justify-center">
        <DialogPrimitive.Content
          data-slot="dialog-content"
          data-instant={instant || undefined}
          data-tone={tone || undefined}
          data-size={size || undefined}
          data-kind={band}
          className={cn(
            // minmax(0,1fr): an unbreakable path in the body would otherwise widen the
            // track past the frame and push the footer buttons out of it.
            "tui-pane tui-dialog grid w-full max-w-lg grid-cols-[minmax(0,1fr)] gap-4 px-5 font-mono",
            size && SIZES[size],
            className
          )}
          {...props}>
          <ShellContext.Provider value={shell}>
            {children}
          </ShellContext.Provider>
          <div className="tui-dialog-foot">
            {fig != null && (
              <span className="tui-dialog-fig">FIG. {fig}</span>
            )}
            <span className="tui-frame-hints">
              <FrameHints hints={hintList}>
                <span className="tui-frame-hint">
                  <DialogPrimitive.Close className="ins-cap ins-round" data-size="sm">
                    esc
                    <span className="sr-only">Close</span>
                  </DialogPrimitive.Close>
                  <span aria-hidden="true">{escLabel}</span>
                </span>
              </FrameHints>
            </span>
          </div>
        </DialogPrimitive.Content>
      </div>
    </DialogPortal>
  );
}

function DialogHeader({
  className,
  ...props
}) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-1.5 text-left", className)}
      {...props} />
  );
}

// Actions sit right-aligned, primary last: italic verbs, then the solid ink
// key. Pickers have none: Enter acts.
function DialogFooter({
  className,
  ...props
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn("flex flex-col-reverse gap-1.5 sm:flex-row sm:justify-end", className)}
      {...props} />
  );
}

function legendLamp(lamp) {
  if (!lamp) return null
  if (lamp === "blink") return <Lamp state="on" blink />
  return <Lamp state={lamp} />
}

function DialogTitle({
  className,
  children,
  ...props
}) {
  const shell = React.useContext(ShellContext)
  return (
    <div className="tui-dialog-head">
      <DialogPrimitive.Title
        data-slot="dialog-title"
        className={cn("ins-name text-foreground", className)}
        {...props}>
        {/* A text box of its own: ellipsis does nothing on the flex title itself. */}
        <span className="tui-dialog-title-text">{children}</span>
        {shell && legendLamp(shell.lamp)}
        {shell?.keys?.length > 0 && (
          <Keycap size="sm" lit>{joinKeys(shell.keys)}</Keycap>
        )}
      </DialogPrimitive.Title>
      {shell?.status != null && (
        <span className="tui-frame-status">{shell.status}</span>
      )}
    </div>
  );
}

function DialogDescription({
  className,
  ...props
}) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn("text-muted-foreground text-sm", className)}
      {...props} />
  );
}

// A group label in the body: a legend followed by a hairline, in place of a
// box around the group.
function DialogGroup({ label, className, children }) {
  return (
    <div className={cn("tui-dialog-group", className)}>
      <span className="ins-legend">{label}</span>
      {children}
    </div>
  );
}

// An empty list: a faint star and one line saying how to fill it.
function DialogEmpty({ className, children }) {
  return (
    <EmptyPlate className={cn("tui-dialog-empty", className)} title={children} />
  );
}

// A list row: name, a truncating preview, and ghost icon actions on the right.
// It bleeds into the gutter, so wrap a list of rows in a -mx-3 container.
function DialogRow({ name, preview, actions, selected, onClick }) {
  return (
    <div
      data-row
      onClick={onClick}
      className={`flex items-center justify-between gap-3 py-1.5 pl-3.5 pr-2 ${
        selected ? 'ins-row-selected' : 'hover:bg-[color-mix(in_srgb,var(--color-foreground)_5%,transparent)]'
      }`}
    >
      <div className="flex min-w-0 flex-1 items-baseline gap-3">
        <span className="shrink-0 truncate text-sm text-foreground">{name}</span>
        <span className="min-w-0 truncate text-xs text-muted-foreground">{preview}</span>
      </div>
      {actions && (
        <div className="flex items-center gap-1 ml-2" onClick={(e) => e.stopPropagation()}>
          {actions}
        </div>
      )}
    </div>
  );
}

// A scrolling body that says how much is under the fold: "12 more below",
// counting `items` (a selector for its rows) when given, else "more below".
// The line lies over the body's last pixels instead of taking a row, so
// reaching the end can't change the height and scroll back.
function DialogScroll({ className, items, children, ...props }) {
  const ref = React.useRef(null)
  const [below, setBelow] = React.useState(null)
  const measure = React.useCallback(() => {
    const el = ref.current
    if (!el) return
    if (el.scrollHeight - el.scrollTop - el.clientHeight <= 1) return setBelow(null)
    if (!items) return setBelow(0)
    const edge = el.getBoundingClientRect().bottom
    setBelow([...el.querySelectorAll(items)].filter((n) => n.getBoundingClientRect().top >= edge - 1).length)
  }, [items])
  // Rows come and go with filters and edits: measure after every render.
  React.useEffect(measure)
  React.useEffect(() => {
    const el = ref.current
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [measure])
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div ref={ref} onScroll={measure} className={cn("min-h-0 flex-1 overflow-y-auto", className)} {...props}>
        {children}
      </div>
      {below != null && (
        <p className="tui-dialog-more" aria-hidden="true">
          {below > 0 ? `${below} more below` : "more below"}
        </p>
      )}
    </div>
  );
}

// What a confirm or form acts on, as a sheet: keys in legend type, values in
// mono; a lamp-toned value is live state. facts is [{ label, value, tone }].
function DialogFacts({ facts }) {
  return (
    <dl className="grid grid-cols-[max-content_minmax(0,1fr)] items-baseline gap-x-4 gap-y-1.5 border-y border-[var(--ins-edge)] py-2">
      {facts.map((fact, i) => (
        <div key={`${fact.label}-${i}`} className="contents">
          <dt className="engraved-label">{fact.label}</dt>
          <dd
            className={`min-w-0 break-words font-mono text-xs tabular-nums ${
              fact.tone === 'lamp' ? 'text-[var(--ins-lamp)]' : 'text-foreground'
            }`}
          >
            {fact.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

// A form field: a legend label wired to its control, and an optional error.
function DialogField({ label, htmlFor, error, children }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="ins-legend text-[11px]">
        {label}
      </label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

export {
  Dialog,
  DialogRow,
  DialogField,
  DialogFacts,
  DialogScroll,
  DialogTrigger,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
  DialogGroup,
  DialogEmpty,
}
