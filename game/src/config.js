// Gobble Run — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720, groundY: 640 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Pixels of scroll per metre of escape distance. */
export const PX_PER_M = 10;

/** Distance, in metres, the turkey must cover to reach the open window and escape. */
export const ESCAPE_DISTANCE = 1500;

export const PLAYER = {
  width: 64,
  height: 88,
  duckHeight: 54,
  jumpVelocity: 1020,
  gravity: 2600,
  screenX: 220,
  lives: 3,
  invulnerable: 1.5,
};

export const FARMER = {
  width: 72,
  height: 112,
  /** Gap in pixels behind the turkey when a run starts. */
  startGap: 300,
  /** Widest the gap ever grows: beyond this the farmer is off screen. */
  maxGap: 430,
  /** A stumble costs this many pixels of gap at once. */
  stumbleCost: 55,
  /** A clean hide buys this many pixels of gap. */
  hideReward: 130,
};

export const SPEEDS = {
  base: 260,
  sprint: 385,
  slow: 165,
  mud: 0.55,
  boost: 1.35,
};

/**
 * The three stages of the escape: the farmyard, the barn, then the kitchen.
 * Each stage names its distance band, how fast the world scrolls, how fast the
 * farmer chases, how often hazards spawn, and which hazards may appear.
 */
export const STAGES = [
  {
    id: 'farmyard',
    name: 'The Farmyard',
    from: 0,
    to: 500,
    scroll: 260,
    farmer: 275,
    spawnInterval: 1.15,
    hazards: ['fence', 'hay', 'mud'],
  },
  {
    id: 'barn',
    name: 'The Barn',
    from: 500,
    to: 1000,
    scroll: 300,
    farmer: 320,
    spawnInterval: 0.95,
    hazards: ['fence', 'hay', 'mud', 'knifeFall', 'oven'],
  },
  {
    id: 'kitchen',
    name: 'The Kitchen',
    from: 1000,
    to: 1500,
    scroll: 340,
    farmer: 355,
    spawnInterval: 0.8,
    hazards: ['fence', 'hay', 'mud', 'knifeFall', 'oven', 'knifeSwing'],
  },
];

export const SCORES = {
  corn: 10,
  goldenCorn: 25,
  stageClear: 100,
  hide: 15,
  nearMiss: 5,
};

/** Autumn palettes, one per stage: sky, far hills, ground and the HUD ink. */
export const PALETTES = {
  farmyard: {
    skyTop: '#f7b267',
    skyBottom: '#f4845f',
    sun: '#ffe66d',
    hill: '#7a9e4b',
    hillFar: '#a8b878',
    ground: '#8a5a2b',
    groundTop: '#c98f4e',
    ink: '#3d2314',
    panel: 'rgba(61, 35, 20, 0.82)',
  },
  barn: {
    skyTop: '#5b3a29',
    skyBottom: '#8a5a3b',
    sun: '#ffcf5c',
    hill: '#4a2f1d',
    hillFar: '#6b4a2f',
    ground: '#6b4226',
    groundTop: '#9c6b3f',
    ink: '#f5e6c8',
    panel: 'rgba(40, 22, 12, 0.85)',
  },
  kitchen: {
    skyTop: '#3d5a80',
    skyBottom: '#98c1d9',
    sun: '#e0fbfc',
    hill: '#293241',
    hillFar: '#5c6b7a',
    ground: '#7a6a53',
    groundTop: '#b0a08a',
    ink: '#1d3557',
    panel: 'rgba(29, 53, 87, 0.85)',
  },
};

export const TURKEY = {
  body: '#8a5230',
  bodyDark: '#6b3d22',
  tail: ['#a0522d', '#d2691e', '#e8a33c', '#c1440e', '#f2c94c'],
  head: '#e2725b',
  wattle: '#d90429',
  beak: '#f4a259',
  leg: '#e07b39',
  wing: '#5d3a1a',
};

export const FARMER_COLORS = {
  shirt: '#c1121f',
  overalls: '#4361ee',
  skin: '#f2c9a0',
  hat: '#d9a441',
  beard: '#e8e8e8',
  boots: '#3d2314',
};

export const HAZARD_COLORS = {
  fence: '#7a4a26',
  hay: '#e9c46a',
  mud: '#5d4037',
  oven: '#3a3f44',
  ovenGlow: '#ff6d00',
  knifeBlade: '#dfe6ee',
  knifeHandle: '#5d3a1a',
  corn: '#f2c94c',
  goldenCorn: '#ffd60a',
  pie: '#e07a5f',
  feather: '#ffffff',
};
