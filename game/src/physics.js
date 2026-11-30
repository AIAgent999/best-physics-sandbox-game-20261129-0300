// Skywright physics: a small hand-written 2D rigid-body engine. Rectangles and
// circles only, semi-implicit Euler integration, SAT collision for rect-rect,
// closest-point collision for circle-rect, impulse resolution with friction and
// restitution, positional correction, and point-to-point joints (rigid rods and
// slack ropes). No library: every line here is the game's own.
//
// Bodies carry their centre, velocity, angle and angular velocity in world pixels
// and radians. stepPhysics advances the world one fixed step and returns the hard
// impacts of that step so the world can play sounds and spawn particles.
import { GRAVITY, WORLD } from './config.js';

let nextBodyId = 1;
let nextJointId = 1;

/** Build a body from a definition: kind, centre, size, material and tool tag. */
export function makeBody(def) {
  const b = {
    id: nextBodyId,
    kind: def.kind,
    x: def.x,
    y: def.y,
    angle: def.angle || 0,
    vx: def.vx || 0,
    vy: def.vy || 0,
    av: 0,
    w: def.w || 0,
    h: def.h || 0,
    r: def.r || 0,
    tool: def.tool || 'part',
    material: def.material,
    restitution: def.restitution ?? 0.2,
    friction: def.friction ?? 0.5,
    density: def.density ?? 0.001,
    fixed: !!def.fixed,
    seed: def.seed || 0,
    fuel: def.fuel || 0,
    fuse: def.fuse || 0,
    // How much of the body was under water last step (0..1): the world
    // watches it cross a threshold to know when a splash happened.
    wet: 0,
    flying: false,
    trail: [],
    trailClock: 0,
    startX: def.x,
    startY: def.y,
    startAngle: def.angle || 0,
  };
  nextBodyId += 1;
  const area = b.kind === 'circle' ? Math.PI * b.r * b.r : b.w * b.h;
  b.mass = b.fixed ? 0 : Math.max(0.2, area * b.density);
  b.invMass = b.fixed ? 0 : 1 / b.mass;
  b.inertia = b.fixed
    ? 0
    : b.kind === 'circle'
      ? 0.5 * b.mass * b.r * b.r
      : (b.mass * (b.w * b.w + b.h * b.h)) / 12;
  b.invInertia = b.fixed ? 0 : 1 / b.inertia;
  return b;
}

/** A joint ties two anchor points together: a rod holds its length, a rope only pulls. */
export function makeJoint(a, ax, ay, b, bx, by, type) {
  const pa = anchorWorld(a, ax, ay);
  const pb = anchorWorld(b, bx, by);
  const dx = pb.x - pa.x;
  const dy = pb.y - pa.y;
  return {
    id: nextJointId,
    a, ax, ay, b, bx, by, type,
    rest: Math.hypot(dx, dy),
  };
}

export function anchorWorld(body, lx, ly) {
  if (!body) return { x: lx, y: ly };
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return { x: body.x + lx * c - ly * s, y: body.y + lx * s + ly * c };
}

/** The four corners of a rectangle body, in world space. */
export function rectCorners(b) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  const hw = b.w / 2;
  const hh = b.h / 2;
  const local = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
  return local.map(([lx, ly]) => ({
    x: b.x + lx * c - ly * s,
    y: b.y + lx * s + ly * c,
  }));
}

function cross(ax, ay, bx, by) {
  return ax * by - ay * bx;
}

function applyImpulse(b, ix, iy, px, py) {
  if (!b || b.fixed) return;
  b.vx += ix * b.invMass;
  b.vy += iy * b.invMass;
  b.av += cross(px - b.x, py - b.y, ix, iy) * b.invInertia;
}

function pointVelocity(b, px, py) {
  if (!b || b.fixed) return { x: 0, y: 0 };
  const rx = px - b.x;
  const ry = py - b.y;
  return { x: b.vx - b.av * ry, y: b.vy + b.av * rx };
}

