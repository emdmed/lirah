import { useEffect, useLayoutEffect, useRef } from 'react';
import { Lamp } from './Lamp';

// Sections that don't fit drop to initials (CSS, on data-compact), measured at full names.
function fitSections(el) {
  if (!el) return;
  el.removeAttribute('data-compact');
  if (el.scrollWidth > el.clientWidth) el.setAttribute('data-compact', '');
}

// [ ] step through a pane's sections; true when the key was taken. Alt is
// allowed and AltGraph excused: ISO layouts type [ ] with AltGr.
export function stepSection(e, sections, current, onSection) {
  if ((e.key !== '[' && e.key !== ']') || !(e.getModifierState('AltGraph') || !(e.ctrlKey || e.metaKey))) return false;
  e.preventDefault();
  onSection(sections[(sections.indexOf(current) + (e.key === ']' ? 1 : -1) + sections.length) % sections.length]);
  return true;
}

// Pane title set into the top border line: `2  Terminal ▚ ● 12 of 40 ······ ^ J`.
// First child of a `.tui-pane` carrying `data-legend`. Key number in legend
// type, the name in italic, `status` (a mark: mascot, lamp) then `note` in
// mono; `trailing` (a key hint, usually) sits on the right end. The number
// lights from CSS when the pane holds focus; `lit` lights it (and the lamp)
// explicitly. A `status` mark stands in for the lamp.
// `sections` (TabButtons) stand in for the name, each in its own notch of the
// frame line: `1 tabs ── files ── features ······ 12 ‹`; the marks then sit
// after them. `sectionsLabel` names the tablist.
export function PaneLegend({ index, title, sections, sectionsLabel, status, note, lit = false, lamp, trailing }) {
  const lampState = lamp ?? (lit ? 'on' : 'off');
  const sectionsRef = useRef(null);
  const hasSections = sections != null;
  useLayoutEffect(() => fitSections(sectionsRef.current));
  useEffect(() => {
    const el = sectionsRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => fitSections(el));
    ro.observe(el);
    return () => ro.disconnect();
  }, [hasSections]);
  const marks = (
    <>
      {status != null && <span className="ins-pane-legend-status">{status}</span>}
      {(lamp != null || lit) && status == null && <Lamp state={lampState} />}
      {note != null && <span className="ins-pane-legend-note">{note}</span>}
    </>
  );
  const hasMarks = status != null || lamp != null || lit || note != null;
  return (
    <div className="ins-pane-legend">
      <span>
        {index != null && <span className="ins-legend ins-pane-key" data-lit={lit || undefined}>{index}</span>}
        {!hasSections && <span className="ins-name ins-pane-name">{title}</span>}
        {!hasSections && marks}
      </span>
      {hasSections && <div ref={sectionsRef} role="tablist" aria-label={sectionsLabel} className="ins-pane-sections">{sections}</div>}
      {hasSections && hasMarks && <span>{marks}</span>}
      {trailing && <span>{trailing}</span>}
    </div>
  );
}
