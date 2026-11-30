// The world: the bodies and joints in play, the score, the three challenges and
// the rules that turn physics events into game outcomes. The engine (physics.js)
// moves things; this file decides what a move means.
import { GRAVITY, QUAKE_SECONDS, SCORE, STAR, TARGET_PLATFORM, WORLD } from './config.js';
import { BALLOON_LIFT, BALLOON_POP_SPEED, BOMB_BLAST_RADIUS, BOMB_BLAST_SPEED, BOMB_FUSE, BOMB_IMPACT_SPEED, MATERIALS, POND_H, POND_W, ROCKET_THRUST, SPLASH_SPEED, WATER_DENSITY, WATER_DRAG } from './materials.js';
import { makeBody, makeJoint } from './physics.js';
import { spawnConfetti, spawnDust, spawnExhaust, spawnFireball, spawnRing, spawnShards, spawnSmoke, spawnSplash, spawnStarBurst } from './particles.js';
import { createRandom } from './random.js';

export function createWorld(seed) {
  const rng = createRandom(seed);
  const world = {
    rng,
    seed,
    time: 0,
    bodies: [],
    joints: [],
    ponds: [],
    particles: [],
    score: 0,
    partsPlaced: 0,
    bestHeightPx: 0,
    quakeT: 0,
    quakeStart: null,
    quakeDone: false,
    shakeT: 0,
    fps: 60,
    banners: [],
    toasts: [],
    starDone: false,
    starBurstDone: false,
    targetsDown: 0,
    allTargetsDone: false,
    rocketRideDone: false,
    ambient: { clouds: [], speckles: [] },
  };
  // Fixed ambient decoration, seeded so screenshots are repeatable.
  for (let i = 0; i < 6; i += 1) {
    world.ambient.clouds.push({
      x: rng.range(0, WORLD.width), y: rng.range(50, 260),
      s: rng.range(0.6, 1.5), v: rng.range(4, 11),
    });
  }
  for (let i = 0; i < 90; i += 1) {
    world.ambient.speckles.push({ x: rng.range(0, WORLD.width), y: rng.range(WORLD.groundY + 26, WORLD.height), r: rng.range(1, 3) });
  }
  resetTargets(world);
  return world;
}

/** Five striped pins on the right-hand platform, the knock-down challenge. */
export function resetTargets(world) {
  world.bodies = world.bodies.filter((b) => b.tool !== 'target');
  // A pin joint's sky end is null, so guard the anchor before reading its tool.
  world.joints = world.joints.filter((j) => (!j.a || j.a.tool !== 'target') && (!j.b || j.b.tool !== 'target'));
  const mat = MATERIALS.target;
  for (let i = 0; i < 5; i += 1) {
    const pin = makeBody({
      kind: 'rect',
      x: TARGET_PLATFORM.x + 24 + i * 44,
      y: TARGET_PLATFORM.y - 34,
      w: 26, h: 68,
      material: 'target', tool: 'target', seed: world.rng.next(),
      density: mat.density, restitution: mat.restitution, friction: mat.friction,
    });
    world.bodies.push(pin);
  }
  world.targetsDown = 0;
  world.allTargetsDone = false;
}

export function bodyTop(b) {
  if (b.kind === 'circle') return b.y - b.r;
  // The top edge of a rotated rectangle: its half-height projected on the
  // vertical axis, so a long horizontal beam does not read as sky-high.
  const c = Math.abs(Math.cos(b.angle));
  const s = Math.abs(Math.sin(b.angle));
  return b.y - ((b.h / 2) * c + (b.w / 2) * s);
}

/** Add one buildable part at a spot. Returns the body, or null at the cap. */
export function spawnPart(world, tool, x, y, angle, length) {
  if (world.bodies.length >= 120) {
    toast(world, 'Part limit reached — erase something first');
    return null;
  }
  // The seed comes from the world's seeded RNG, never Math.random: the same
  // seed replays the same speckles and the same balloon sway, so a screenshot
  // scene renders byte-identical every run.
  const def = partDefinition(tool, x, y, angle, length, world.rng.next());
  if (!def) return null;
  const body = makeBody(def);
  world.bodies.push(body);
  world.partsPlaced += 1;
  world.score += SCORE.place;
  return body;
}

