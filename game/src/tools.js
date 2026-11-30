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
  { id: 'rod', key: '8', name: 'Rigid rod', hint: 'Click two parts to bolt them with a rigid rod — trusses and vehicles hold their shape' },
  { id: 'wreck', key: '9', name: 'Wrecking ball', hint: 'Click to drop a heavy wrecking ball' },
  { id: 'bomb', key: 'B', name: 'Bomb', hint: 'Click to place a bomb — it blows after a short fuse, or on a hard hit' },
  { id: 'pond', key: 'W', name: 'Pond', hint: 'Click to dig a pond — wood floats on it, stone sinks; splash things in' },
  { id: 'pin', key: 'P', name: 'Pin', hint: 'Click a part to pin it to the sky — click again to unpin; hang bridges, cranes and swings' },
  { id: 'hand', key: '0', name: 'Hand', hint: 'Drag parts around — let go with a flick to throw' },
  { id: 'erase', key: 'E', name: 'Erase', hint: 'Click a part to remove it (targets stay)' },
];

export const SPAWN_TOOLS = new Set(['wood', 'stone', 'steel', 'ball', 'balloon', 'rocket', 'wreck', 'bomb']);

export function toolById(id) {
  return TOOLS.find((t) => t.id === id) || TOOLS[0];
}

export function toolByKey(key) {
  // Letter keys match either case: the toolbar shows 'P' and 'E', and a
  // player pressing them without Shift still gets the tool.
  const lower = String(key).toLowerCase();
  return TOOLS.find((t) => t.key.toLowerCase() === lower) || null;
}
