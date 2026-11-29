// The toolbar: every tool the player can pick, its key, its label and the hint
// the bottom bar shows while it is active. Placement rules live in input.js;
// this file only names the tools so the renderer and the input agree.
export const TOOLS = [
  { id: 'wood', key: '1', name: 'Wood plank', hint: 'Drag to lay a plank — longer drag, longer plank' },
  { id: 'stone', key: '2', name: 'Stone block', hint: 'Click to drop a heavy stone block' },
  { id: 'steel', key: '3', name: 'Steel beam', hint: 'Drag to lay a long, heavy steel beam' },
  { id: 'ball', key: '4', name: 'Bouncy ball', hint: 'Click to drop a bouncy ball — flick it with the hand' },
  { id: 'balloon', key: '5', name: 'Balloon', hint: 'Click to release a balloon — it lifts what it is tied to' },
  { id: 'rocket', key: '6', name: 'Rocket', hint: 'Click to place a rocket — it fires upward on its own' },
  { id: 'rope', key: '7', name: 'Rope', hint: 'Click two parts to tie them with a rope' },
  { id: 'wreck', key: '8', name: 'Wrecking ball', hint: 'Click to drop a heavy wrecking ball' },
  { id: 'hand', key: '9', name: 'Hand', hint: 'Drag parts around — let go with a flick to throw' },
  { id: 'erase', key: '0', name: 'Erase', hint: 'Click a part to remove it (targets stay)' },
];

export const SPAWN_TOOLS = new Set(['wood', 'stone', 'steel', 'ball', 'balloon', 'rocket', 'wreck']);

export function toolById(id) {
  return TOOLS.find((t) => t.id === id) || TOOLS[0];
}

export function toolByKey(key) {
  return TOOLS.find((t) => t.key === key) || null;
}
