// Material definitions: what each buildable part is made of, how heavy and bouncy
// it is, and the colours the renderer paints it with. The physics engine reads
// density / restitution / friction; the renderer reads the paint fields.
export const MATERIALS = {
  wood: {
    label: 'Wood plank',
    density: 0.0016,
    restitution: 0.12,
    friction: 0.55,
    fill: '#b07a3e',
    fillLight: '#c9924f',
    edge: '#7d5527',
    grain: '#8a5f2c',
  },
  stone: {
    label: 'Stone block',
    density: 0.0042,
    restitution: 0.05,
    friction: 0.8,
    fill: '#9aa0a8',
    fillLight: '#b9bec6',
    edge: '#5f646c',
    grain: '#7c818a',
  },
  steel: {
    label: 'Steel beam',
    density: 0.005,
    restitution: 0.08,
    friction: 0.35,
    fill: '#7d8894',
    fillLight: '#a7b2bf',
    edge: '#4c545e',
    grain: '#5d6670',
  },
  rubber: {
    label: 'Bouncy ball',
    density: 0.002,
    restitution: 0.78,
    friction: 0.4,
    fill: '#e4572e',
    fillLight: '#f47a52',
    edge: '#9c3413',
    grain: '#f7c9b5',
  },
  balloon: {
    label: 'Balloon',
    density: 0.00012,
    restitution: 0.3,
    friction: 0.2,
    fill: '#e84a7a',
    fillLight: '#f77ba1',
    edge: '#a92c54',
    grain: '#ffd3e2',
  },
  rocket: {
    label: 'Rocket',
    density: 0.0018,
    restitution: 0.1,
    friction: 0.4,
    fill: '#e8e8ec',
    fillLight: '#ffffff',
    edge: '#5a5a66',
    grain: '#d84a4a',
  },
  wreck: {
    label: 'Wrecking ball',
    density: 0.006,
    restitution: 0.15,
    friction: 0.5,
    fill: '#3c4148',
    fillLight: '#6a727e',
    edge: '#17191d',
    grain: '#20242a',
  },
  bomb: {
    label: 'Bomb',
    density: 0.0028,
    restitution: 0.1,
    friction: 0.5,
    fill: '#23262b',
    fillLight: '#4a5058',
    edge: '#101215',
    grain: '#ff7b2e',
  },
  target: {
    label: 'Target pin',
    density: 0.0012,
    restitution: 0.25,
    friction: 0.5,
    fill: '#e8e8e8',
    fillLight: '#ffffff',
    edge: '#8a2020',
    grain: '#d23c3c',
  },
};

// Lift a balloon gets every second while it is below the ceiling (px/s^2).
export const BALLOON_LIFT = 1450;
// Thrust a lit rocket gets along its nose every second (px/s^2).
export const ROCKET_THRUST = 2400;
// Seconds of burn a fresh rocket carries.
export const ROCKET_FUEL = 6;
// A balloon pops when a hit lands harder than this (impact speed, px/s).
export const BALLOON_POP_SPEED = 420;
// Seconds a fresh bomb burns before it blows on its own.
export const BOMB_FUSE = 1.5;
// A bomb blows early when a hit lands harder than this (impact speed, px/s).
export const BOMB_IMPACT_SPEED = 380;
// How far a blast reaches (px) and how hard it throws things (px/s).
export const BOMB_BLAST_RADIUS = 280;
export const BOMB_BLAST_SPEED = 640;

// Water: a pond is a still pool a player digs on the ground, and anything
// that falls in floats or sinks by its density against the water's. Wood
// (0.0016) and rubber (0.002) float, stone (0.0042) and steel (0.005) sink.
export const WATER_DENSITY = 0.0022;
// A fresh pond is this wide and this deep (px); its bottom sits on the ground.
export const POND_W = 340;
export const POND_H = 110;
// Extra linear drag inside water, per second of submersion (1/s): strong
// enough that a floating plank settles instead of bobbing for seconds.
export const WATER_DRAG = 4;
// A body counts as splashing in when it crosses a quarter submerged faster
// than this (px/s).
export const SPLASH_SPEED = 200;
