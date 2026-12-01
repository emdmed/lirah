import { useEffect, useLayoutEffect, useRef } from 'react';
import { Lamp } from './Lamp';

// Sections that don't fit give up their name for their icon, one at a time
// from the far end (CSS, on data-shed; the chosen one keeps its name). Still
// too wide with all shed: data-tight closes the icons up and rests their counts.
function fitSections(el) {
  if (!el) return;
  el.removeAttribute('data-tight');
  const tabs = [...el.children];
  tabs.forEach((t) => t.removeAttribute('data-shed'));
  const over = () => el.scrollWidth > el.clientWidth;
  for (let i = tabs.length - 1; i >= 0 && over(); i--) tabs[i].setAttribute('data-shed', '');
  if (over()) el.setAttribute('data-tight', '');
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
// With `sections` (TabButtons) the pane gets a header row under a plain frame
// line instead: `1 Tabs files features ······ 12 ‹`. The empty legend stays
// for the arrival hairline. `sectionsLabel` names the tablist. `header` gives a
// pane without sections the same row, led by its name.
export function PaneLegend({ index, title, sections, sectionsLabel, header = false, status, note, lit = false, lamp, trailing }) {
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
  const key = index != null && <span className="ins-legend ins-pane-key" data-lit={lit || undefined}>{index}</span>;
  if (hasSections || header) {
    return (
      <>
        <div className="ins-pane-legend" />
        <div className="ins-pane-header">
          {key}
          {hasSections
            ? <div ref={sectionsRef} role="tablist" aria-label={sectionsLabel} className="ins-pane-sections">{sections}</div>
            : <span className="ins-name ins-pane-name">{title}</span>}
          {marks}
          {trailing}
        </div>
      </>
    );
  }
  return (
    <div className="ins-pane-legend">
      <span>
        {key}
        <span className="ins-name ins-pane-name">{title}</span>
        {marks}
      </span>
      {trailing && <span>{trailing}</span>}
    </div>
  );
}
