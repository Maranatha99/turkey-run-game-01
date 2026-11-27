// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, play, paused, caught and escaped.
//
// ?seed=N fixes the run's pattern. ?shot=title|play|kitchen|escape (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady for
// a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import {
  EVENT_CAUGHT, EVENT_CORN, EVENT_DODGE, EVENT_ESCAPED, EVENT_HIDDEN, EVENT_HIT,
  EVENT_JUMP, EVENT_LAND, EVENT_STAGE, createWorld,
} from './world.js';
import {
  ACTION_CONFIRM, ACTION_HIDE, ACTION_JUMP, ACTION_MUTE, ACTION_PAUSE, createInput,
} from './input.js';
import {
  SCREEN_OVER_CAUGHT, SCREEN_OVER_ESCAPED, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE,
  createRenderer,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best distance then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  window.__shotScreen = scene.screen;
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, 1 / 60, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.startMusic();
    audio.gobble();
    announce('Running! Jump the fences, hide behind the hay, outrun the farmer.');
  }

  function endGame(escaped) {
    screen = escaped ? SCREEN_OVER_ESCAPED : SCREEN_OVER_CAUGHT;
    const distance = Math.floor(world.state.distance);
    if (distance > best) {
      best = distance;
      saveBest(best);
    }
    if (escaped) {
      audio.escaped();
      announce(`Escaped! Score ${world.state.score}. Best distance ${best} metres.`);
    } else {
      audio.caught();
      announce(`Caught. Score ${world.state.score}. Best distance ${best} metres.`);
    }
    audio.stopMusic();
  }

  function handleEvents(events) {
    if (events & EVENT_JUMP) audio.jump();
    if (events & EVENT_LAND) audio.land();
    if (events & EVENT_CORN) {
      audio.corn();
      renderer.burstSparkle(world.state.turkey.x + 32, world.state.turkey.feetY - 40);
    }
    if (events & EVENT_DODGE) audio.dodge();
    if (events & EVENT_HIDDEN) {
      audio.hide();
      announce('Hidden! The farmer lost your trail.');
    }
    if (events & EVENT_STAGE) {
      audio.stageClear();
      announce(`${world.state.banner} — keep running!`);
    }
    if (events & EVENT_HIT) {
      audio.stumble();
      renderer.burstFeathers(world.state.turkey.x + 32, world.state.turkey.feetY - 40);
      if (world.state.lives === 1) {
        audio.yell();
        announce("One life left — the farmer is sprinting!");
      } else {
        announce(`Stumble! ${world.state.lives} lives left.`);
      }
    }
    if (events & EVENT_ESCAPED) endGame(true);
    else if (events & EVENT_CAUGHT) endGame(false);
  }

  function stepGame(actions, firstStep) {
    const move = {
      jumpPressed: firstStep && Boolean(actions & ACTION_JUMP),
      jumpHeld: input.jumpHeld(),
      hidePressed: firstStep && Boolean(actions & ACTION_HIDE),
      lean: input.lean(),
    };
    const events = world.step(STEP, move, false);
    handleEvents(events);
  }

  function stepTitle() {
    // The title screen's backdrop: the farm scrolls by, harmless.
    world.step(STEP, { jumpPressed: false, jumpHeld: false, hidePressed: false, lean: 0 }, true);
  }

  // One frame's one-shot presses, taken once here and shared: handleActions reads the
  // confirm/pause/mute bits, and the first world step of the frame reads jump/hide.
  function handleActions(actions) {
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER_CAUGHT || screen === SCREEN_OVER_ESCAPED)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Running!');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    handleActions(actions);
    if (screen === SCREEN_TITLE) {
      accumulator += dt;
      while (accumulator >= STEP) {
        stepTitle();
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_PLAY) {
      accumulator += dt;
      let firstStep = true;
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        stepGame(actions, firstStep);
        firstStep = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, dt, audio.muted);
  }

  // Leaving the tab pauses a running game rather than letting the farmer catch up unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // A small read-only handle for playtesting in the console: the screen and the run's
  // numbers, nothing that changes the game.
  window.__turkeyRun = {
    get screen() {
      return screen;
    },
    get state() {
      let nearestHazard = null;
      for (const thing of world.state.things) {
        if (!thing.active || thing.kind === 'corn') continue;
        if (thing.x + thing.width < world.state.turkey.x) continue;
        if (nearestHazard === null || thing.x < nearestHazard.x) nearestHazard = thing;
      }
      return {
        score: world.state.score,
        distance: Math.floor(world.state.distance),
        lives: world.state.lives,
        stage: world.state.stageIndex,
        farmerGap: Math.round(world.state.farmer.gap),
        farmerMode: world.state.farmer.mode,
        feetY: Math.round(world.state.turkey.feetY),
        onGround: world.state.turkey.onGround,
        hideTimer: Math.round(world.state.turkey.hideTimer * 100) / 100,
        nearHideSpot: world.state.nearHideSpot,
        escaped: world.state.escaped,
        caught: world.state.caught,
        muted: audio.muted,
        nearestHazard: nearestHazard === null ? null : {
          kind: nearestHazard.kind,
          distPx: Math.round(nearestHazard.x - (world.state.turkey.x + world.state.turkey.width)),
          slide: nearestHazard.slide ?? 0,
        },
      };
    },
  };

  announce('Turkey Run. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
