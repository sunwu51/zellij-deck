const SHOW_CURSOR = '\x1b[?25h';
const HIDE_CURSOR = '\x1b[?25l';

/**
 * Whether the cursor is visible after `data` is written, given its visibility before (DECTCEM).
 * Zellij hides the cursor while it redraws and shows it again at the final position, so a
 * hidden cursor at the end of a batch means the frame is still incomplete.
 */
const CURSOR_STYLE = /\x1b\[(\d*) q/g;
const ONLY_CURSOR_STYLE = /^(?:\x1b\[\d* q)+$/;

/** The DECSCUSR cursor style (CSI Ps SP q, 0 = the terminal default) after `data` is written. */
export function cursorStyleAfter(data: string, style: number): number {
  let last = style;
  for (const match of data.matchAll(CURSOR_STYLE)) last = Number(match[1] || 0);
  return last;
}

/**
 * Whether writing `data` would change nothing: it only re-sends the cursor style the terminal
 * already has. Zellij sends CSI 0 SP q to every client each time any client renders, so another
 * client watching a busy tab floods this one with them. Each write still makes xterm redraw the
 * cursor row, and while an IME composition is open the candidate window jumps on every redraw.
 */
export function redundantOutput(data: string, style: number): boolean {
  return ONLY_CURSOR_STYLE.test(data) && cursorStyleAfter(data, style) === style;
}

export function cursorVisibleAfter(data: string, visible: boolean): boolean {
  const shown = data.lastIndexOf(SHOW_CURSOR);
  const hidden = data.lastIndexOf(HIDE_CURSOR);
  if (shown === hidden) return visible; // neither appears
  return shown > hidden;
}

/** Longest a half-drawn frame is held back; seen gaps are 14-33 ms. */
export const FRAME_HOLD_MAX_MS = 100;

/**
 * Whether to keep holding a batch instead of writing it: it hid a cursor that was visible when the
 * batch began and has not shown it again, so Zellij is still mid-redraw. A program that keeps its
 * cursor hidden starts each batch hidden and is never held.
 */
export function holdFrame(visibleAtStart: boolean, visibleNow: boolean, ageMs: number): boolean {
  return visibleAtStart && !visibleNow && ageMs < FRAME_HOLD_MAX_MS;
}
