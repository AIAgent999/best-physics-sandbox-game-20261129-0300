// Skywright tuning: every number the engine, the challenges and the renderer share.
// One place to tune the feel: gravity, caps, the star, the quake and the scoring.
export const WORLD = {
  width: 1280,
  height: 800,
  groundY: 716,
  leftWall: 8,
  rightWall: 1272,
};

export const GRAVITY = 980;
export const STEP = 1 / 60;
export const MAX_BODIES = 120;
export const MAX_JOINTS = 60;

// The star the tower challenge asks the player to touch.
export const STAR = { x: 640, y: 108, r: 38 };

// The target pins stand on this platform on the right of the field.
export const TARGET_PLATFORM = { x: 1010, y: 668, w: 230, h: 48 };

export const QUAKE_SECONDS = 4;
export const QUAKE_SHAKE = 9;

// Scoring: placing pays a little, the three challenges pay a lot.
export const SCORE = {
  place: 10,
  target: 150,
  allTargets: 500,
  star: 500,
  quake: 400,
  rocketRide: 120,
};

// A metre on the height meter is this many world pixels.
export const PIXELS_PER_METRE = 24;

// Palette for the late-afternoon sky and the ground.
export const SKY = {
  top: '#6fb7f2',
  mid: '#a8d8f8',
  horizon: '#ffe3a3',
  sun: '#ffd94d',
  hillFar: '#8fb8a4',
  hillNear: '#6fae7d',
  dirt: '#8a6a44',
  dirtDark: '#6f5334',
  grass: '#5da24a',
  grassDark: '#4a8a3c',
};
