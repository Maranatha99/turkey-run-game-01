// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Every picture is drawn in code — a turkey, a farmer, the farm, the cornfield and
// the kitchen, in one autumn palette — plus the HUD, the banners and the panels.

import {
  ESCAPE_DISTANCE, FIELD, FONT, LIVES, PALETTE, PX_PER_METRE, STAGES,
} from './config.js';
import {
  KIND_CORN, KIND_CORNSTALK, KIND_FENCE, KIND_GATE, KIND_HAY, KIND_KNIFE, KIND_OVEN,
  KIND_POT, KIND_PUDDLE, KIND_SACK, KIND_SCARECROW,
} from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER_CAUGHT = 'caught';
export const SCREEN_OVER_ESCAPED = 'escaped';

const PANEL = { width: 640, line: 34 };
const HEART = { size: 26, gap: 8 };
/** The farmer is drawn closer than his true gap, so the chase stays on screen. */
const FARMER_SCREEN_SQUEEZE = 0.55;

function roundRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.lineTo(x + width - radius, y);
  context.arcTo(x + width, y, x + width, y + radius, radius);
  context.lineTo(x + width, y + height - radius);
  context.arcTo(x + width, y + height, x + width - radius, y + height, radius);
  context.lineTo(x + radius, y + height);
  context.arcTo(x, y + height, x, y + height - radius, radius);
  context.lineTo(x, y + radius);
  context.arcTo(x, y, x + radius, y, radius);
  context.closePath();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const particles = [];
  let dustTimer = 0;
  let leafTimer = 0;
  const fonts = new Map();
  const labels = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    context.textBaseline = baseline ?? 'alphabetic';
    context.fillText(value, x, y);
  }

  function label(prefix, value) {
    const key = prefix + value;
    if (!labels.has(key)) labels.set(key, prefix + value);
    return labels.get(key);
  }

  function addParticle(particle) {
    if (particles.length < 220) particles.push(particle);
  }

  function burstFeathers(x, y) {
    for (let i = 0; i < 16; i += 1) {
      addParticle({
        kind: 'feather', x, y: y - 20, vx: (Math.random() - 0.5) * 320, vy: -Math.random() * 260,
        life: 0.9, max: 0.9, size: 5 + Math.random() * 6,
        color: PALETTE.turkeyTail[i % PALETTE.turkeyTail.length],
      });
    }
  }

  function burstSparkle(x, y) {
    for (let i = 0; i < 8; i += 1) {
      addParticle({
        kind: 'spark', x, y, vx: (Math.random() - 0.5) * 160, vy: -Math.random() * 160,
        life: 0.45, max: 0.45, size: 3 + Math.random() * 3, color: PALETTE.cornCob,
      });
    }
  }

  function updateParticles(dt, state, screen) {
    dustTimer -= dt;
    leafTimer -= dt;
    if (screen === SCREEN_PLAY && state.turkey.onGround && state.turkey.hideTimer === 0 && dustTimer <= 0) {
      dustTimer = 0.14;
      addParticle({
        kind: 'dust', x: state.turkey.x + 8, y: FIELD.groundY - 4,
        vx: -state.speed * 0.35, vy: -30 - Math.random() * 30,
        life: 0.5, max: 0.5, size: 6 + Math.random() * 6, color: 'rgba(201,143,78,0.55)',
      });
    }
    if (leafTimer <= 0) {
      leafTimer = 0.5;
      addParticle({
        kind: 'leaf', x: Math.random() * FIELD.width, y: -12,
        vx: -30 - Math.random() * 40, vy: 40 + Math.random() * 50,
        life: 9, max: 9, size: 7 + Math.random() * 6,
        color: Math.random() < 0.5 ? PALETTE.leaf : PALETTE.cornCob,
      });
    }
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'feather') p.vy += 500 * dt;
      if (p.kind === 'leaf') p.x += Math.sin(p.life * 6) * 24 * dt;
    }
  }

  function drawParticles() {
    for (const p of particles) {
      const alpha = Math.max(0, p.life / p.max);
      context.globalAlpha = alpha;
      context.fillStyle = p.color;
      if (p.kind === 'leaf' || p.kind === 'feather') {
        context.beginPath();
        context.ellipse(p.x, p.y, p.size, p.size * 0.55, p.life * 4, 0, Math.PI * 2);
        context.fill();
      } else {
        context.beginPath();
        context.arc(p.x, p.y, p.size * (1 + (1 - alpha) * 0.6), 0, Math.PI * 2);
        context.fill();
      }
    }
    context.globalAlpha = 1;
  }

  function drawSky(state) {
    const sky = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Low autumn sun.
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.arc(1060, 130, 52, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255,233,168,0.35)';
    context.beginPath();
    context.arc(1060, 130, 74, 0, Math.PI * 2);
    context.fill();
    // Drifting clouds.
    context.fillStyle = PALETTE.cloud;
    for (let i = 0; i < 4; i += 1) {
      const cx = ((i * 340 + state.elapsed * -14) % (FIELD.width + 260) + FIELD.width + 260) % (FIELD.width + 260) - 130;
      const cy = 70 + i * 42;
      context.beginPath();
      context.ellipse(cx, cy, 62, 18, 0, 0, Math.PI * 2);
      context.ellipse(cx + 34, cy + 6, 44, 14, 0, 0, Math.PI * 2);
      context.fill();
    }
    // Rolling hills.
    context.fillStyle = PALETTE.hillFar;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    context.quadraticCurveTo(320, 480, 640, FIELD.groundY - 60);
    context.quadraticCurveTo(960, 500, 1280, FIELD.groundY - 30);
    context.lineTo(1280, FIELD.groundY);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.hillNear;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    context.quadraticCurveTo(420, 560, 860, FIELD.groundY - 18);
    context.quadraticCurveTo(1120, 580, 1280, FIELD.groundY - 8);
    context.lineTo(1280, FIELD.groundY);
    context.closePath();
    context.fill();
  }

  function drawBarn(x, y, scale) {
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    context.fillStyle = PALETTE.barn;
    context.fillRect(-70, -90, 140, 90);
    context.fillStyle = PALETTE.barnRoof;
    context.beginPath();
    context.moveTo(-82, -88);
    context.lineTo(0, -140);
    context.lineTo(82, -88);
    context.closePath();
    context.fill();
    context.fillStyle = '#f2e6c9';
    context.fillRect(-26, -58, 52, 58);
    context.strokeStyle = PALETTE.barnRoof;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(-26, -58);
    context.lineTo(26, 0);
    context.moveTo(26, -58);
    context.lineTo(-26, 0);
    context.stroke();
    context.restore();
  }

  function drawFenceRun(x, y, count) {
    context.fillStyle = PALETTE.fence;
    for (let i = 0; i < count; i += 1) {
      const px = x + i * 74;
      context.fillRect(px, y - 46, 8, 46);
      context.fillRect(px + 6, y - 40, 68, 7);
      context.fillRect(px + 6, y - 22, 68, 7);
    }
  }

  function drawScenery(state) {
    const stage = state.stageIndex;
    if (stage === 2) {
      // The kitchen: tiled wall, a window onto the farm, a table and hanging pans.
      context.fillStyle = '#e8dcc0';
      context.fillRect(0, 0, FIELD.width, FIELD.groundY);
      context.strokeStyle = '#c9b48c';
      context.lineWidth = 2;
      for (let y = 0; y < FIELD.groundY; y += 56) {
        context.beginPath();
        context.moveTo(0, y);
        context.lineTo(FIELD.width, y);
        context.stroke();
      }
      for (let x = 0; x < FIELD.width; x += 56) {
        context.beginPath();
        context.moveTo(x, 0);
        context.lineTo(x, FIELD.groundY);
        context.stroke();
      }
      // Window with the farm outside.
      context.fillStyle = '#7a4a22';
      context.fillRect(880, 60, 300, 210);
      context.fillStyle = PALETTE.skyMid;
      context.fillRect(896, 76, 268, 178);
      context.fillStyle = PALETTE.grass;
      context.fillRect(896, 200, 268, 54);
      context.fillStyle = PALETTE.barn;
      context.fillRect(950, 150, 90, 60);
      context.strokeStyle = '#7a4a22';
      context.lineWidth = 8;
      context.beginPath();
      context.moveTo(1030, 76);
      context.lineTo(1030, 254);
      context.moveTo(896, 165);
      context.lineTo(1164, 165);
      context.stroke();
      // Hanging pans.
      context.fillStyle = PALETTE.pot;
      for (let i = 0; i < 3; i += 1) {
        const px = 150 + i * 90;
        context.beginPath();
        context.arc(px, 120, 30, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#3a3a44';
        context.beginPath();
        context.arc(px, 120, 20, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = PALETTE.pot;
      }
      // Long kitchen table along the back.
      context.fillStyle = '#8a5a2b';
      context.fillRect(0, 470, FIELD.width, 26);
      context.fillStyle = '#6e4520';
      context.fillRect(60, 496, 18, 124);
      context.fillRect(1200, 496, 18, 124);
      return;
    }
    // Farmyard and cornfield: barn, fences, corn rows in the distance.
    const scroll = state.distancePx % 1280;
    drawBarn(180 - scroll * 0.2, FIELD.groundY, 1);
    drawBarn(1180 - scroll * 0.2, FIELD.groundY, 0.8);
    if (stage === 1) {
      context.fillStyle = PALETTE.cornStalk;
      for (let i = 0; i < 14; i += 1) {
        const px = ((i * 96 - scroll * 0.35) % (FIELD.width + 120) + FIELD.width + 120) % (FIELD.width + 120) - 60;
        context.fillRect(px, FIELD.groundY - 150, 10, 150);
        context.beginPath();
        context.ellipse(px + 5, FIELD.groundY - 150, 16, 34, 0.4, 0, Math.PI * 2);
        context.fill();
      }
    } else {
      drawFenceRun(-scroll * 0.4, FIELD.groundY, 20);
    }
    // Pumpkins by the path.
    context.fillStyle = '#d2691e';
    for (let i = 0; i < 3; i += 1) {
      const px = ((i * 430 + 260 - scroll * 0.5) % (FIELD.width + 100) + FIELD.width + 100) % (FIELD.width + 100) - 50;
      context.beginPath();
      context.ellipse(px, FIELD.groundY - 12, 22, 16, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.grass;
      context.fillRect(px - 2, FIELD.groundY - 34, 4, 10);
      context.fillStyle = '#d2691e';
    }
  }

  function drawGround(state) {
    if (state.stageIndex === 2) {
      context.fillStyle = PALETTE.groundKitchen;
      context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
      context.fillStyle = '#c9b48c';
      for (let x = 0; x < FIELD.width; x += 80) {
        context.fillRect(x, FIELD.groundY, 3, FIELD.height - FIELD.groundY);
      }
      context.fillStyle = '#b8a67e';
      context.fillRect(0, FIELD.groundY, FIELD.width, 6);
      return;
    }
    context.fillStyle = PALETTE.groundFarm;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.groundPath;
    context.fillRect(0, FIELD.groundY + 26, FIELD.width, FIELD.height - FIELD.groundY - 26);
    // Pebbles on the path, scrolling with the run.
    context.fillStyle = 'rgba(122, 74, 34, 0.5)';
    const pebbleScroll = state.distancePx % 130;
    for (let x = -pebbleScroll; x < FIELD.width; x += 130) {
      context.beginPath();
      context.arc(x + 40, FIELD.groundY + 52, 4, 0, Math.PI * 2);
      context.arc(x + 96, FIELD.groundY + 78, 3, 0, Math.PI * 2);
      context.fill();
    }
    // Tufts of grass along the path's edge.
    context.fillStyle = PALETTE.grass;
    const scroll = state.distancePx % 90;
    for (let x = -scroll; x < FIELD.width; x += 90) {
      context.beginPath();
      context.moveTo(x, FIELD.groundY + 26);
      context.lineTo(x + 6, FIELD.groundY + 10);
      context.lineTo(x + 12, FIELD.groundY + 26);
      context.closePath();
      context.fill();
    }
  }

  /** The turkey: a fan tail, a brown body, a pale head and a red wattle, legs mid-run. */
  function drawTurkey(turkey) {
    const cx = turkey.x + turkey.width / 2;
    const feet = turkey.feetY;
    const hidden = turkey.hideTimer > 0;
    const wobble = turkey.stumbling > 0 ? Math.sin(turkey.stumbling * 30) * 6 : 0;
    const legSwing = turkey.onGround && !hidden ? Math.sin(turkey.runPhase) * 10 : 0;
    const blink = turkey.invulnerable > 0 && Math.floor(turkey.invulnerable * 10) % 2 === 0;
    if (blink) return;
    context.save();
    context.translate(cx + wobble, feet);
    if (hidden) {
      // Crouched low behind cover: only the tail fan and an eye peek out.
      context.fillStyle = PALETTE.turkeyBody;
      context.beginPath();
      context.ellipse(0, -16, 26, 14, 0, 0, Math.PI * 2);
      context.fill();
      for (let i = 0; i < 3; i += 1) {
        context.fillStyle = PALETTE.turkeyTail[i];
        context.beginPath();
        context.arc(-14 + i * 12, -26, 10, Math.PI, 0);
        context.fill();
      }
      context.fillStyle = '#1a1a1a';
      context.beginPath();
      context.arc(14, -24, 3, 0, Math.PI * 2);
      context.fill();
      context.restore();
      return;
    }
    // Tail fan.
    for (let i = 0; i < 5; i += 1) {
      const angle = -Math.PI / 2 + (i - 2) * 0.42;
      context.fillStyle = PALETTE.turkeyTail[i];
      context.beginPath();
      context.ellipse(-26 + Math.cos(angle) * 30, -34 + Math.sin(angle) * 30, 13, 24, angle + Math.PI / 2, 0, Math.PI * 2);
      context.fill();
    }
    // Legs.
    context.strokeStyle = PALETTE.turkeyBeak;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(-6, -16);
    context.lineTo(-6 + legSwing, 0);
    context.moveTo(6, -16);
    context.lineTo(6 - legSwing, 0);
    context.stroke();
    // Body.
    context.fillStyle = PALETTE.turkeyBody;
    context.beginPath();
    context.ellipse(0, -30, 26, 24, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyDark;
    context.beginPath();
    context.ellipse(4, -22, 18, 14, 0, 0, Math.PI * 2);
    context.fill();
    // Wing, flapping while airborne.
    const wingLift = turkey.onGround ? 0 : -10;
    context.fillStyle = PALETTE.turkeyDark;
    context.beginPath();
    context.ellipse(-4, -32 + wingLift, 16, 10, -0.5, 0, Math.PI * 2);
    context.fill();
    // Head and beak.
    context.fillStyle = PALETTE.turkeyHead;
    context.beginPath();
    context.arc(22, -58, 11, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyBeak;
    context.beginPath();
    context.moveTo(30, -60);
    context.lineTo(44, -56);
    context.lineTo(30, -52);
    context.closePath();
    context.fill();
    context.fillStyle = '#1a1a1a';
    context.beginPath();
    context.arc(25, -61, 2.5, 0, Math.PI * 2);
    context.fill();
    // Wattle.
    context.fillStyle = PALETTE.wattle;
    context.beginPath();
    context.ellipse(30, -48, 4, 7, 0.3, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  /** The farmer: straw hat, plaid shirt, overalls and a pitchfork, running hard. */
  function drawFarmer(farmer, turkey) {
    const gap = farmer.gap;
    const scale = 0.72 + (1 - Math.min(gap, 430) / 430) * 0.38;
    const x = turkey.x - gap * FARMER_SCREEN_SQUEEZE;
    const feet = FIELD.groundY;
    if (x + 90 < 0) return;
    const phase = turkey.runPhase * 1.15;
    const legSwing = Math.sin(phase) * 12;
    const searching = farmer.mode === 'search';
    context.save();
    context.translate(x + 34, feet);
    context.scale(scale, scale);
    if (searching) context.rotate(-0.12);
    // Legs.
    context.strokeStyle = PALETTE.farmerOveralls;
    context.lineWidth = 9;
    context.beginPath();
    context.moveTo(-8, -34);
    context.lineTo(-8 + legSwing, 0);
    context.moveTo(8, -34);
    context.lineTo(8 - legSwing, 0);
    context.stroke();
    // Overalls.
    context.fillStyle = PALETTE.farmerOveralls;
    context.fillRect(-16, -62, 32, 32);
    // Plaid shirt.
    context.fillStyle = PALETTE.farmerShirt;
    context.fillRect(-18, -92, 36, 34);
    context.strokeStyle = '#7a2a1a';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(-18, -80);
    context.lineTo(18, -80);
    context.moveTo(-6, -92);
    context.lineTo(-6, -58);
    context.stroke();
    // Arms: one pumping, one holding the pitchfork.
    context.strokeStyle = PALETTE.farmerShirt;
    context.lineWidth = 8;
    context.beginPath();
    context.moveTo(-14, -86);
    context.lineTo(-26, -62 - legSwing * 0.6);
    context.stroke();
    // Pitchfork.
    context.strokeStyle = '#8a8a92';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(20, -58);
    context.lineTo(44, -118);
    context.moveTo(38, -118);
    context.lineTo(50, -118);
    context.moveTo(44, -118);
    context.lineTo(44, -104);
    context.stroke();
    // Head.
    context.fillStyle = PALETTE.farmerSkin;
    context.beginPath();
    context.arc(2, -104, 13, 0, Math.PI * 2);
    context.fill();
    // Angry eyebrows.
    context.strokeStyle = '#3a2a1a';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(-4, -110);
    context.lineTo(4, -107);
    context.moveTo(14, -110);
    context.lineTo(8, -107);
    context.stroke();
    context.fillStyle = '#1a1a1a';
    context.beginPath();
    context.arc(0, -105, 2, 0, Math.PI * 2);
    context.arc(11, -105, 2, 0, Math.PI * 2);
    context.fill();
    // Straw hat.
    context.fillStyle = PALETTE.farmerHat;
    context.beginPath();
    context.ellipse(2, -114, 22, 6, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(-10, -128, 24, 14);
    if (searching) {
      text('?', 44, -130, 34, PALETTE.text, 'left', 'alphabetic');
    }
    context.restore();
  }

  function drawFence(thing) {
    context.fillStyle = PALETTE.fence;
    context.fillRect(thing.x, thing.y, 8, thing.height);
    context.fillRect(thing.x + thing.width - 8, thing.y, 8, thing.height);
    context.fillRect(thing.x, thing.y + 8, thing.width, 7);
    context.fillRect(thing.x, thing.y + 30, thing.width, 7);
    context.fillRect(thing.x, thing.y + 52, thing.width, 7);
  }

  function drawHay(thing) {
    context.fillStyle = PALETTE.hay;
    context.beginPath();
    context.ellipse(thing.x + thing.width / 2, thing.y + thing.height - 12, thing.width / 2, thing.height - 12, 0, Math.PI, 0);
    context.fill();
    context.fillRect(thing.x, thing.y + thing.height - 14, thing.width, 14);
    context.strokeStyle = PALETTE.hayDark;
    context.lineWidth = 3;
    for (let i = -2; i <= 2; i += 1) {
      context.beginPath();
      context.moveTo(thing.x + thing.width / 2 + i * 14, thing.y + 8);
      context.lineTo(thing.x + thing.width / 2 + i * 18, thing.y + thing.height - 20);
      context.stroke();
    }
  }

  function drawCornstalk(thing) {
    context.fillStyle = PALETTE.cornStalk;
    context.fillRect(thing.x + thing.width / 2 - 5, thing.y, 10, thing.height);
    context.beginPath();
    context.ellipse(thing.x + thing.width / 2, thing.y + 14, 18, 36, 0.3, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.cornCob;
    context.beginPath();
    context.ellipse(thing.x + thing.width / 2 + 8, thing.y + 60, 9, 18, 0.2, 0, Math.PI * 2);
    context.fill();
  }

  function drawScarecrow(thing) {
    const cx = thing.x + thing.width / 2;
    context.strokeStyle = '#6e4520';
    context.lineWidth = 6;
    context.beginPath();
    context.moveTo(cx, thing.y + 20);
    context.lineTo(cx, thing.y + thing.height);
    context.moveTo(cx - 30, thing.y + 46);
    context.lineTo(cx + 30, thing.y + 46);
    context.stroke();
    context.fillStyle = PALETTE.farmerShirt;
    context.fillRect(cx - 26, thing.y + 30, 52, 44);
    context.fillStyle = PALETTE.farmerSkin;
    context.beginPath();
    context.arc(cx, thing.y + 18, 14, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.farmerHat;
    context.beginPath();
    context.ellipse(cx, thing.y + 6, 24, 6, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(cx - 12, thing.y - 10, 24, 16);
  }

  function drawOven(thing) {
    context.fillStyle = PALETTE.oven;
    context.fillRect(thing.x, thing.y, thing.width, thing.height);
    context.fillStyle = '#2a2a32';
    context.fillRect(thing.x + 10, thing.y + 14, thing.width - 20, 46);
    const flicker = 0.7 + Math.sin(thing.bob * 2) * 0.3;
    context.fillStyle = `rgba(255,122,42,${flicker})`;
    context.beginPath();
    context.moveTo(thing.x + 22, thing.y + 56);
    context.lineTo(thing.x + 40, thing.y + 22);
    context.lineTo(thing.x + 58, thing.y + 56);
    context.lineTo(thing.x + 76, thing.y + 26);
    context.lineTo(thing.x + 96, thing.y + 56);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.knifeHandle;
    context.fillRect(thing.x + 8, thing.y + 68, thing.width - 16, 8);
    context.fillStyle = PALETTE.text;
    for (let i = 0; i < 3; i += 1) {
      context.beginPath();
      context.arc(thing.x + 28 + i * 32, thing.y + 84, 4, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawKnife(thing) {
    // A carving knife sliding along the floor toward the turkey, blade first.
    context.save();
    context.translate(thing.x + thing.width / 2, thing.y + thing.height / 2);
    context.rotate(Math.sin(thing.bob) * 0.05);
    context.fillStyle = PALETTE.knifeBlade;
    context.beginPath();
    context.moveTo(-52, -8);
    context.lineTo(18, -10);
    context.lineTo(52, 0);
    context.lineTo(18, 10);
    context.lineTo(-52, 8);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.knifeHandle;
    roundRect(context, -58, -9, 22, 18, 4);
    context.fill();
    context.restore();
  }

  function drawPot(thing) {
    context.fillStyle = PALETTE.pot;
    roundRect(context, thing.x, thing.y + 10, thing.width, thing.height - 10, 8);
    context.fill();
    context.fillStyle = '#3a3a44';
    context.beginPath();
    context.ellipse(thing.x + thing.width / 2, thing.y + 12, thing.width / 2, 8, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.pot;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(thing.x - 8, thing.y + 22);
    context.lineTo(thing.x, thing.y + 22);
    context.moveTo(thing.x + thing.width, thing.y + 22);
    context.lineTo(thing.x + thing.width + 8, thing.y + 22);
    context.stroke();
  }

  function drawSack(thing) {
    context.fillStyle = '#e8dcc0';
    context.beginPath();
    context.moveTo(thing.x + 8, thing.y + thing.height);
    context.quadraticCurveTo(thing.x - 4, thing.y + 30, thing.x + 14, thing.y + 12);
    context.lineTo(thing.x + thing.width - 14, thing.y + 12);
    context.quadraticCurveTo(thing.x + thing.width + 4, thing.y + 30, thing.x + thing.width - 8, thing.y + thing.height);
    context.closePath();
    context.fill();
    context.fillStyle = '#c9b48c';
    context.fillRect(thing.x + 16, thing.y + 8, thing.width - 32, 10);
    context.fillStyle = '#8a6a3a';
    text('FLOUR', thing.x + thing.width / 2, thing.y + 52, 15, '#8a6a3a', 'center', 'alphabetic');
  }

  function drawCorn(thing) {
    const bob = Math.sin(thing.bob) * 4;
    context.fillStyle = PALETTE.cornCob;
    context.beginPath();
    context.ellipse(thing.x + thing.width / 2, thing.y + thing.height / 2 + bob, 11, 15, 0.3, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#c9932f';
    context.lineWidth = 2;
    for (let i = -1; i <= 1; i += 1) {
      context.beginPath();
      context.moveTo(thing.x + thing.width / 2 + i * 5, thing.y + 4 + bob);
      context.lineTo(thing.x + thing.width / 2 + i * 6, thing.y + thing.height - 4 + bob);
      context.stroke();
    }
    context.fillStyle = PALETTE.grass;
    context.beginPath();
    context.moveTo(thing.x + thing.width / 2, thing.y + thing.height - 2 + bob);
    context.lineTo(thing.x + thing.width / 2 - 8, thing.y + thing.height + 8 + bob);
    context.lineTo(thing.x + thing.width / 2 + 8, thing.y + thing.height + 8 + bob);
    context.closePath();
    context.fill();
  }

  function drawGate(state) {
    const gateX = state.turkey.x + (ESCAPE_DISTANCE - state.distance) * PX_PER_METRE;
    if (gateX > FIELD.width + 140) return;
    // A wooden arch into the pine woods, with a hand-painted sign.
    context.fillStyle = '#4a6a3a';
    for (let i = 0; i < 5; i += 1) {
      const tx = gateX + 130 + i * 46;
      context.beginPath();
      context.moveTo(tx, FIELD.groundY);
      context.lineTo(tx + 22, FIELD.groundY - 190);
      context.lineTo(tx + 44, FIELD.groundY);
      context.closePath();
      context.fill();
    }
    context.fillStyle = '#6e4520';
    context.fillRect(gateX - 14, FIELD.groundY - 230, 18, 230);
    context.fillRect(gateX + 96, FIELD.groundY - 230, 18, 230);
    context.fillRect(gateX - 24, FIELD.groundY - 240, 148, 22);
    context.fillStyle = '#e8dcc0';
    roundRect(context, gateX - 8, FIELD.groundY - 300, 116, 44, 8);
    context.fill();
    text('FREEDOM', gateX + 50, FIELD.groundY - 270, 20, '#3a5a2e', 'center', 'alphabetic');
  }

  function drawThing(thing) {
    switch (thing.kind) {
      case KIND_FENCE: drawFence(thing); break;
      case KIND_PUDDLE:
        context.fillStyle = '#6a8ab0';
        context.beginPath();
        context.ellipse(thing.x + thing.width / 2, thing.y + thing.height / 2, thing.width / 2, thing.height / 2, 0, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = 'rgba(255,255,255,0.4)';
        context.beginPath();
        context.ellipse(thing.x + thing.width / 2 - 12, thing.y + 5, 18, 3, 0, 0, Math.PI * 2);
        context.fill();
        break;
      case KIND_HAY: drawHay(thing); break;
      case KIND_CORNSTALK: drawCornstalk(thing); break;
      case KIND_SCARECROW: drawScarecrow(thing); break;
      case KIND_OVEN: drawOven(thing); break;
      case KIND_KNIFE: drawKnife(thing); break;
      case KIND_POT: drawPot(thing); break;
      case KIND_SACK: drawSack(thing); break;
      case KIND_CORN: drawCorn(thing); break;
      default: break;
    }
  }

  function drawField(state) {
    if (state.stageIndex === 2) {
      context.fillStyle = '#e8dcc0';
      context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    } else {
      drawSky(state);
    }
    drawScenery(state);
    drawGround(state);
    drawGate(state);
    const turkey = state.turkey;
    // Things behind the turkey first; a hide spot goes in front once the turkey ducks in.
    for (const thing of state.things) {
      if (!thing.active || thing.kind === KIND_GATE) continue;
      const hideSpot = thing.kind === KIND_HAY || thing.kind === KIND_SACK;
      if (hideSpot && turkey.hideTimer > 0) continue;
      drawThing(thing);
    }
    drawFarmer(state.farmer, turkey);
    drawTurkey(turkey);
    for (const thing of state.things) {
      if (!thing.active) continue;
      const hideSpot = thing.kind === KIND_HAY || thing.kind === KIND_SACK;
      if (hideSpot && turkey.hideTimer > 0) drawThing(thing);
    }
    drawParticles();
  }

  function drawHeart(x, y, filled) {
    context.fillStyle = filled ? PALETTE.wattle : 'rgba(255,255,255,0.25)';
    context.beginPath();
    context.moveTo(x + 13, y + 22);
    context.bezierCurveTo(x - 2, y + 10, x + 2, y - 2, x + 13, y + 6);
    context.bezierCurveTo(x + 24, y - 2, x + 28, y + 10, x + 13, y + 22);
    context.closePath();
    context.fill();
  }

  function drawHud(state, muted) {
    context.fillStyle = PALETTE.hudBack;
    roundRect(context, 16, 14, 300, 52, 10);
    context.fill();
    context.fillStyle = PALETTE.hudBack;
    roundRect(context, FIELD.width - 316, 14, 300, 52, 10);
    context.fill();
    // The centre pill keeps the distance readable on every stage's background.
    context.fillStyle = PALETTE.hudBack;
    roundRect(context, FIELD.width / 2 - 150, 14, 300, 52, 10);
    context.fill();
    text(label('SCORE ', state.score), 30, 48, 26, PALETTE.text, 'left', 'alphabetic');
    text(label('', Math.floor(state.distance)) + ' m', FIELD.width / 2, 40, 26, PALETTE.text, 'center', 'alphabetic');
    text(STAGES[state.stageIndex].name, FIELD.width / 2, 62, 13, PALETTE.muted, 'center', 'alphabetic');
    for (let i = 0; i < LIVES; i += 1) {
      drawHeart(FIELD.width - 300 + i * (HEART.size + HEART.gap), 24, i < state.lives);
    }
    text('LIVES', FIELD.width - 316 + 3 * (HEART.size + HEART.gap) + 8, 48, 15, PALETTE.muted, 'left', 'alphabetic');
    // Farmer meter: how close the chase is.
    const meterWidth = 260;
    const meterX = (FIELD.width - meterWidth) / 2;
    const meterY = 78;
    const closeness = 1 - Math.min(1, Math.max(0, (state.farmer.gap - 34) / (430 - 34)));
    context.fillStyle = PALETTE.hudBack;
    roundRect(context, meterX - 10, meterY - 6, meterWidth + 20, 26, 8);
    context.fill();
    text('FARMER', meterX - 18, meterY + 13, 13, PALETTE.muted, 'right', 'alphabetic');
    context.fillStyle = '#3a2a1a';
    roundRect(context, meterX, meterY, meterWidth, 14, 7);
    context.fill();
    context.fillStyle = closeness < 0.45 ? PALETTE.good : closeness < 0.75 ? PALETTE.cornCob : PALETTE.danger;
    if (closeness > 0) {
      roundRect(context, meterX, meterY, Math.max(14, meterWidth * closeness), 14, 7);
      context.fill();
    }
    // Escape progress: a thin bar across the top.
    const progress = Math.min(1, state.distance / ESCAPE_DISTANCE);
    context.fillStyle = 'rgba(36,22,16,0.6)';
    context.fillRect(0, 0, FIELD.width, 6);
    context.fillStyle = PALETTE.good;
    context.fillRect(0, 0, FIELD.width * progress, 6);
    // Prompts.
    if (state.nearHideSpot && state.turkey.hideTimer === 0 && state.turkey.hideCooldown <= 0) {
      text('HIDE!  Press ↓', state.turkey.x + 32, state.turkey.feetY - 110, 22, PALETTE.good, 'center', 'alphabetic');
    }
    if (state.farmer.mode === 'sprint') {
      text("HE'S RIGHT BEHIND YOU!", FIELD.width / 2, 150, 30, PALETTE.danger, 'center', 'alphabetic');
    }
    if (muted) text('MUTED (M)', FIELD.width - 24, FIELD.height - 20, 15, PALETTE.muted, 'right', 'alphabetic');
    if (state.bannerTimer > 0) {
      context.globalAlpha = Math.min(1, state.bannerTimer);
      text(state.banner, FIELD.width / 2, 250, 54, PALETTE.text, 'center', 'alphabetic');
      context.globalAlpha = 1;
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = 150 + lines.length * PANEL.line + 66;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    roundRect(context, x, y, PANEL.width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    roundRect(context, x, y, PANEL.width, height, 16);
    context.stroke();
    text(title, FIELD.width / 2, y + 72, 46, accent ?? PALETTE.text, 'center', 'alphabetic');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 128 + index * PANEL.line, 21, PALETTE.muted, 'center', 'alphabetic');
    }
    text(prompt, FIELD.width / 2, y + height - 30, 23, PALETTE.cornCob, 'center', 'alphabetic');
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, dt, muted) {
    updateParticles(dt, state, screen);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      drawPanel(
        'TURKEY RUN!',
        [
          'Thanksgiving is coming — and YOU are the dinner.',
          'Outrun the farmer from the farmyard to the woods.',
          'Jump the fences, the oven and the carving knife.',
          'Duck behind hay bales when the farmer closes in.',
          `Best escape: ${best} m`,
        ],
        'Press SPACE or click to run',
      );
      text('SPACE / click — jump      ↓ — hide      ← → — slow / sprint      P — pause      M — mute',
        FIELD.width / 2, FIELD.height - 34, 17, PALETTE.muted, 'center', 'alphabetic');
      return;
    }
    drawHud(state, muted);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The farmer is catching his breath too.'], 'Press P or click to keep running');
    } else if (screen === SCREEN_OVER_CAUGHT) {
      drawPanel(
        'CAUGHT!',
        [
          'The farmer got you... Thanksgiving dinner it is.',
          label('Score: ', state.score),
          label('You ran ', Math.floor(state.distance)) + ' m of 1400 m',
          label('Best escape: ', Math.max(best, Math.floor(state.distance))) + ' m',
        ],
        'Press SPACE or click to run again',
        PALETTE.danger,
      );
    } else if (screen === SCREEN_OVER_ESCAPED) {
      drawPanel(
        'ESCAPED!',
        [
          'You made it to the woods — no dinner table for you!',
          label('Score: ', state.score),
          label('You ran ', Math.floor(state.distance)) + ' m — the whole way!',
          label('Best escape: ', Math.max(best, Math.floor(state.distance))) + ' m',
        ],
        'Press SPACE or click to run again',
        PALETTE.good,
      );
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, burstFeathers, burstSparkle };
}