/** Resolve one contact: push the shapes apart, bounce, then rub. */
function resolveContact(a, b, nx, ny, pen, px, py, events) {
  const invSum = a.invMass + b.invMass;
  if (invSum === 0) return;
  // Positional correction, with a little slop so resting stacks stay calm.
  const percent = 0.8;
  const slop = 0.5;
  const corr = (Math.max(pen - slop, 0) / invSum) * percent;
  if (!a.fixed) { a.x -= nx * corr * a.invMass; a.y -= ny * corr * a.invMass; }
  if (!b.fixed) { b.x += nx * corr * b.invMass; b.y += ny * corr * b.invMass; }

  const va = pointVelocity(a, px, py);
  const vb = pointVelocity(b, px, py);
  const rvx = vb.x - va.x;
  const rvy = vb.y - va.y;
  const vn = rvx * nx + rvy * ny;
  const impact = -vn;
  if (impact > 90 && events) {
    events.push({ a, b, x: px, y: py, speed: impact, nx, ny });
  }
  if (vn >= 0) return;
  const ra = { x: px - a.x, y: py - a.y };
  const rb = { x: px - b.x, y: py - b.y };
  const rnA = cross(ra.x, ra.y, nx, ny);
  const rnB = cross(rb.x, rb.y, nx, ny);
  const denom = invSum + rnA * rnA * a.invInertia + rnB * rnB * b.invInertia;
  const e = Math.max(a.restitution, b.restitution);
  const j = (-(1 + e) * vn) / denom;
  const ix = j * nx;
  const iy = j * ny;
  applyImpulse(a, -ix, -iy, px, py);
  applyImpulse(b, ix, iy, px, py);

  // Friction, clamped to the normal impulse so a slide never reverses.
  const tx = -ny;
  const ty = nx;
  const va2 = pointVelocity(a, px, py);
  const vb2 = pointVelocity(b, px, py);
  const vt = (vb2.x - va2.x) * tx + (vb2.y - va2.y) * ty;
  const mu = Math.sqrt(a.friction * b.friction);
  const jt = Math.max(-mu * j, Math.min(mu * j, -vt / denom));
  applyImpulse(a, -jt * tx, -jt * ty, px, py);
  applyImpulse(b, jt * tx, jt * ty, px, py);
}

function pointInRect(px, py, rect) {
  const c = Math.cos(-rect.angle);
  const s = Math.sin(-rect.angle);
  const dx = px - rect.x;
  const dy = py - rect.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  return Math.abs(lx) <= rect.w / 2 && Math.abs(ly) <= rect.h / 2;
}

function collideCircleCircle(a, b, events) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = a.r + b.r;
  if (dist >= min || dist === 0) return;
  const nx = dx / dist;
  const ny = dy / dist;
  resolveContact(a, b, nx, ny, min - dist, (a.x + b.x) / 2, (a.y + b.y) / 2, events);
}

function collideCircleRect(circle, rect, events) {
  const c = Math.cos(-rect.angle);
  const s = Math.sin(-rect.angle);
  const dx = circle.x - rect.x;
  const dy = circle.y - rect.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const hw = rect.w / 2;
  const hh = rect.h / 2;
  const cx = Math.max(-hw, Math.min(hw, lx));
  const cy = Math.max(-hh, Math.min(hh, ly));
  const inside = cx === lx && cy === ly;
  let nx;
  let ny;
  let pen;
  let px;
  let py;
  if (inside) {
    // Centre inside the rectangle: push out along the shallowest axis.
    const ox = hw - Math.abs(lx);
    const oy = hh - Math.abs(ly);
    const cw = Math.cos(rect.angle);
    const sw = Math.sin(rect.angle);
    if (ox < oy) {
      const sign = lx >= 0 ? 1 : -1;
      nx = cw * sign; ny = sw * sign; pen = ox + circle.r;
    } else {
      const sign = ly >= 0 ? 1 : -1;
      nx = -sw * sign; ny = cw * sign; pen = oy + circle.r;
    }
    px = circle.x; py = circle.y;
  } else {
    const wx = rect.x + cx * Math.cos(rect.angle) - cy * Math.sin(rect.angle);
    const wy = rect.y + cx * Math.sin(rect.angle) + cy * Math.cos(rect.angle);
    const ddx = circle.x - wx;
    const ddy = circle.y - wy;
    const dist = Math.hypot(ddx, ddy);
    if (dist >= circle.r || dist === 0) return;
    nx = ddx / dist; ny = ddy / dist; pen = circle.r - dist;
    px = wx; py = wy;
  }
  // resolveContact expects the normal from a to b: here a is the circle.
  resolveContact(circle, rect, nx, ny, pen, px, py, events);
}

