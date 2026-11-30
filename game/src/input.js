// Input: pointer and keyboard handling, in world coordinates. The toolbar lives
// on the left of the canvas; everything else on the canvas is the playfield.
// Drag-to-place tools (plank, beam) lay a part along the drag; click tools drop
// one where clicked; the hand grabs a body with a spring and flicks it on release;
// the rope tool ties the two bodies you click, in order.
import { WORLD } from './config.js';
import { addPond, connectBodies, removeBody, removePond, spawnPart, startQuake, togglePin } from './world.js';
import { SPAWN_TOOLS, toolById, toolByKey } from './tools.js';

const TOOLBAR_RIGHT = 108;
const HUD_BOTTOM = 56;

export function createInput(canvas, world, hooks) {
  const input = {
    tool: 'wood',
    mouse: { x: 640, y: 400, down: false },
    ghostAngle: 0,
    dragStart: null,
    grab: null,
    ropeFirst: null,
    ropeFirstPoint: null,
    linkType: 'rope',
    hover: null,
  };

  function toWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * WORLD.width,
      y: ((clientY - rect.top) / rect.height) * WORLD.height,
    };
  }

  function inToolbar(p) {
    return p.x < TOOLBAR_RIGHT && p.y > HUD_BOTTOM;
  }

  function inHudButton(p) {
    // The renderer draws Quake / Clear / Sound buttons in the top bar; the
    // hit boxes are mirrored here so a click on one does not place a part.
    if (p.y > HUD_BOTTOM) return null;
    if (p.x > 1000 && p.x < 1096) return 'quake';
    if (p.x > 1104 && p.x < 1180) return 'clear';
    if (p.x > 1188 && p.x < 1264) return 'sound';
    return null;
  }

  function toolbarToolAt(p) {
    // Buttons are 76 wide, 44 tall, stacked from y = 88 with a 6 gap.
    if (p.x < 16 || p.x > 92) return null;
    const index = Math.floor((p.y - 88) / 50);
    if (index < 0 || index >= 14) return null;
    const top = 88 + index * 50;
    if (p.y < top || p.y > top + 44) return null;
    return ['wood', 'stone', 'steel', 'ball', 'balloon', 'rocket', 'rope', 'rod', 'wreck', 'bomb', 'pond', 'pin', 'hand', 'erase'][index];
  }

  function pondAt(p) {
    for (const pond of world.ponds) {
      if (p.x >= pond.x - 6 && p.x <= pond.x + pond.w + 6 && p.y >= pond.y - 6 && p.y <= pond.y + pond.h + 6) return pond;
    }
    return null;
  }

  function bodyAt(p, radius) {
    let best = null;
    let bestD = radius;
    for (const b of world.bodies) {
      const reach = b.kind === 'circle' ? b.r + 6 : Math.max(b.w, b.h) / 2;
      const d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d < Math.max(bestD, reach * 0.8) && d < bestD + reach) {
        // Prefer the closest centre, but a big body still counts when near it.
        if (!best || d - reach < bestD - (best.kind === 'circle' ? best.r : Math.max(best.w, best.h) / 2)) {
          best = b;
          bestD = d;
        }
      }
    }
    return best;
  }

  function localPoint(body, p) {
    const c = Math.cos(-body.angle);
    const s = Math.sin(-body.angle);
    const dx = p.x - body.x;
    const dy = p.y - body.y;
    return { x: dx * c - dy * s, y: dx * s + dy * c };
  }

  function placeAt(p, drag) {
    const tool = input.tool;
    if (tool === 'wood' || tool === 'steel') {
      let angle = input.ghostAngle;
      let length = tool === 'wood' ? 120 : 170;
      if (drag) {
        const dx = p.x - drag.x;
        const dy = p.y - drag.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 24) {
          angle = Math.atan2(dy, dx);
          length = Math.max(48, Math.min(230, dist));
        }
      }
      const placed = spawnPart(world, tool, p.x, p.y, angle, length);
      if (placed && hooks.onPlace) hooks.onPlace();
      return placed;
    }
    const placed = spawnPart(world, tool, p.x, p.y, input.ghostAngle, 0);
    if (placed && hooks.onPlace) hooks.onPlace();
    return placed;
  }

  canvas.addEventListener('pointerdown', (e) => {
    const p = toWorld(e.clientX, e.clientY);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = true;
    canvas.setPointerCapture(e.pointerId);
    // Before play starts (the title screen), clicks belong to the title, not
    // to the toolbar: ignore them so starting the game never places a part.
    if (hooks.isPlaying && !hooks.isPlaying()) return;
    const hud = inHudButton(p);
    if (hud === 'quake') { startQuake(world); return; }
    if (hud === 'clear') { hooks.onClear(); return; }
    if (hud === 'sound') { hooks.onToggleSound(); return; }
    if (inToolbar(p)) {
      const picked = toolbarToolAt(p);
      if (picked) {
        input.tool = picked;
        input.ropeFirst = null;
        if (hooks.onSelect) hooks.onSelect(picked);
      }
      return;
    }
    if (input.tool === 'hand') {
      const b = bodyAt(p, 60);
      if (b && !b.fixed) {
        const local = localPoint(b, p);
        input.grab = { body: b, lx: local.x, ly: local.y, x: p.x, y: p.y };
      }
      return;
    }
    if (input.tool === 'erase') {
      const b = bodyAt(p, 60);
      if (b && b.tool !== 'target') removeBody(world, b);
      else {
        const pond = pondAt(p);
        if (pond) removePond(world, pond);
      }
      return;
    }
    if (input.tool === 'pin') {
      const b = bodyAt(p, 60);
      if (b && !b.fixed) togglePin(world, b, p.x, p.y);
      return;
    }
    if (input.tool === 'rope' || input.tool === 'rod') {
      const b = bodyAt(p, 60);
      if (!b) { input.ropeFirst = null; return; }
      if (!input.ropeFirst) {
        input.ropeFirst = b;
        input.ropeFirstPoint = localPoint(b, p);
        input.linkType = input.tool;
        return;
      }
      const local = localPoint(b, p);
      connectBodies(world, input.ropeFirst, input.ropeFirstPoint.x, input.ropeFirstPoint.y, b, local.x, local.y, input.linkType);
      input.ropeFirst = null;
      return;
    }
    if (input.tool === 'pond') {
      if (addPond(world, p.x) && hooks.onPlace) hooks.onPlace();
      return;
    }
    if (SPAWN_TOOLS.has(input.tool)) {
      input.dragStart = { x: p.x, y: p.y };
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = toWorld(e.clientX, e.clientY);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    if (input.grab) {
      input.grab.x = p.x;
      input.grab.y = p.y;
    }
    if (!input.mouse.down) {
      input.hover = inToolbar(p) ? null : bodyAt(p, 40);
    }
  });

  canvas.addEventListener('pointerup', (e) => {
    const p = toWorld(e.clientX, e.clientY);
    input.mouse.down = false;
    if (input.grab) {
      input.grab = null;
      return;
    }
    if (input.dragStart && SPAWN_TOOLS.has(input.tool)) {
      placeAt(p, input.dragStart);
      input.dragStart = null;
    }
  });

  canvas.addEventListener('pointercancel', () => {
    input.mouse.down = false;
    input.grab = null;
    input.dragStart = null;
  });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    input.ghostAngle += (e.deltaY > 0 ? 1 : -1) * (Math.PI / 12);
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const picked = toolByKey(e.key);
    if (picked) {
      input.tool = picked.id;
      input.ropeFirst = null;
      if (hooks.onSelect) hooks.onSelect(picked.id);
      return;
    }
    const key = e.key.toLowerCase();
    if (key === 'r') input.ghostAngle += Math.PI / 12;
    else if (key === 'q') startQuake(world);
    else if (key === 'c') hooks.onClear();
    else if (key === 'm') hooks.onToggleSound();
    else if (key === ' ') { e.preventDefault(); hooks.onConfirm(); }
  });

  input.selectTool = (id) => {
    input.tool = toolById(id).id;
    input.ropeFirst = null;
  };

  return input;
}
