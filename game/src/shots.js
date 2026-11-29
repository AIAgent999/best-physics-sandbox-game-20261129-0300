// Screenshot scenes for ?shot=cover|collapse|flight|win. Each one builds a real
// structure out of the same parts a player places, then runs the real physics
// forward a fixed number of steps from a fixed seed — so the frame is what a
// short game really looks like, and the same seed always gives the same frame.
// The renderer draws the toolbar and HUD over every scene, exactly as in play.
import { STAR, STEP, WORLD } from './config.js';
import { MATERIALS } from './materials.js';
import { makeBody } from './physics.js';
import { banner, connectBodies, spawnPart } from './world.js';
import { SCREEN_PLAY } from './render.js';
import { spawnConfetti, spawnStarBurst } from './particles.js';

function addBody(world, def) {
  const body = makeBody(def);
  world.bodies.push(body);
  return body;
}

/**
 * A tower that stands on its own: a wide stone footing with solid stone
 * columns stacked face to face, capped with a wooden plank. A few heavy
 * bodies with full face contact settle and stay put — the tall plank-and-post
 * stacks they replace sheared apart under their own weight. `columns` of
 * 100 px each: 5 reach from the ground to the star.
 */
function stoneTower(world, baseX, baseY, columns) {
  const m = MATERIALS;
  addBody(world, {
    kind: 'rect', x: baseX, y: baseY, w: 260, h: 40, material: 'stone', tool: 'stone',
    density: m.stone.density, restitution: m.stone.restitution, friction: m.stone.friction, seed: 11,
  });
  let topY = baseY - 20;
  for (let i = 0; i < columns; i += 1) {
    const y = topY - 50;
    addBody(world, {
      kind: 'rect', x: baseX, y, w: 64, h: 100, material: 'stone', tool: 'stone',
      density: m.stone.density, restitution: m.stone.restitution, friction: m.stone.friction, seed: 30 + i,
    });
    topY = y - 50;
  }
  const cap = spawnPart(world, 'wood', baseX, topY - 8, 0, 0);
  return cap;
}

/**
 * Stage the named scene in `world` and return the screen to draw. `advance` is
 * the live step function (physics + world logic) injected by main.js so this
 * file never imports the loop.
 */
export function stageShot(name, world, advance) {
  world.bodies = world.bodies.filter((b) => b.tool === 'target');
  world.joints = [];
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
    // A tower with a wrecking ball already swinging into it. The tower stands
    // on the left, far from the star, so the demolition stays the story.
    stoneTower(world, 380, WORLD.groundY - 20, 4);
    const wreck = spawnPart(world, 'wreck', 140, 420, 0, 0);
    wreck.vx = 560;
    wreck.vy = -60;
    const ball = spawnPart(world, 'ball', 950, 260, 0, 0);
    ball.vx = -260;
    ball.vy = -140;
    for (let i = 0; i < 58; i += 1) advance(STEP);
    return { screen: SCREEN_PLAY };
  }

  if (name === 'flight') {
    // A rocket-and-balloon flyer lifting off as one vehicle: two rockets rodded
    // to the deck, a balloon roped to it, all rising together with flame trails.
    const deck = spawnPart(world, 'wood', 420, 640, 0, 190);
    const r1 = spawnPart(world, 'rocket', 360, 596, 0.1, 0);
    const r2 = spawnPart(world, 'rocket', 480, 596, -0.1, 0);
    // Two rods per rocket — one rod is a hinge and the rocket would swing.
    connectBodies(world, r1, -10, -26, deck, -70, 8, 'rod');
    connectBodies(world, r1, 10, -26, deck, -50, 8, 'rod');
    connectBodies(world, r2, -10, -26, deck, 50, 8, 'rod');
    connectBodies(world, r2, 10, -26, deck, 70, 8, 'rod');
    const balloon = spawnPart(world, 'balloon', 420, 540, 0, 0);
    connectBodies(world, balloon, 0, 26, deck, 0, -8, 'rope');
    deck.vy = -40;
    const ball = spawnPart(world, 'ball', 850, 300, 0, 0);
    ball.vx = -380;
    ball.vy = -220;
    const ball2 = spawnPart(world, 'ball', 1020, 430, 0, 0);
    ball2.vx = -200;
    ball2.vy = -260;
    for (let i = 0; i < 72; i += 1) advance(STEP);
    return { screen: SCREEN_PLAY };
  }

  if (name === 'win') {
    // The tower has touched the star: confetti, star burst and the banner.
    stoneTower(world, STAR.x, WORLD.groundY - 20, 5);
    for (let i = 0; i < 70; i += 1) advance(STEP);
    if (!world.starDone) {
      world.starDone = true;
      world.score += 500;
      spawnStarBurst(world.particles, STAR.x, STAR.y, world.rng);
      banner(world, 'STAR REACHED!', '+500 — your tower touched the sky', 3.2);
    }
    spawnConfetti(world.particles, STAR.x, STAR.y + 60, 60, world.rng);
    for (let i = 0; i < 24; i += 1) advance(STEP);
    return { screen: SCREEN_PLAY };
  }

  // Cover: a tall standing tower beside the star, a ball arcing past it, a
  // balloon rising, and a rocket waiting on the ground.
  stoneTower(world, 560, WORLD.groundY - 20, 3);
  const beam = spawnPart(world, 'steel', 560, 354, 0.05, 0);
  void beam;
  const balloon = spawnPart(world, 'balloon', 700, 480, 0, 0);
  balloon.vy = -20;
  const rocket = spawnPart(world, 'rocket', 800, 690, 0, 0);
  rocket.fuel = 0;
  const ball = spawnPart(world, 'ball', 230, 260, 0, 0);
  ball.vx = 260;
  ball.vy = -180;
  const ball2 = spawnPart(world, 'ball', 980, 240, 0, 0);
  ball2.vx = -300;
  ball2.vy = -120;
  world.rocketRideDone = true;
  for (let i = 0; i < 60; i += 1) advance(STEP);
  return { screen: SCREEN_PLAY };
}