function collideRectRect(a, b, events) {
  const axes = [];
  for (const r of [a, b]) {
    const c = Math.cos(r.angle);
    const s = Math.sin(r.angle);
    axes.push({ x: c, y: s });
    axes.push({ x: -s, y: c });
  }
  const ca = rectCorners(a);
  const cb = rectCorners(b);
  let minOverlap = Infinity;
  let minAxis = null;
  for (const axis of axes) {
    let minA = Infinity; let maxA = -Infinity;
    let minB = Infinity; let maxB = -Infinity;
    for (const p of ca) { const v = p.x * axis.x + p.y * axis.y; minA = Math.min(minA, v); maxA = Math.max(maxA, v); }
    for (const p of cb) { const v = p.x * axis.x + p.y * axis.y; minB = Math.min(minB, v); maxB = Math.max(maxB, v); }
    const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
    if (overlap <= 0) return;
    if (overlap < minOverlap) { minOverlap = overlap; minAxis = axis; }
  }
  // Normal points from a toward b.
  let nx = minAxis.x;
  let ny = minAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) { nx = -nx; ny = -ny; }
  // Contact: the average of every corner of one shape inside the other.
  const inside = [];
  for (const p of ca) if (pointInRect(p.x, p.y, b)) inside.push(p);
  for (const p of cb) if (pointInRect(p.x, p.y, a)) inside.push(p);
  let px;
  let py;
  if (inside.length > 0) {
    px = inside.reduce((sum, p) => sum + p.x, 0) / inside.length;
    py = inside.reduce((sum, p) => sum + p.y, 0) / inside.length;
  } else {
    px = (a.x + b.x) / 2;
    py = (a.y + b.y) / 2;
  }
  resolveContact(a, b, nx, ny, minOverlap, px, py, events);
}

function collidePair(a, b, events) {
  if (a.fixed && b.fixed) return;
  // Cheap broadphase: skip pairs whose bounding circles cannot touch.
  const ra = a.kind === 'circle' ? a.r : Math.hypot(a.w, a.h) / 2;
  const rb = b.kind === 'circle' ? b.r : Math.hypot(b.w, b.h) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const reach = ra + rb;
  if (dx * dx + dy * dy > reach * reach) return;
  if (a.kind === 'circle' && b.kind === 'circle') collideCircleCircle(a, b, events);
  else if (a.kind === 'circle') collideCircleRect(a, b, events);
  else if (b.kind === 'circle') collideCircleRect(b, a, events);
  else collideRectRect(a, b, events);
}

/** Keep a body inside the ground and the side walls, reporting hard landings. */
function collideBounds(b, events) {
  if (b.fixed) return;
  const gy = WORLD.groundY;
  if (b.kind === 'circle') {
    if (b.y + b.r > gy) {
      const impact = b.vy;
      b.y = gy - b.r;
      if (b.vy > 60) {
        b.vy = -b.vy * b.restitution;
        if (events && impact > 140) events.push({ a: b, b: null, x: b.x, y: gy, speed: impact, nx: 0, ny: -1 });
      } else b.vy = 0;
      b.vx *= 1 - b.friction * 0.25;
      b.av *= 0.9;
    }
    if (b.y - b.r < 26) { b.y = 26 + b.r; if (b.vy < 0) b.vy = -b.vy * 0.3; }
    if (b.x - b.r < WORLD.leftWall) { b.x = WORLD.leftWall + b.r; if (b.vx < 0) b.vx = -b.vx * b.restitution; }
    if (b.x + b.r > WORLD.rightWall) { b.x = WORLD.rightWall - b.r; if (b.vx > 0) b.vx = -b.vx * b.restitution; }
    return;
  }
  const corners = rectCorners(b);
  let deepest = 0;
  for (const p of corners) deepest = Math.max(deepest, p.y - gy);
  if (deepest > 0) {
    const impact = b.vy;
    b.y -= deepest;
    if (b.vy > 60) {
      b.vy = -b.vy * b.restitution * 0.5;
      if (events && impact > 140) {
        events.push({ a: b, b: null, x: b.x, y: gy, speed: impact, nx: 0, ny: -1 });
      }
    } else b.vy = 0;
    b.vx *= 1 - b.friction * 0.2;
    b.av *= 0.85;
  }
  let left = Infinity;
  let right = -Infinity;
  for (const p of corners) { left = Math.min(left, p.x); right = Math.max(right, p.x); }
  if (left < WORLD.leftWall) b.x += WORLD.leftWall - left;
  if (right > WORLD.rightWall) b.x -= right - WORLD.rightWall;
}

