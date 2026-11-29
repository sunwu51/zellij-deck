export type Key = Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'altKey' | 'metaKey' | 'shiftKey' | 'isComposing'>;
export type KeyAction = 'paste' | 'copy' | 'prefix' | 'default';

export function keyAction(event: Key): KeyAction {
  if (event.isComposing || event.altKey) return 'default';
  const key = event.key.toLowerCase();
  if ((event.ctrlKey || event.metaKey) && key === 'v') return 'paste';
  if ((event.ctrlKey && event.shiftKey && !event.metaKey && key === 'c') || (event.metaKey && !event.ctrlKey && key === 'c')) return 'copy';
  if (event.ctrlKey && !event.metaKey && !event.shiftKey && (event.code === 'Period' || key === '.')) return 'prefix';
  return 'default';
}

/**
 * xterm.js sends a bare CR for Shift+Enter, so the modifier is lost and chat TUIs submit. Send
 * ESC CR (Alt+Enter) instead, as Claude Code's /terminal-setup configures other terminals to.
 * The kitty encoding (CSI 13 ; 2 u) is not enough inside Zellij: it forwards Shift+Enter only to
 * programs that enabled the kitty protocol themselves and turns it into a plain CR for the rest,
 * which is what Codex on Windows receives (it reads console key events). Alt survives Zellij and
 * ConPTY, and both Claude Code and Codex insert a newline for it.
 */
export function newlineSequence(event: Key): string | null {
  if (event.altKey || event.metaKey || event.isComposing) return null;
  const shiftEnter = event.key === 'Enter' && event.shiftKey && !event.ctrlKey;
  // A bare LF from Ctrl+J can become Ctrl+Enter through Zellij/ConPTY.
  // Use the same Alt+Enter encoding for both newline shortcuts.
  const ctrlJ = event.key.toLowerCase() === 'j' && event.ctrlKey && !event.shiftKey;
  return shiftEnter || ctrlJ ? '\x1b\r' : null;
}

export function controlCharacter(key: string): string | null {
  if (!/^[a-z@\[\\\]\^_? ]$/i.test(key)) return null;
  if (key === ' ' || key === '@') return '\x00';
  if (key === '?') return '\x7f';
  const code = key.toUpperCase().charCodeAt(0);
  return code >= 65 && code <= 95 ? String.fromCharCode(code - 64) : null;
}
