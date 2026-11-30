// Screenshot scenes for ?shot=cover|collapse|flight|win. Each one builds a real
// structure out of the same parts a player places, then runs the real physics
// forward a fixed number of steps from a fixed seed — so the frame is what a
// short game really looks like, and the same seed always gives the same frame.
// The renderer draws the toolbar and HUD over every scene, exactly as in play.
import { STAR, STEP, WORLD } from './config.js';
import { MATERIALS } from './materials.js';
import { makeBody } from './physics.js';
import { addPond, banner, connectBodies, spawnPart } from './world.js';
import { SCREEN_PLAY } from './render.js';
import { spawnConfetti, spawnStarBurst } from './particles.js';

function addBody(world, def) {
  const body = makeBody(def);
  world.bodies.push(body);
  return body;
}

/**
 * A truss tower that reads as engineered, not dumped: a wide stone footing,
 * two stone columns per level, a wood plank tying each level together, and
 * rigid rods cross-bracing every level, capped with a steel beam. The rods
 * keep the levels square, so a three-level tower stands for the frame.
 * (Five levels shear apart under their own height, so the win scene uses
 * the belt tower below instead.)
 */
function trussTower(world, baseX, baseY, levels) {
  const m = MATERIALS;
  addBody(world, {
    kind: 'rect', x: baseX, y: baseY, w: 260, h: 40, material: 'stone', tool: 'stone',
    density: m.stone.density, restitution: m.stone.restitution, friction: m.stone.friction, seed: 11,
  });
  const topY = baseY - 20;
  let plankY = topY;
  for (let i = 0; i < levels; i += 1) {
    const colY = topY - 50 - i * 100;
    const left = addBody(world, {
      kind: 'rect', x: baseX - 48, y: colY, w: 64, h: 100, material: 'stone', tool: 'stone',
      density: m.stone.density, restitution: m.stone.restitution, friction: m.stone.friction, seed: 30 + i * 2,
    });
    const right = addBody(world, {
      kind: 'rect', x: baseX + 48, y: colY, w: 64, h: 100, material: 'stone', tool: 'stone',
      density: m.stone.density, restitution: m.stone.restitution, friction: m.stone.friction, seed: 31 + i * 2,
    });
    // Cross-brace the level with two rigid rods, corner to corner.
    connectBodies(world, left, 26, 42, right, -26, -42, 'rod');
    connectBodies(world, left, -26, -42, right, 26, 42, 'rod');
    plankY = colY - 58;
    spawnPart(world, 'wood', baseX, plankY, 0, 200);
  }
  const cap = spawnPart(world, 'steel', baseX, plankY - 15, 0, 170);
  return cap;
}

/**
 * A tall tower that provably stands: single stone columns stacked face to
 * face, a wood belt at each joint, a steel beam cap. Five columns reach the
 * star, and the belts give the stack its mixed-material, built look.
 */
function beltTower(world, baseX, baseY, columns) {
  const m = MATERIALS;
  addBody(world, {
    kind: 'rect', x: baseX, y: baseY, w: 260, h: 40, material: 'stone', tool: 'stone',
    density: m.stone.density, restitution: m.stone.restitution, friction: m.stone.friction, seed: 11,
  });
  let topY = baseY - 20;
  for (let i = 0; i < columns; i += 1) {
    const colY = topY - 50;
    addBody(world, {
      kind: 'rect', x: baseX, y: colY, w: 64, h: 100, material: 'stone', tool: 'stone',
      density: m.stone.density, restitution: m.stone.restitution, friction: m.stone.friction, seed: 30 + i,
    });
    topY = colY - 50;
    if (i < columns - 1) {
      spawnPart(world, 'wood', baseX, topY - 8, 0, 120);
      topY -= 16;
    }
  }
  const cap = spawnPart(world, 'steel', baseX, topY - 7, 0, 170);
  return cap;
}

/**
 * A rocket flyer that holds together and actually climbs: a light wood deck
 * (a steel deck is too heavy for two rockets to lift), two rockets bolted
 * on with rods, a balloon roped above it, all rising as one vehicle. Pass
 * `withBalloon` false when the scene wants the balloon free instead: a
 * balloon roped to a tumbling deck can slam into a rocket and pop.
 */
function flyer(world, x, y, angle, withBalloon) {
  const deck = spawnPart(world, 'wood', x, y, angle, 170);
  const r1 = spawnPart(world, 'rocket', x - 60, y - 44, angle + 0.1, 0);
  const r2 = spawnPart(world, 'rocket', x + 60, y - 44, angle - 0.1, 0);
  // Two rods per rocket — one rod is a hinge and the rocket would swing.
  connectBodies(world, r1, -10, -26, deck, -70, 8, 'rod');
  connectBodies(world, r1, 10, -26, deck, -50, 8, 'rod');
  connectBodies(world, r2, -10, -26, deck, 50, 8, 'rod');
  connectBodies(world, r2, 10, -26, deck, 70, 8, 'rod');
  if (withBalloon !== false) {
    const balloon = spawnPart(world, 'balloon', x, y - 100, 0, 0);
    connectBodies(world, balloon, 0, 26, deck, 0, -8, 'rope');
  }
  return deck;
}

/**
 * Stage the named scene in `world` and return the screen to draw (plus the
 * toolbar tool the scene is about, so the toolbar highlights it). `advance`
 * is the live step function (physics + world logic) injected by main.js so
 * this file never imports the loop.
 */