function partDefinition(tool, x, y, angle, length, seed) {
  const m = MATERIALS;
  const base = { x, y, angle: angle || 0, seed };
  switch (tool) {
    case 'wood':
      return { ...base, kind: 'rect', w: length || 120, h: 16, material: 'wood', tool: 'wood', density: m.wood.density, restitution: m.wood.restitution, friction: m.wood.friction };
    case 'stone':
      return { ...base, kind: 'rect', w: 64, h: 64, material: 'stone', tool: 'stone', density: m.stone.density, restitution: m.stone.restitution, friction: m.stone.friction };
    case 'steel':
      return { ...base, kind: 'rect', w: length || 170, h: 13, material: 'steel', tool: 'steel', density: m.steel.density, restitution: m.steel.restitution, friction: m.steel.friction };
    case 'ball':
      return { ...base, kind: 'circle', r: 19, material: 'rubber', tool: 'ball', density: m.rubber.density, restitution: m.rubber.restitution, friction: m.rubber.friction };
    case 'balloon':
      return { ...base, kind: 'circle', r: 24, material: 'balloon', tool: 'balloon', density: m.balloon.density, restitution: m.balloon.restitution, friction: m.balloon.friction };
    case 'rocket':
      return { ...base, kind: 'rect', w: 30, h: 52, material: 'rocket', tool: 'rocket', fuel: 6, density: m.rocket.density, restitution: m.rocket.restitution, friction: m.rocket.friction };
    case 'wreck':
      return { ...base, kind: 'circle', r: 34, material: 'wreck', tool: 'wreck', density: m.wreck.density, restitution: m.wreck.restitution, friction: m.wreck.friction };
    case 'bomb':
      return { ...base, kind: 'circle', r: 22, material: 'bomb', tool: 'bomb', fuse: BOMB_FUSE, density: m.bomb.density, restitution: m.bomb.restitution, friction: m.bomb.friction };
    default:
      return null;
  }
}

/** Remove a body and every joint tied to it. */
export function removeBody(world, body) {
  world.bodies = world.bodies.filter((b) => b !== body);
  world.joints = world.joints.filter((j) => j.a !== body && j.b !== body);
}

/**
 * Dig a pond where the player clicked: a still pool on the ground, at most
 * two in the world. The centre is clamped so a pond never covers the toolbar
 * on the left or the target platform on the right (pins standing in water
 * would read as broken). Returns the pond, or null at the cap.
 */
export function addPond(world, x) {
  if (world.ponds.length >= 2) {
    toast(world, 'Pond limit reached — erase a pond first');
    return null;
  }
  const cx = Math.max(108 + POND_W / 2, Math.min(TARGET_PLATFORM.x - 10 - POND_W / 2, x));
  const pond = { x: cx - POND_W / 2, y: WORLD.groundY - POND_H, w: POND_W, h: POND_H };
  world.ponds.push(pond);
  world.score += SCORE.place;
  return pond;
}

/** Remove a pond (the erase tool, or clearing the world). */
export function removePond(world, pond) {
  world.ponds = world.ponds.filter((p) => p !== pond);
}

/** The bottom edge of a body, like bodyTop above it. */
export function bodyBottom(b) {
  if (b.kind === 'circle') return b.y + b.r;
  const c = Math.abs(Math.cos(b.angle));
  const s = Math.abs(Math.sin(b.angle));
  return b.y + ((b.h / 2) * c + (b.w / 2) * s);
}

/** Tie two bodies with a rope (or a rod) between the two clicked points. */
export function connectBodies(world, a, ax, ay, b, bx, by, type) {
  if (world.joints.length >= 60) {
    toast(world, 'Joint limit reached');
    return null;
  }
  const joint = makeJoint(a, ax, ay, b, bx, by, type || 'rope');
  world.joints.push(joint);
  return joint;
}

/**
 * Pin a body to one fixed point in the sky: a rigid joint from that world
 * point to the clicked spot on the body, so it hangs and swings from it.
 * Clicking a pinned body again pulls its pins out. Returns true when a pin
 * was added, false when pins were removed (or there was nothing to pin).
 */
