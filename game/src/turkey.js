// The turkey: a runner with one job — stay ahead of the farmer. It jumps with forgiving
// timing (coyote time, a cut short on early release), ducks behind hay bales and flour
// sacks to hide, and stumbles when it hits something. No drawing and no browser in here:
// the world asks it to move, and it reports what happened as small flags.

import { FIELD, TURKEY } from './config.js';

export const TURKEY_JUMPED = 1;
export const TURKEY_LANDED = 2;
export const TURKEY_HIDDEN = 4;

/** How close, in px, a hay bale or flour sack must be for a hide to work. */
const HIDE_REACH = 150;

export function createTurkey() {
  const state = {
    x: TURKEY.x,
    /** Feet position: FIELD.groundY when standing, less when jumping. */
    feetY: FIELD.groundY,
    vy: 0,
    width: TURKEY.width,
    height: TURKEY.height,
    onGround: true,
    coyote: 0,
    /** Seconds left of a hide; 0 when not hiding. */
    hideTimer: 0,
    hideCooldown: 0,
    invulnerable: 0,
    /** Legs animation phase, advanced by the world as the turkey runs. */
    runPhase: 0,
    /** True in the frames just after a stumble, for the wobble in the drawing. */
    stumbling: 0,
  };

  function reset() {
    state.feetY = FIELD.groundY;
    state.vy = 0;
    state.onGround = true;
    state.coyote = 0;
    state.hideTimer = 0;
    state.hideCooldown = 0;
    state.invulnerable = 0;
    state.runPhase = 0;
    state.stumbling = 0;
  }

  function jump() {
    if (state.hideTimer > 0) return false;
    if (!state.onGround && state.coyote <= 0) return false;
    state.vy = -TURKEY.jumpSpeed;
    state.onGround = false;
    state.coyote = 0;
    return true;
  }

  function cutJump() {
    if (!state.onGround && state.vy < -TURKEY.jumpSpeed * TURKEY.jumpCut) {
      state.vy = -TURKEY.jumpSpeed * TURKEY.jumpCut;
    }
  }

  /** True when a hide spot is near enough to duck behind. */
  function canHide(nearHideSpot) {
    return state.onGround && state.hideTimer === 0 && state.hideCooldown <= 0 && nearHideSpot;
  }

  function hide() {
    if (state.hideTimer > 0 || state.hideCooldown > 0) return false;
    state.hideTimer = TURKEY.hideTime;
    state.hideCooldown = TURKEY.hideTime + TURKEY.hideCooldown;
    return true;
  }

  function stumble() {
    state.invulnerable = TURKEY.invulnerable;
    state.stumbling = 0.5;
  }

  /**
   * One fixed step. `move` is { jumpPressed, jumpHeld, hidePressed, lean, speed, nearHideSpot }.
   * Hiding freezes the run (the world stops scrolling while hidden); a stumble costs a life
   * in the world, here it only starts the flashing and the wobble.
   */
  function update(dt, move) {
    let events = 0;
    if (state.hideCooldown > 0) state.hideCooldown -= dt;
    if (state.invulnerable > 0) state.invulnerable = Math.max(0, state.invulnerable - dt);
    if (state.stumbling > 0) state.stumbling = Math.max(0, state.stumbling - dt);

    if (state.hideTimer > 0) {
      state.hideTimer -= dt;
      return events;
    }
    if (move.hidePressed && move.nearHideSpot && hide()) events |= TURKEY_HIDDEN;

    if (move.jumpPressed && jump()) events |= TURKEY_JUMPED;
    if (!move.jumpHeld) cutJump();

    if (!state.onGround) {
      state.vy += TURKEY.gravity * dt;
      state.feetY += state.vy * dt;
      if (state.feetY >= FIELD.groundY) {
        state.feetY = FIELD.groundY;
        state.vy = 0;
        state.onGround = true;
        events |= TURKEY_LANDED;
      }
    } else if (state.coyote > 0) {
      state.coyote -= dt;
    }
    state.runPhase += (dt * move.speed) / 34;
    return events;
  }

  return { state, reset, jump, hide, canHide, stumble, update, HIDE_REACH };
}
