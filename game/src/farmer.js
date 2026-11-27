// The farmer: the chase behind the run. He keeps pace while the turkey runs clean, gains
// ground on every stumble, loses the trail while the turkey hides (he stops and searches),
// and sprints when the turkey is down to its last life — the cornering the run is about.
// No drawing and no browser in here: a gap in px behind the turkey, and a mode.

import { FARMER } from './config.js';

export const FARMER_CHASE = 'chase';
export const FARMER_SEARCH = 'search';
export const FARMER_SPRINT = 'sprint';

export function createFarmer() {
  const state = {
    /** Distance in px behind the turkey; 0 means caught. */
    gap: FARMER.startGap,
    mode: FARMER_CHASE,
    searchTimer: 0,
    sprintTimer: 0,
    /** True in the frames just after the farmer starts a sprint, for the shout. */
    justSprinted: false,
  };

  function reset() {
    state.gap = FARMER.startGap;
    state.mode = FARMER_CHASE;
    state.searchTimer = 0;
    state.sprintTimer = 0;
    state.justSprinted = false;
  }

  /** The turkey stumbled into something: the farmer gains a chunk of ground. */
  function onStumble() {
    state.gap = Math.max(FARMER.catchGap + 1, state.gap - FARMER.stumbleCost);
  }

  /** The turkey hid well: the farmer stops, searches, and loses the trail. */
  function onHidden() {
    state.mode = FARMER_SEARCH;
    state.searchTimer = 2.2;
    state.gap = Math.min(FARMER.maxGap, state.gap + FARMER.hideGain);
  }

  /** The turkey is down to its last life: the farmer sprints to corner it. */
  function onLastLife() {
    if (state.mode !== FARMER_SPRINT) {
      state.mode = FARMER_SPRINT;
      state.sprintTimer = FARMER.sprintTime;
      state.justSprinted = true;
    }
  }

  function update(dt, turkeyHidden) {
    state.justSprinted = false;
    if (state.mode === FARMER_SEARCH) {
      state.searchTimer -= dt;
      state.gap = Math.min(FARMER.maxGap, state.gap + FARMER.searchGain * dt);
      if (state.searchTimer <= 0) state.mode = FARMER_CHASE;
      return;
    }
    if (state.mode === FARMER_SPRINT) {
      state.sprintTimer -= dt;
      // The sprint closes ground, but the turkey is running hard too: the net loss is
      // smaller than the sprint alone, so a clean run survives it.
      state.gap -= (FARMER.sprintClose - 30) * dt;
      if (state.sprintTimer <= 0) state.mode = FARMER_CHASE;
      return;
    }
    // Chase: the farmer keeps pace, drifting toward his cruising gap, and the turkey
    // pulls away a little every clean second — stumbles are recoverable.
    if (turkeyHidden) return;
    const cruise = 300;
    state.gap += (cruise - state.gap) * 0.35 * dt + 8 * dt;
    state.gap = Math.min(FARMER.maxGap, state.gap);
  }

  function caught() {
    return state.gap <= FARMER.catchGap;
  }

  return { state, reset, onStumble, onHidden, onLastLife, update, caught };
}
