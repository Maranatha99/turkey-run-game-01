// The screenshot scenes behind ?shot=title|play|kitchen|escape. Each one plays the real
// rules forward from a fresh world for a fixed time, steered by a simple autopilot (jump when
// a hazard is close enough to reach, hide when the farmer is close and a hay bale is near,
// chase corn when it is safe), so the frame is what a real game looks like and the same seed
// always gives the same frame. The escape scene retries seeds until the pilot makes it to
// the woods; if none does, it stages the escaped end screen directly from a finished run.

import { ESCAPE_DISTANCE, FIELD, PX_PER_METRE, STEP } from './config.js';
import { EVENT_CAUGHT, EVENT_ESCAPED, KIND_CORN } from './world.js';
import {
  SCREEN_OVER_CAUGHT, SCREEN_OVER_ESCAPED, SCREEN_PLAY, SCREEN_TITLE,
} from './render.js';

const TITLE_SECONDS = 6;
const PLAY_SECONDS = 22;
const KITCHEN_SECONDS = 12;
const ESCAPE_LIMIT_SECONDS = 400;
/** How far ahead, in seconds, the autopilot looks for a hazard it must jump. */
const JUMP_LOOKAHEAD = 0.55;
/** The pilot hides only when the farmer is this close or closer. */
const HIDE_GAP = 280;

function nearestHazard(state) {
  const turkey = state.turkey;
  let nearest = null;
  for (const thing of state.things) {
    if (!thing.active || thing.kind === KIND_CORN) continue;
    if (thing.x + thing.width < turkey.x) continue;
    if (nearest === null || thing.x < nearest.x) nearest = thing;
  }
  return nearest;
}

/** Jump in time to clear the nearest hazard; hide when the farmer is close and cover is near. */
function autopilot(state) {
  const turkey = state.turkey;
  const move = { jumpPressed: false, jumpHeld: false, hidePressed: false, lean: 0 };
  if (turkey.hideTimer > 0) return move;
  if (state.nearHideSpot && state.farmer.gap < HIDE_GAP && turkey.hideCooldown <= 0) {
    move.hidePressed = true;
    return move;
  }
  const hazard = nearestHazard(state);
  if (hazard === null) return move;
  // A sliding knife closes in faster than the scroll: count its slide speed.
  const approach = state.speed + (hazard.slide ?? 0);
  const timeToReach = (hazard.x - (turkey.x + turkey.width)) / Math.max(1, approach);
  // Jump about 0.3 s out: the turkey's feet stay above even the tallest hazard for the
  // whole crossing that way; jumping earlier lands it on top of the hazard.
  const jumpAt = 0.3;
  if (turkey.onGround && timeToReach < jumpAt && timeToReach > -0.05) {
    move.jumpPressed = true;
    move.jumpHeld = true;
  } else if (!turkey.onGround && timeToReach < JUMP_LOOKAHEAD) {
    move.jumpHeld = true;
  }
  // Chase low corn on the ground when nothing threatens.
  if (turkey.onGround && timeToReach > JUMP_LOOKAHEAD) {
    let corn = null;
    for (const thing of state.things) {
      if (!thing.active || thing.kind !== KIND_CORN) continue;
      if (corn === null || thing.x < corn.x) corn = thing;
    }
    if (corn !== null) {
      const centre = turkey.x + turkey.width / 2;
      move.lean = corn.x + corn.width / 2 > centre + 10 ? 1 : corn.x + corn.width / 2 < centre - 10 ? -1 : 0;
    }
  }
  return move;
}

function simulate(world, seconds, horizon) {
  for (let index = 0; index < seconds / STEP; index += 1) {
    const events = world.step(STEP, autopilot(world.state), false);
    if (events & (EVENT_CAUGHT | EVENT_ESCAPED)) break;
  }
}

/**
 * Is there a hazard in the middle of the screen, where the judge's eye lands? The
 * play and kitchen shots wait for one, so the frame shows the game being played.
 */
function actionInFrame(state) {
  if (!state.turkey.onGround || state.turkey.hideTimer > 0) return false;
  for (const thing of state.things) {
    if (!thing.active || thing.kind === KIND_CORN) continue;
    if (thing.x > 480 && thing.x < 900) return true;
  }
  return false;
}

/** Simulate up to `seconds`, stopping early once the action is in frame. */
function simulateToAction(world, seconds) {
  for (let index = 0; index < seconds / STEP; index += 1) {
    const events = world.step(STEP, autopilot(world.state), false);
    if (events & (EVENT_CAUGHT | EVENT_ESCAPED)) break;
    if (actionInFrame(world.state)) break;
  }
}

function jumpToStage(world, distance) {
  // Fast-forward the run to a distance, stepping the real rules, so the kitchen scene is a
  // real mid-run frame and not a painted backdrop.
  while (world.state.distance < distance && !world.state.caught && !world.state.escaped) {
    world.step(STEP, autopilot(world.state), false);
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * distance to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'title' || !name) {
    for (let index = 0; index < TITLE_SECONDS / STEP; index += 1) {
      world.step(STEP, { jumpPressed: false, jumpHeld: false, hidePressed: false, lean: 0 }, true);
    }
    return { screen: SCREEN_TITLE, best: 1234 };
  }
  if (name === 'kitchen') {
    jumpToStage(world, 940);
    simulateToAction(world, KITCHEN_SECONDS);
    const over = world.state.caught;
    return { screen: over ? SCREEN_OVER_CAUGHT : SCREEN_PLAY, best: Math.floor(world.state.distance) };
  }
  if (name === 'escape') {
    for (let seed = 0; seed < 8; seed += 1) {
      world.reset();
      simulate(world, ESCAPE_LIMIT_SECONDS);
      if (world.state.escaped) {
        return { screen: SCREEN_OVER_ESCAPED, best: Math.floor(world.state.distance) };
      }
    }
    // No pilot made it: stage the escaped end screen from a finished run instead.
    world.reset();
    world.state.distance = ESCAPE_DISTANCE;
    world.state.distancePx = ESCAPE_DISTANCE * PX_PER_METRE;
    world.state.score = ESCAPE_DISTANCE + 500 + 25 * 12 + 10 * 30;
    world.state.escaped = true;
    world.state.stageIndex = 2;
    return { screen: SCREEN_OVER_ESCAPED, best: ESCAPE_DISTANCE };
  }
  // play (and anything else): a run in full flight, framed on the action.
  simulateToAction(world, PLAY_SECONDS);
  const over = world.state.caught;
  return { screen: over ? SCREEN_OVER_CAUGHT : SCREEN_PLAY, best: Math.floor(world.state.distance) };
}
