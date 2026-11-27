// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
// One metre of the run is 50 px of world travel; freedom waits 1400 m away.

export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Pixels of world travel that count as one metre of the escape. */
export const PX_PER_METRE = 50;

/** Where freedom is: reach this distance and the turkey escapes to the woods. */
export const ESCAPE_DISTANCE = 1400;

/** The three stages of the run, by distance in metres. */
export const STAGES = [
  { name: 'THE FARMYARD', from: 0, to: 400, bonus: 0 },
  { name: 'THE CORNFIELD', from: 400, to: 900, bonus: 250 },
  { name: 'THE KITCHEN', from: 900, to: ESCAPE_DISTANCE, bonus: 250 },
];

export const TURKEY = {
  x: 280,
  width: 64,
  height: 78,
  /** Upward speed when a jump starts. */
  jumpSpeed: 1080,
  gravity: 2600,
  /** How long after leaving the ground a jump still counts (forgiving timing). */
  coyoteTime: 0.12,
  /** Releasing jump early cuts the rise short, for small hops. */
  jumpCut: 0.45,
  /** Seconds of flashing safety after a stumble. */
  invulnerable: 1.6,
  /** Seconds a hide lasts once the turkey ducks behind cover. */
  hideTime: 1.4,
  /** Seconds before the turkey may hide again. */
  hideCooldown: 2.5,
};

export const FARMER = {
  /** Gap in px behind the turkey when a run starts. */
  startGap: 330,
  /** Widest the gap ever gets: the farmer never falls that far behind. */
  maxGap: 430,
  /** Gap at or below which the farmer grabs the turkey. */
  catchGap: 34,
  /** How fast the gap closes when the turkey stumbles, in px. */
  stumbleCost: 85,
  /** How much ground the turkey gains by hiding well, in px. */
  hideGain: 170,
  /** How fast the gap grows while the farmer is searching, in px per second. */
  searchGain: 46,
  /** How fast the gap closes while the farmer sprints, in px per second. */
  sprintClose: 60,
  /** Seconds the farmer sprints after the turkey is down to its last life. */
  sprintTime: 3.5,
};

export const LIVES = 3;

export const RUN = {
  /** World speed at the start, px per second. */
  startSpeed: 330,
  /** Extra speed per 100 m run, px per second. */
  speedPer100m: 9,
  maxSpeed: 560,
  /** Holding right sprints a little faster; holding left eases off, to time jumps. */
  sprintBonus: 55,
  slowPenalty: 70,
};

/** Points for each way of earning them. */
export const POINTS = { corn: 25, dodge: 10, hide: 50, metre: 1 };

/** How many world objects can exist at once; the pools are allocated once, at boot. */
export const POOL_SIZE = 48;

/** Where the best distance is kept between visits (this browser only). */
export const BEST_KEY = 'turkey-run.best-distance';

export const PALETTE = {
  backdrop: '#2b1a12',
  skyTop: '#f7b733',
  skyMid: '#fc8a4a',
  skyLow: '#e2603f',
  sun: '#ffe9a8',
  cloud: '#fff3d6',
  hillFar: '#b06a2e',
  hillNear: '#8a4f22',
  groundFarm: '#7a4a22',
  groundPath: '#c98f4e',
  groundKitchen: '#d8c9a8',
  grass: '#5d8a3c',
  leaf: '#c96a1e',
  barn: '#a83226',
  barnRoof: '#6e1f16',
  fence: '#8a5a2b',
  hay: '#e8b64c',
  hayDark: '#c9932f',
  cornStalk: '#4f7d2e',
  cornCob: '#f2c94c',
  turkeyBody: '#8a5230',
  turkeyDark: '#6e3f22',
  turkeyTail: ['#a0522d', '#d2691e', '#e8a33c', '#c94f2e', '#f2c94c'],
  turkeyHead: '#e8e0d0',
  turkeyBeak: '#e8a33c',
  wattle: '#e5534b',
  farmerShirt: '#b8442c',
  farmerOveralls: '#3a5a8a',
  farmerSkin: '#e8b98a',
  farmerHat: '#e8c95c',
  oven: '#4a4a52',
  ovenHot: '#ff7a2a',
  knifeBlade: '#d7dce4',
  knifeHandle: '#3a2a1a',
  pot: '#5a5a66',
  panel: '#241610',
  panelEdge: '#e8a33c',
  text: '#fff6e0',
  muted: '#f2c9a0',
  danger: '#ff5a3c',
  good: '#7ddb5a',
  hudBack: 'rgba(36, 22, 16, 0.72)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