export function togglePin(world, body, x, y) {
  const pinned = world.joints.filter((j) => j.type === 'pin' && j.b === body);
  if (pinned.length > 0) {
    world.joints = world.joints.filter((j) => !(j.type === 'pin' && j.b === body));
    return false;
  }
  if (world.joints.length >= 60) {
    toast(world, 'Joint limit reached');
    return false;
  }
  const local = localPoint(body, x, y);
  // A joint whose first end is the sky itself: makeJoint reads a null body
  // as a fixed world point, and the solver treats it as infinite mass.
  const joint = makeJoint(null, x, y, body, local.x, local.y, 'pin');
  world.joints.push(joint);
  return true;
}

function localPoint(body, x, y) {
  const c = Math.cos(-body.angle);
  const s = Math.sin(-body.angle);
  const dx = x - body.x;
  const dy = y - body.y;
  return { x: dx * c - dy * s, y: dx * s + dy * c };
}

export function toast(world, text) {
  world.toasts.push({ text, t: 2.4 });
}

export function banner(world, text, sub, dur) {
  world.banners.push({ text, sub: sub || '', t: dur || 2.6, max: dur || 2.6 });
}

/** Start the quake: 4 seconds of shaking, then the survival verdict. */
export function startQuake(world) {
  if (world.quakeT > 0) return false;
  const tall = world.bodies.filter((b) => b.tool !== 'target' && bodyTop(b) < 430);
  world.quakeStart = {
    tallCount: tall.length,
    tallIds: new Set(tall.map((b) => b.id)),
    highestTop: tall.length ? Math.min(...tall.map((b) => bodyTop(b))) : WORLD.groundY,
  };
  world.quakeT = QUAKE_SECONDS;
  banner(world, 'EARTHQUAKE!', 'Hold your tower together…', 1.6);
  return true;
}

function checkStar(world) {
  if (world.starDone) return;
  for (const b of world.bodies) {
    if (b.tool === 'target' || b.fixed) continue;
    const reach = b.kind === 'circle' ? b.r : Math.max(b.w, b.h) / 2;
    const d = Math.hypot(b.x - STAR.x, b.y - STAR.y);
    if (d < STAR.r + reach * 0.85) {
      world.starDone = true;
      world.score += SCORE.star;
      spawnStarBurst(world.particles, STAR.x, STAR.y, world.rng);
      spawnConfetti(world.particles, STAR.x, STAR.y + 40, 90, world.rng);
      banner(world, 'STAR REACHED!', `+${SCORE.star} — your tower touched the sky`, 3.2);
      return;
    }
  }
}

function checkTargets(world) {
  let down = 0;
  for (const b of world.bodies) {
    if (b.tool !== 'target') continue;
    const moved = Math.hypot(b.x - b.startX, b.y - b.startY);
    const fallen = Math.abs(b.angle) > 0.85 || moved > 130 || b.y > WORLD.groundY - 30;
    if (fallen) down += 1;
  }
  if (down > world.targetsDown) {
    const fresh = down - world.targetsDown;
    world.score += SCORE.target * fresh;
    world.targetsDown = down;
    if (down === 5 && !world.allTargetsDone) {
      world.allTargetsDone = true;
      world.score += SCORE.allTargets;
      spawnConfetti(world.particles, TARGET_PLATFORM.x + 110, TARGET_PLATFORM.y - 60, 70, world.rng);
      banner(world, 'ALL TARGETS DOWN!', `+${SCORE.allTargets} bonus`, 3);
    }
  }
}

function finishQuake(world) {
  const start = world.quakeStart;
  world.quakeStart = null;
  if (!start || start.tallCount < 4) {
    toast(world, 'Quake survived — build a tower over 4 parts tall, then quake it!');
    return;
  }
  let survivors = 0;
  for (const b of world.bodies) {
    if (start.tallIds.has(b.id) && bodyTop(b) < 620) survivors += 1;
  }
  if (survivors / start.tallCount >= 0.6) {
    world.quakeDone = true;
    world.score += SCORE.quake;
    spawnConfetti(world.particles, 640, 300, 80, world.rng);
    banner(world, 'QUAKE-PROOF!', `${survivors}/${start.tallCount} parts still standing  +${SCORE.quake}`, 3.2);
  } else {
    banner(world, 'IT FELL APART', `${survivors}/${start.tallCount} survived — rebuild stronger`, 3);
  }
}

