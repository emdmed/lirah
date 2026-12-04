import { useEffect, useRef, useState } from 'react';

const OPEN_DELAY = 120;
// Covers the gap between trigger and menu.
const CLOSE_DELAY = 200;

/**
 * A Radix menu that opens on mouse hover instead of showing a tooltip. Spread
 * `root` on the menu, `trigger` on its trigger and `content` on its content.
 * Pass `open`/`onOpenChange` when the caller already controls the menu (keys
 * that open it). Clicks and keys keep working as before.
 */
export function useHoverOpen({ open: controlled, onOpenChange: onChange } = {}) {
  const [own, setOwn] = useState(false);
  const open = controlled ?? own;
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);

  const setOpen = (value) => {
    clearTimeout(timer.current);
    if (controlled === undefined) setOwn(value);
    onChange?.(value);
  };
  const later = (value, ms) => (e) => {
    if (e.pointerType !== 'mouse') return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(value), ms);
  };
  const hover = { onPointerEnter: later(true, OPEN_DELAY), onPointerLeave: later(false, CLOSE_DELAY) };

  return {
    // Not modal, so leaving the menu still reaches the page under it.
    root: { modal: false, open, onOpenChange: setOpen },
    trigger: {
      ...hover,
      // A click on a hover-opened trigger would toggle it shut; keep it open.
      onPointerDown: (e) => { if (open && e.pointerType === 'mouse') e.preventDefault(); },
    },
    content: hover,
  };
}
