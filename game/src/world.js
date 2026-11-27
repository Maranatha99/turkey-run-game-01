// The game's rules and state, with no drawing and no browser in it: the run's distance and
// speed, the three stages (farmyard, cornfield, kitchen), the obstacles and corn it spawns,
// collisions with the turkey, the score, the lives, and the farmer's chase. step() advances
// one fixed step and returns what happened as bit flags, so the caller can react without the
// world knowing about screens or sound. Nothing here allocates after createWorld returns.

import {
  ESCAPE_DISTANCE, FIELD, LIVES, POINTS, POOL_SIZE, PX_PER_METRE, RUN, STAGES,
} from './config.js';
import { createTurkey, TURKEY_HIDDEN, TURKEY_JUMPED, TURKEY_LANDED } from './turkey.js';
import { createFarmer } from './farmer.js';

export const KIND_FENCE = 'fence';
export const KIND_PUDDLE = 'puddle';
export const KIND_HAY = 'hay';
export const KIND_CORNSTALK = 'cornstalk';
export const KIND_SCARECROW = 'scarecrow';
export const KIND_OVEN = 'oven';
export const KIND_KNIFE = 'knife';
export const KIND_POT = 'pot';
export const KIND_SACK = 'sack';
export const KIND_CORN = 'corn';
export const KIND_GATE = 'gate';

export const EVENT_JUMP = 1;
export const EVENT_LAND = 2;
export const EVENT_CORN = 4;
export const EVENT_DODGE = 8;
export const EVENT_HIT = 16;
export const EVENT_HIDDEN = 32;
export const EVENT_STAGE = 64;
export const EVENT_CAUGHT = 128;
export const EVENT_ESCAPED = 256;

/** Sizes of every kind, in px: width, height, and how fast a sliding knife closes in. */
const SIZES = {
  [KIND_FENCE]: { width: 46, height: 74 },
  [KIND_PUDDLE]: { width: 96, height: 16 },
  [KIND_HAY]: { width: 92, height: 84, hideSpot: true },
  [KIND_CORNSTALK]: { width: 54, height: 120 },
  [KIND_SCARECROW]: { width: 70, height: 132 },
  [KIND_OVEN]: { width: 120, height: 96 },
  [KIND_KNIFE]: { width: 110, height: 26, slide: 150 },
  [KIND_POT]: { width: 64, height: 60 },
  [KIND_SACK]: { width: 84, height: 78, hideSpot: true },
  [KIND_CORN]: { width: 34, height: 34 },
  [KIND_GATE]: { width: 90, height: 240 },
};