/**
 * Blow a bomb up: a radial shove that throws everything nearby (with a
 * lift bias and a spin, so stacks topple instead of sliding), a fireball,
 * smoke, shards and a shockwave ring, a shake of the whole frame, and a
 * chain reaction — any other bomb caught in the blast burns its fuse down
 * to a blink. The bomb itself is gone; its joints go with it.
 */
export function detonate(world, bomb, audio) {
  if (!world.bodies.includes(bomb)) return;
  const x = bomb.x;
  const y = bomb.y;
  removeBody(world, bomb);
  for (const b of world.bodies) {
    if (b.fixed) continue;
    const dx = b.x - x;
    const dy = b.y - y;
    const d = Math.hypot(dx, dy);
    if (d >= BOMB_BLAST_RADIUS || d === 0) continue;
    const s = 1 - d / BOMB_BLAST_RADIUS;
    b.vx += (dx / d) * BOMB_BLAST_SPEED * s;
    b.vy += (dy / d) * BOMB_BLAST_SPEED * s - 170 * s;
    b.av += (world.rng.next() - 0.5) * 7 * s;
    if (b.tool === 'bomb' && b.fuse > 0.08) b.fuse = 0.08;
  }
  spawnFireball(world.particles, x, y, 18, world.rng);
  spawnSmoke(world.particles, x, y, 8, world.rng);
  spawnShards(world.particles, x, y, 8, '#3c4148', world.rng);
  spawnDust(world.particles, x, y, 6, world.rng);
  spawnRing(world.particles, x, y, '#ffb347');
  world.shakeT = 0.45;
  if (audio) audio.boom();
}

// Game logic runs in two halves around the physics step: beginStep applies the
// forces (quake shaking, balloon lift, rocket thrust) and returns the extra
// acceleration the engine must add; endStep turns the engine's impact list into
// dust, pops and sounds, then checks the challenges and ticks the timers.
export function beginStep(world, dt, audio) {
  world.time += dt;
  if (world.shakeT > 0) world.shakeT = Math.max(0, world.shakeT - dt);
  // Bomb fuses burn down; a spent fuse blows the bomb where it sits.
  for (const b of [...world.bodies]) {
    if (b.tool === 'bomb' && b.fuse > 0) {
      b.fuse -= dt;
      if (b.fuse <= 0) detonate(world, b, audio);
    }
  }
  // Quake shaking: random sideways shoves while it runs.
  let extra = null;
  if (world.quakeT > 0) {
    world.quakeT -= dt;
    extra = { x: world.rng.range(-520, 520), y: world.rng.range(-60, 60) };
    if (world.quakeT <= 0) finishQuake(world);
  }
  // Balloons lift, rockets thrust, and fast parts leave a visible trail.
  for (const b of world.bodies) {
    if (b.tool === 'balloon' && !b.popped && b.y > 70) {
      b.vy -= BALLOON_LIFT * dt;
      b.vx += Math.sin(world.time * 1.7 + b.seed * 9) * 26 * dt;
    }
    if (b.tool === 'rocket' && b.fuel > 0) {
      const nx = -Math.sin(b.angle);
      const ny = -Math.cos(b.angle);
      b.vx += nx * ROCKET_THRUST * dt;
      b.vy += ny * ROCKET_THRUST * dt;
      b.fuel -= dt;
      spawnExhaust(world.particles, b.x - nx * 30, b.y - ny * 30, 0, 0, world.rng);
      if (b.y < 420 && !world.rocketRideDone) {
        world.rocketRideDone = true;
        world.score += SCORE.rocketRide;
        banner(world, 'ROCKET RIDE!', `A rocket flew past the clouds  +${SCORE.rocketRide}`, 2.6);
      }
    }
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > 420 && (b.tool === 'ball' || b.tool === 'wreck' || b.tool === 'rocket')) {
      b.trailClock += dt;
      if (b.trailClock > 0.03) {
        b.trailClock = 0;
        b.trail.push({ x: b.x, y: b.y, life: 0.35 });
        if (b.trail.length > 26) b.trail.shift();
      }
    }
    for (let i = b.trail.length - 1; i >= 0; i -= 1) {
      b.trail[i].life -= dt;
      if (b.trail[i].life <= 0) b.trail.splice(i, 1);
    }
  }
  return extra;
}