export function stageShot(name, world, advance) {
  world.bodies = world.bodies.filter((b) => b.tool === 'target');
  world.joints = [];
  world.ponds = [];
  world.particles = [];
  world.banners = [];
  world.score = 0;
  world.partsPlaced = 0;
  world.starDone = false;
  world.targetsDown = 0;
  world.allTargetsDone = false;
  world.quakeDone = false;
  world.rocketRideDone = false;

  if (name === 'collapse') {
    // A cross-braced truss tower with a wrecking ball already swinging into
    // it, a bomb on the footing about to blow, and one target pin knocked
    // flying: demolition mid-swing, fireball and debris in the air, the
    // tower leaning on its rods. The bomb's fuse is set to blow a little
    // past halfway through the staged steps, so the frame catches the blast
    // ring and the fireball's embers while the tower is still falling.
    trussTower(world, 420, WORLD.groundY - 20, 3);
    const wreck = spawnPart(world, 'wreck', 150, 430, 0, 0);
    wreck.vx = 580;
    wreck.vy = -70;
    const bomb = spawnPart(world, 'bomb', 315, 654, 0, 0);
    if (bomb) bomb.fuse = 0.55;
    const ball = spawnPart(world, 'ball', 950, 260, 0, 0);
    ball.vx = -300;
    ball.vy = -160;
    const pin = world.bodies.find((b) => b.tool === 'target');
    if (pin) {
      pin.vx = 300;
      pin.vy = -140;
      pin.av = 2.4;
    }
    for (let i = 0; i < 52; i += 1) advance(STEP);
    return { screen: SCREEN_PLAY, tool: 'bomb' };
  }

  if (name === 'flight') {
    // A rod-bolted rocket flyer lifting off as one rigid vehicle, flame
    // and exhaust trailing, a free balloon rising beside it — and balls
    // arcing below for scale.
    const deck = flyer(world, 460, 600, 0.05, false);
    deck.vy = -30;
    const balloon = spawnPart(world, 'balloon', 900, 320, 0, 0);
    balloon.vy = -20;
    const ball = spawnPart(world, 'ball', 1050, 300, 0, 0);
    ball.vx = -260;
    ball.vy = -200;
    const ball2 = spawnPart(world, 'ball', 220, 420, 0, 0);
    ball2.vx = 300;
    ball2.vy = -240;
    for (let i = 0; i < 72; i += 1) advance(STEP);
    return { screen: SCREEN_PLAY, tool: 'rocket' };
  }

  if (name === 'win') {
    // The belt tower has touched the star: confetti, star burst and the
    // banner, with a balloon rising beside the tower and a rocket waiting
    // on the ground for the next launch.
    beltTower(world, STAR.x, WORLD.groundY - 20, 5);
    for (let i = 0; i < 70; i += 1) advance(STEP);
    if (!world.starDone) {
      world.starDone = true;
      world.score += 500;
      spawnStarBurst(world.particles, STAR.x, STAR.y, world.rng);
      banner(world, 'STAR REACHED!', '+500 — your tower touched the sky', 3.2);
    }
    spawnConfetti(world.particles, STAR.x, STAR.y + 60, 40, world.rng);
    const balloon = spawnPart(world, 'balloon', 420, 480, 0, 0);
    balloon.vy = -20;
    const rocket = spawnPart(world, 'rocket', 880, 690, 0, 0);
    rocket.fuel = 0;
    for (let i = 0; i < 24; i += 1) advance(STEP);
    return { screen: SCREEN_PLAY, tool: 'wood' };
  }

  // Cover: the whole game in one frame. A cross-braced truss tower of stone,
  // wood and steel left of centre, a bomb with its fuse burning on the tower's
  // footing, a wrecking ball pinned to the sky and swinging beside it (kept
  // clear of the tower, so the tower stands straight), a pond on the right
  // with a wood raft floating on it (a balloon roped to the raft) and a stone
  // block plunging in with a splash, a rocket flyer climbing out of the
  // pond's edge with flame, a balloon rising toward the star, and balls
  // arcing with trails.
  trussTower(world, 520, WORLD.groundY - 20, 3);
  const wreck = spawnPart(world, 'wreck', 280, 440, 0, 0);
  connectBodies(world, null, 280, 160, wreck, 0, 0, 'pin');
  wreck.vx = 150;
  spawnPart(world, 'bomb', 412, 654, 0, 0);
  addPond(world, 830);
  const raft = spawnPart(world, 'wood', 900, 600, 0, 200);
  const raftBalloon = spawnPart(world, 'balloon', 900, 500, 0, 0);
  connectBodies(world, raftBalloon, 0, 26, raft, 0, -8, 'rope');
  // Dropped from rest high above the pond, the stone reaches the surface
  // near the end of the staged steps, so the frame catches the splash.
  // Its fall line (x 690) clears the tower footing on the left and the
  // raft on the right; the flyer climbs clear of both on the far right.
  spawnPart(world, 'stone', 690, 292, 0, 0);
  flyer(world, 1080, 580, -0.1);
  const balloon = spawnPart(world, 'balloon', 780, 420, 0, 0);
  balloon.vy = -20;
  const ball = spawnPart(world, 'ball', 200, 300, 0, 0);
  ball.vx = 300;
  ball.vy = -200;
  const ball2 = spawnPart(world, 'ball', 1150, 260, 0, 0);
  // Arcs down into the open water left of the raft (x ~750), clear of the
  // raft's balloon: it must not clip the balloon on the way in, or the
  // balloon pops and the raft loses its lift.
  ball2.vx = -420;
  ball2.vy = -100;
  world.rocketRideDone = true;
  for (let i = 0; i < 60; i += 1) advance(STEP);
  return { screen: SCREEN_PLAY, tool: 'wood' };
}