/**
 * One joint solve pass, as a velocity constraint with a Baumgarte bias: the
 * impulse is applied at the anchor points, so it carries the full angular
 * effect (a rocket rodded to a deck by its top corners cannot spin away), and
 * the bias term pulls a stretched joint back to its rest length. Rods hold
 * both ways; ropes only pull, never push. `dt` is the fixed step.
 */
function solveJoint(j, dt) {
  const pa = anchorWorld(j.a, j.ax, j.ay);
  const pb = anchorWorld(j.b, j.bx, j.by);
  let dx = pb.x - pa.x;
  let dy = pb.y - pa.y;
  const dist = Math.hypot(dx, dy);
  if (dist === 0) return;
  if (j.type === 'rope' && dist <= j.rest) return;
  dx /= dist;
  dy /= dist;
  const ra = { x: pa.x - (j.a ? j.a.x : pa.x), y: pa.y - (j.a ? j.a.y : pa.y) };
  const rb = { x: pb.x - (j.b ? j.b.x : pb.x), y: pb.y - (j.b ? j.b.y : pb.y) };
  const va = pointVelocity(j.a, pa.x, pa.y);
  const vb = pointVelocity(j.b, pb.x, pb.y);
  const vn = (vb.x - va.x) * dx + (vb.y - va.y) * dy;
  const invA = j.a ? j.a.invMass : 0;
  const invB = j.b ? j.b.invMass : 0;
  const rotA = j.a ? j.a.invInertia * cross(ra.x, ra.y, dx, dy) ** 2 : 0;
  const rotB = j.b ? j.b.invInertia * cross(rb.x, rb.y, dx, dy) ** 2 : 0;
  const kn = invA + invB + rotA + rotB;
  if (kn === 0) return;
  const bias = 0.2 * (dist - j.rest) / dt;
  const lambda = -(vn + bias) / kn;
  // A rope may only pull the bodies together, never push them apart.
  if (j.type === 'rope' && lambda > 0) return;
  if (j.a) applyImpulse(j.a, -lambda * dx, -lambda * dy, pa.x, pa.y);
  if (j.b) applyImpulse(j.b, lambda * dx, lambda * dy, pb.x, pb.y);
}

/**
 * Advance the world one fixed step. `grab` is the mouse joint (a body held by the
 * pointer) and `extraAccel` lets the world add quake shaking. Returns hard impacts.
 */
export function stepPhysics(world, dt, grab, extraAccel) {
  const events = [];
  const bodies = world.bodies;
  for (const b of bodies) {
    if (b.fixed) continue;
    b.vy += GRAVITY * dt;
    if (extraAccel) { b.vx += extraAccel.x * dt; b.vy += extraAccel.y * dt; }
    if (grab && grab.body === b) {
      // A stiff spring from the grabbed point to the pointer: drag and flick.
      const p = anchorWorld(b, grab.lx, grab.ly);
      const pv = pointVelocity(b, p.x, p.y);
      const ax = (grab.x - p.x) * 90 - pv.x * 14;
      const ay = (grab.y - p.y) * 90 - pv.y * 14;
      const mag = Math.hypot(ax, ay);
      const cap = 9000;
      const k = mag > cap ? cap / mag : 1;
      applyImpulse(b, ax * k * b.mass * dt, ay * k * b.mass * dt, p.x, p.y);
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.angle += b.av * dt;
    // Gentle air drag so stacks settle instead of sliding forever.
    b.vx *= 1 - 0.08 * dt;
    b.av *= 1 - 0.35 * dt;
    if (Math.abs(b.vx) < 1.2 && Math.abs(b.vy) < 1.2 && Math.abs(b.av) < 0.02) {
      b.vx = 0; b.vy = 0; b.av = 0;
    }
  }
  for (let i = 0; i < 10; i += 1) {
    for (const j of world.joints) solveJoint(j, dt);
  }
  // Collisions need several relaxation passes: one sequential pass leaves a
  // tall stack sinking, because each pair's impulse is undone by the next
  // pair down the stack. Impacts are reported on the first pass only.
  const COLLISION_PASSES = 12;
  for (let pass = 0; pass < COLLISION_PASSES; pass += 1) {
    const passEvents = pass === 0 ? events : null;
    for (let i = 0; i < bodies.length; i += 1) {
      for (let k = i + 1; k < bodies.length; k += 1) {
        collidePair(bodies[i], bodies[k], passEvents);
      }
      collideBounds(bodies[i], passEvents);
    }
  }
  return events;
}
