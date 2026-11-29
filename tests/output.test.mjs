import test from 'node:test';
import assert from 'node:assert/strict';
import { transform } from 'esbuild';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../extension/output.ts', import.meta.url), 'utf8');
const { code } = await transform(source, { loader: 'ts', format: 'esm' });
const { cursorVisibleAfter } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);

test('a Zellij frame split mid-redraw leaves the cursor hidden until its last chunk', () => {
  // Captured from Zellij 0.46 under ConPTY: the two halves arrived 14 ms apart.
  const first = '\x1b[?25l\x1b[1m\x1b[H TABS\x1b[22m\x1b[29;169H';
  const second = '\x1b[1;32H│\x1b[2;32H│\x1b[3;33H\x1b[?25h';
  assert.equal(cursorVisibleAfter(first, true), false);
  assert.equal(cursorVisibleAfter(second, false), true);
  assert.equal(cursorVisibleAfter(first + second, true), true);
});
test('the last visibility change wins, and plain output keeps the previous state', () => {
  assert.equal(cursorVisibleAfter('\x1b[?25h text \x1b[?25l', true), false);
  assert.equal(cursorVisibleAfter('hello\r\n', false), false);
  assert.equal(cursorVisibleAfter('hello\r\n', true), true);
});
test('repeated cursor-style resets from other Zellij clients are dropped, real changes are kept', async () => {
  const { redundantOutput, cursorStyleAfter } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
  assert.equal(redundantOutput('\x1b[0 q', 0), true);
  assert.equal(redundantOutput('\x1b[0 q\x1b[0 q', 0), true);
  assert.equal(redundantOutput('\x1b[0 q', 6), false); // resets a bar cursor set by the program
  assert.equal(redundantOutput('\x1b[6 q', 0), false);
  assert.equal(redundantOutput('\x1b[0 qhello', 0), false);
  assert.equal(redundantOutput('', 0), false);
  assert.equal(cursorStyleAfter('\x1b[6 q text \x1b[2 q', 0), 2);
  assert.equal(cursorStyleAfter('text', 5), 5);
});
test('a frame that hid a visible cursor is held until it shows it again, briefly at most', async () => {
  const { holdFrame, FRAME_HOLD_MAX_MS } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
  assert.equal(holdFrame(true, false, 20), true); // first half of a split Zellij frame
  assert.equal(holdFrame(true, true, 20), false); // frame finished
  assert.equal(holdFrame(false, false, 20), false); // program keeps its cursor hidden
  assert.equal(holdFrame(true, false, FRAME_HOLD_MAX_MS), false); // never stall output for long
});