/** Which hazards each stage throws at the turkey. */
const STAGE_HAZARDS = [
  [KIND_FENCE, KIND_PUDDLE, KIND_HAY],
  [KIND_CORNSTALK, KIND_SCARECROW, KIND_PUDDLE, KIND_HAY],
  [KIND_OVEN, KIND_KNIFE, KIND_POT, KIND_SACK],
];

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const turkey = createTurkey();
  const farmer = createFarmer();
  const things = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    things.push({ active: false, kind: KIND_FENCE, x: 0, y: 0, width: 0, height: 0, slide: 0, passed: false, bob: 0 });
  }
  const state = {
    turkey: turkey.state,
    farmer: farmer.state,
    things,
    distance: 0,
    distancePx: 0,
    speed: RUN.startSpeed,
    score: 0,
    lives: LIVES,
    stageIndex: 0,
    cornCount: 0,
    dodgeCount: 0,
    hideCount: 0,
    stageBonus: 0,
    nearHideSpot: false,
    banner: '',
    bannerTimer: 0,
    escaped: false,
    caught: false,
    elapsed: 0,
    nextSpawnAt: 18,
  };

  function reset() {
    turkey.reset();
    farmer.reset();
    for (const thing of things) thing.active = false;
    state.distance = 0;
    state.distancePx = 0;
    state.speed = RUN.startSpeed;
    state.score = 0;
    state.lives = LIVES;
    state.stageIndex = 0;
    state.cornCount = 0;
    state.dodgeCount = 0;
    state.hideCount = 0;
    state.stageBonus = 0;
    state.nearHideSpot = false;
    state.banner = '';
    state.bannerTimer = 0;
    state.escaped = false;
    state.caught = false;
    state.elapsed = 0;
    state.nextSpawnAt = 18;
  }

  function freeThing() {
    for (let index = 0; index < things.length; index += 1) {
      if (!things[index].active) return things[index];
    }
    return null;
  }

  function spawn(kind, x, y) {
    const thing = freeThing();
    if (thing === null) return null;
    const size = SIZES[kind];
    thing.active = true;
    thing.kind = kind;
    thing.width = size.width;
    thing.height = size.height;
    thing.slide = size.slide ?? 0;
    thing.x = x;
    thing.y = y ?? FIELD.groundY - size.height;
    thing.passed = false;
    thing.bob = random() * Math.PI * 2;
    return thing;
  }

  function spawnCornArc(x, high) {
    const y = high ? FIELD.groundY - 190 : FIELD.groundY - 46;
    spawn(KIND_CORN, x - 44, y - 30);
    spawn(KIND_CORN, x, y - 60);
    spawn(KIND_CORN, x + 44, y - 30);
  }

  /** One spawn pattern ahead of the turkey: a hazard, sometimes with corn to chase. */
  function spawnPattern() {
    const stage = state.stageIndex;
    const hazards = STAGE_HAZARDS[stage];
    const roll = random();
    const x = FIELD.width + 80;
    if (roll < 0.42) {
      const kind = hazards[Math.floor(random() * hazards.length)];
      spawn(kind, x);
      if (random() < 0.5) spawnCornArc(x + 40, true);
    } else if (roll < 0.62) {
      const kind = hazards[Math.floor(random() * hazards.length)];
      spawn(kind, x);
      const kind2 = hazards[Math.floor(random() * hazards.length)];
      spawn(kind2, x + 360 + random() * 120);
      spawnCornArc(x + 95, false);
    } else if (roll < 0.8) {
      spawnCornArc(x + 60, random() < 0.5);
    } else {
      // A hide spot with corn behind it: the patient turkey eats well.
      const hideKind = stage === 2 ? KIND_SACK : KIND_HAY;
      spawn(hideKind, x);
      spawn(KIND_CORN, x + 130, FIELD.groundY - 46);
      spawn(KIND_CORN, x + 180, FIELD.groundY - 46);
    }
    const gap = 26 + random() * 18 - stage * 3;
    state.nextSpawnAt = state.distance + Math.max(18, gap);
  }

  function stageFor(distance) {
    if (distance >= STAGES[2].from) return 2;
    if (distance >= STAGES[1].from) return 1;
    return 0;
  }

  function recomputeScore() {
    state.score = Math.floor(state.distance) * POINTS.metre
      + state.cornCount * POINTS.corn
      + state.dodgeCount * POINTS.dodge
      + state.hideCount * POINTS.hide
      + state.stageBonus;
  }

  /**
   * One fixed step. `move` is { jumpPressed, jumpHeld, hidePressed, lean }. With `harmless`
   * set (the title screen's backdrop) things scroll but nothing touches the turkey, nothing
   * scores, and the farmer never catches it.
   */
  function step(dt, move, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.bannerTimer > 0) state.bannerTimer -= dt;

    const hidden = turkey.state.hideTimer > 0;
    const baseSpeed = Math.min(
      RUN.maxSpeed,
      RUN.startSpeed + RUN.speedPer100m * (state.distance / 100),
    );
    const leanSpeed = move.lean > 0 ? RUN.sprintBonus : move.lean < 0 ? -RUN.slowPenalty : 0;
    state.speed = hidden ? 0 : baseSpeed + leanSpeed;

    // The nearest hide spot, for the turkey and for the "HIDE!" prompt.
    state.nearHideSpot = false;
    for (const thing of things) {
      if (!thing.active || !SIZES[thing.kind].hideSpot) continue;
      if (Math.abs(thing.x + thing.width / 2 - (turkey.state.x + turkey.state.width / 2)) < 170) {
        state.nearHideSpot = true;
        break;
      }
    }

    const turkeyEvents = turkey.update(dt, {
      jumpPressed: move.jumpPressed,
      jumpHeld: move.jumpHeld,
      hidePressed: move.hidePressed,
      lean: move.lean,
      speed: state.speed,
      nearHideSpot: state.nearHideSpot,
    });
    if (turkeyEvents & TURKEY_JUMPED) events |= EVENT_JUMP;
    if (turkeyEvents & TURKEY_LANDED) events |= EVENT_LAND;
    if (turkeyEvents & TURKEY_HIDDEN) {
      events |= EVENT_HIDDEN;
      state.hideCount += 1;
      farmer.onHidden();
    }

    if (!harmless && !hidden) {
      state.distancePx += state.speed * dt;
      state.distance = state.distancePx / PX_PER_METRE;
    } else if (harmless) {
      state.distancePx += state.speed * dt;
      state.distance = (state.distancePx / PX_PER_METRE) % 120;
    }

    const stage = stageFor(state.distance);
    if (!harmless && stage !== state.stageIndex) {
      state.stageIndex = stage;
      state.stageBonus += STAGES[stage].bonus;
      state.banner = STAGES[stage].name;
      state.bannerTimer = 2.4;
      events |= EVENT_STAGE;
    }

    if (!harmless && state.distance >= state.nextSpawnAt && state.distance < ESCAPE_DISTANCE - 60) {
      spawnPattern();
    }

    const playerBox = {
      x: turkey.state.x + 6,
      y: turkey.state.feetY - turkey.state.height,
      width: turkey.state.width - 12,
      height: turkey.state.height,
    };
    for (const thing of things) {
      if (!thing.active) continue;
      thing.x -= (state.speed + thing.slide) * dt;
      thing.bob += dt * 3;
      if (thing.x + thing.width < -140) {
        thing.active = false;
        continue;
      }
      if (harmless || hidden) continue;
      if (thing.kind === KIND_CORN) {
        if (overlaps(thing, playerBox)) {
          thing.active = false;
          state.cornCount += 1;
          events |= EVENT_CORN;
        }
        continue;
      }
      if (!thing.passed && thing.x + thing.width < turkey.state.x) {
        thing.passed = true;
        state.dodgeCount += 1;
        events |= EVENT_DODGE;
      }
      if (turkey.state.invulnerable === 0 && overlaps(thing, playerBox)) {
        thing.active = false;
        state.lives -= 1;
        turkey.stumble();
        farmer.onStumble();
        events |= EVENT_HIT;
        if (state.lives === 1) farmer.onLastLife();
        if (state.lives === 0) {
          state.caught = true;
          events |= EVENT_CAUGHT;
        }
      }
    }

    farmer.update(dt, hidden);
    if (!harmless && !state.caught && farmer.caught()) {
      state.caught = true;
      events |= EVENT_CAUGHT;
    }

    if (!harmless && !state.escaped && state.distance >= ESCAPE_DISTANCE) {
      state.escaped = true;
      state.stageBonus += 500;
      events |= EVENT_ESCAPED;
    }

    recomputeScore();
    return events;
  }

  reset();
  return { state, reset, step };
}