export function endStep(world, dt, events, audio) {
  // Water: anything in a pond floats or sinks by its density against the
  // water's, drags through it, and splashes when it plunges in. This runs
  // after the physics step on purpose: gravity has already been added, so
  // the drag damps the real velocity and a floating body settles at rest
  // instead of drifting down. The net fall is g * (1 - water/body *
  // submerged). Targets are pinned to their platform by the challenge,
  // so the water leaves them alone.
  for (const b of world.bodies) {
    if (b.fixed || b.tool === 'target') { b.wet = 0; continue; }
    let frac = 0;
    let surface = 0;
    for (const pond of world.ponds) {
      if (b.x < pond.x - 10 || b.x > pond.x + pond.w + 10) continue;
      const top = bodyTop(b);
      const bottom = bodyBottom(b);
      if (bottom <= pond.y) continue;
      // Fraction of the body below the surface: 0 at first touch, 1 fully under.
      const f = Math.max(0, Math.min(1, (bottom - pond.y) / (bottom - top)));
      if (f > frac) { frac = f; surface = pond.y; }
    }
    if (frac === 0) { b.wet = 0; continue; }
    const lift = Math.min(WATER_DENSITY / b.density, 4) * frac;
    b.vy -= GRAVITY * lift * dt;
    const drag = 1 - WATER_DRAG * frac * dt;
    b.vx *= drag;
    b.vy *= drag;
    b.av *= 1 - 2.5 * frac * dt;
    if (b.wet < 0.25 && frac >= 0.25 && b.vy > SPLASH_SPEED) {
      spawnSplash(world.particles, b.x, surface, 12, world.rng);
      if (audio) audio.splash();
    }
    b.wet = frac;
  }
  // Hard impacts: dust, shards, sound, and balloons that hit too hard pop.
  for (const e of events) {
    const bomb = (e.a && e.a.tool === 'bomb') ? e.a : (e.b && e.b.tool === 'bomb') ? e.b : null;
    if (bomb && e.speed > BOMB_IMPACT_SPEED) {
      detonate(world, bomb, audio);
      continue;
    }
    const hard = e.speed > 260;
    if (e.a && e.a.tool === 'balloon' && e.speed > BALLOON_POP_SPEED) {
      const popped = e.a;
      popped.popped = true;
      spawnShards(world.particles, popped.x, popped.y, 14, '#e84a7a', world.rng);
      spawnRing(world.particles, popped.x, popped.y, '#f77ba1');
      removeBody(world, popped);
      if (audio) audio.pop();
      continue;
    }
    if (hard) {
      spawnDust(world.particles, e.x, e.y, e.speed > 480 ? 10 : 5, world.rng);
      if (e.speed > 520) spawnRing(world.particles, e.x, e.y, 'rgba(255,255,255,0.8)');
      if (audio) audio.thud(Math.min(1, e.speed / 700));
    }
    if (e.a && e.b && e.speed > 420 && (e.a.tool === 'wood' || e.b.tool === 'wood')) {
      spawnShards(world.particles, e.x, e.y, 6, '#b07a3e', world.rng);
      if (audio) audio.crack();
    }
  }
  // Track the tallest thing the player has built, for the height meter.
  let top = WORLD.groundY;
  for (const b of world.bodies) {
    if (b.tool === 'target') continue;
    top = Math.min(top, bodyTop(b));
  }
  world.bestHeightPx = Math.max(world.bestHeightPx, WORLD.groundY - top);
  checkStar(world);
  checkTargets(world);
  // Banner and toast timers.
  for (let i = world.banners.length - 1; i >= 0; i -= 1) {
    world.banners[i].t -= dt;
    if (world.banners[i].t <= 0) world.banners.splice(i, 1);
  }
  for (let i = world.toasts.length - 1; i >= 0; i -= 1) {
    world.toasts[i].t -= dt;
    if (world.toasts[i].t <= 0) world.toasts.splice(i, 1);
  }
  // Clouds drift; a cloud that leaves the right edge comes back on the left.
  for (const c of world.ambient.clouds) {
    c.x += c.v * dt;
    if (c.x > WORLD.width + 140) c.x = -140;
  }
}
