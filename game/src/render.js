// The renderer: one job — paint the whole game on the canvas (sky, sea, islet,
// lighthouse beam, sprites, HUD, menus and screens), all drawn in code.
import {
  BOAR, CAMPFIRE, DAYS_TO_WIN, DAY_SECONDS, GRASS, HIGH_ROCK, INVENTORY_ORDER,
  ISLET, ITEMS, LIGHTHOUSE, NIGHT_SECONDS, SHALLOWS, VIEW,
} from './config.js';
import { darkness, isDay, phaseProgress } from './world.js';
import { nearestNode } from './player.js';
import { RECIPES, canBuild, costText } from './craft.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

/** Mix two hex colours by t (0 = a, 1 = b). */
function mix(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(',')})`;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/** 1 in full daylight, 0 in deep night, easing through dawn and dusk. */
function daylight(state) {
  const dayFrac = DAY_SECONDS / (DAY_SECONDS + NIGHT_SECONDS);
  const t = state.time;
  if (t < dayFrac - 0.06) return 1;
  if (t < dayFrac + 0.04) return 1 - smooth(dayFrac - 0.06, dayFrac + 0.04, t);
  if (t < 0.94) return 0;
  if (t < 0.99) return smooth(0.94, 0.99, t) * 0.35;
  return 0.35;
}

/** Create the renderer for the page's canvas (fixed 1280x480 logical view). */
export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');

  function draw(state, screen, best) {
    ctx.save();
    if (state.shake > 0) {
      const s = state.shake * 7;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }
    const light = daylight(state);
    drawSky(state, light);
    drawSea(state, light);
    drawIslet(state, light);
    drawNodes(state, light);
    drawBuildings(state, light);
    drawBoars(state, light);
    drawPlayer(state, light);
    drawStorm(state, light);
    drawNight(state, light);
    ctx.restore();
    drawHUD(state, screen);
    if (state.menuOpen && screen === SCREEN_PLAY) drawBuildMenu(state);
    if (state.message) drawMessage(state);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    if (screen === SCREEN_PAUSED) drawPause();
    if (screen === SCREEN_OVER) drawOver(state);
    if (screen === SCREEN_WIN) drawWin(state);
  }

  // ---- world ----

  function drawSky(state, light) {
    const top = mix('#0a1730', '#6ec1e8', light);
    const bot = mix('#1b2f55', '#ffe9b8', light);
    const g = ctx.createLinearGradient(0, 0, 0, 210);
    g.addColorStop(0, top);
    g.addColorStop(1, bot);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, 220);
    // Stars at night.
    if (light < 0.7) {
      ctx.fillStyle = `rgba(255,255,255,${(0.7 - light) * 1.1})`;
      for (let i = 0; i < 70; i += 1) {
        const x = (i * 173 + 41) % VIEW.width;
        const y = (i * 97 + 13) % 150;
        const r = (i % 3) * 0.5 + 0.7;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 6.29);
        ctx.fill();
      }
    }
    // Sun by day, moon by night, on an arc across the sky.
    const prog = phaseProgress(state);
    const sx = 120 + prog * 1040;
    const sy = 150 - Math.sin(prog * Math.PI) * 105;
    if (isDay(state)) {
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.arc(sx, sy, 30, 0, 6.29);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,217,77,0.25)';
      ctx.beginPath();
      ctx.arc(sx, sy, 46, 0, 6.29);
      ctx.fill();
    } else {
      ctx.fillStyle = '#f4f1de';
      ctx.beginPath();
      ctx.arc(sx, sy, 24, 0, 6.29);
      ctx.fill();
      ctx.fillStyle = '#d8d3b8';
      ctx.beginPath();
      ctx.arc(sx - 8, sy - 5, 6, 0, 6.29);
      ctx.arc(sx + 7, sy + 8, 4, 0, 6.29);
      ctx.fill();
    }
    // Distant islets on the horizon.
    ctx.fillStyle = mix('#0d2242', '#3d7a8c', light);
    ctx.beginPath();
    ctx.ellipse(120, 178, 90, 16, 0, Math.PI, 0);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(1180, 176, 70, 12, 0, Math.PI, 0);
    ctx.fill();
  }

  function drawSea(state, light) {
    const sea = mix('#0f3550', '#2ec4b6', light);
    const deep = mix('#0a2438', '#1a9e8f', light);
    const g = ctx.createLinearGradient(0, 165, 0, VIEW.height);
    g.addColorStop(0, sea);
    g.addColorStop(1, deep);
    ctx.fillStyle = g;
    ctx.fillRect(0, 168, VIEW.width, VIEW.height - 168);
    // Rolling wave lines.
    const t = state.timeSurvived;
    ctx.strokeStyle = `rgba(255,255,255,${0.10 + light * 0.18})`;
    ctx.lineWidth = 2;
    for (let row = 0; row < 5; row += 1) {
      const y = 186 + row * 58;
      ctx.beginPath();
      for (let x = 0; x <= VIEW.width; x += 16) {
        const yy = y + Math.sin(x * 0.012 + t * (1.1 + row * 0.22) + row * 2) * 4;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
  }

  function drawIslet(state, light) {
    const t = state.timeSurvived;
    // Wet sand ring where the waves wash.
    ctx.fillStyle = mix('#5e4a33', '#e8c98f', light);
    ctx.beginPath();
    ctx.ellipse(ISLET.cx, ISLET.cy, ISLET.rx, ISLET.ry, 0, 0, 6.29);
    ctx.fill();
    // Foam kissing the sand, animated.
    ctx.strokeStyle = `rgba(255,255,255,${0.35 + light * 0.25})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(ISLET.cx, ISLET.cy, ISLET.rx - 6 + Math.sin(t * 1.4) * 4, ISLET.ry - 4, 0, 0.15, Math.PI - 0.15);
    ctx.stroke();
    // Grass heart of the islet.
    ctx.fillStyle = mix('#1d4a2a', '#69b578', light);
    ctx.beginPath();
    ctx.ellipse(GRASS.cx, GRASS.cy, GRASS.rx, GRASS.ry, 0, 0, 6.29);
    ctx.fill();
    // Grass tufts.
    ctx.strokeStyle = mix('#143620', '#4d9a5c', light);
    ctx.lineWidth = 2;
    for (let i = 0; i < 26; i += 1) {
      const x = 260 + ((i * 137) % 760);
      const y = 268 + ((i * 61) % 120);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 3, y - 8);
      ctx.moveTo(x + 3, y);
      ctx.lineTo(x + 5, y - 9);
      ctx.stroke();
    }
    // The high rock the lighthouse stands on.
    ctx.fillStyle = mix('#3a3f4a', '#8d99ae', light);
    ctx.beginPath();
    ctx.ellipse(HIGH_ROCK.cx, HIGH_ROCK.cy, HIGH_ROCK.rx, HIGH_ROCK.ry, 0, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = mix('#2c3038', '#6c7a8d', light);
    ctx.beginPath();
    ctx.ellipse(HIGH_ROCK.cx - 20, HIGH_ROCK.cy - 12, 90, 34, 0, 0, 6.29);
    ctx.fill();
    // Fishing shallows: pale water, jumping fish.
    ctx.fillStyle = mix('#0d2f45', '#7fe3d0', light);
    ctx.beginPath();
    ctx.ellipse(SHALLOWS.x, SHALLOWS.y, SHALLOWS.rx, SHALLOWS.ry, 0, 0, 6.29);
    ctx.fill();
    const fish = state.nodes.filter((n) => n.kind === 'ikan' && n.amount > 0);
    fish.forEach((node, i) => {
      const jump = Math.sin(t * 2 + i * 2.4);
      if (jump > 0.86) {
        ctx.save();
        ctx.translate(node.x, node.y - 14 - jump * 8);
        ctx.rotate(-0.5);
        drawIcon('ikan', 0, 0, 16);
        ctx.restore();
      } else {
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.beginPath();
        ctx.ellipse(node.x, node.y, 14, 4, 0, 0, 6.29);
        ctx.stroke();
      }
    });
    drawLighthouse(state, light);
  }

  function drawLighthouse(state, light) {
    const { x, y, topY } = LIGHTHOUSE;
    // Tower: white bands, red top, on the rock.
    ctx.fillStyle = mix('#c9cede', '#f8f9fa', light);
    ctx.beginPath();
    ctx.moveTo(x - 26, y);
    ctx.lineTo(x - 15, topY + 26);
    ctx.lineTo(x + 15, topY + 26);
    ctx.lineTo(x + 26, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = mix('#7d2e35', '#d62828', light);
    ctx.fillRect(x - 19, y - 34, 38, 12);
    ctx.fillRect(x - 16, topY + 44, 32, 10);
    // Lamp room: glass that glows when the lamp is lit.
    const lampOn = state.lamp.lit;
    ctx.fillStyle = '#2b2d42';
    ctx.fillRect(x - 17, topY + 6, 34, 20);
    ctx.fillStyle = lampOn ? '#ffe66d' : mix('#3a3f4a', '#8d99ae', light);
    ctx.fillRect(x - 13, topY + 9, 26, 14);
    if (lampOn) {
      ctx.fillStyle = 'rgba(255,230,109,0.35)';
      ctx.beginPath();
      ctx.arc(x, topY + 16, 26, 0, 6.29);
      ctx.fill();
    }
    ctx.fillStyle = mix('#7d2e35', '#d62828', light);
    ctx.beginPath();
    ctx.moveTo(x - 20, topY + 6);
    ctx.lineTo(x, topY - 8);
    ctx.lineTo(x + 20, topY + 6);
    ctx.closePath();
    ctx.fill();
    // Door and tiny window.
    ctx.fillStyle = '#2b2d42';
    ctx.fillRect(x - 7, y - 22, 14, 22);
  }

  function drawNodes(state, light) {
    for (const node of state.nodes) {
      if (node.amount <= 0) continue;
      if (node.kind === 'kayu') {
        ctx.save();
        ctx.translate(node.x, node.y);
        ctx.rotate(-0.12);
        ctx.fillStyle = mix('#6b4a2a', '#b08954', light);
        ctx.fillRect(-26, -7, 52, 14);
        ctx.fillStyle = mix('#4a2f1a', '#8a6a3e', light);
        ctx.beginPath();
        ctx.arc(-26, 0, 7, 0, 6.29);
        ctx.fill();
        ctx.restore();
      } else if (node.kind === 'kelapa') {
        drawPalm(node.x, node.y, light, node.amount);
      } else if (node.kind === 'batu') {
        ctx.fillStyle = mix('#4a4f58', '#8d99ae', light);
        ctx.beginPath();
        ctx.moveTo(node.x - 18, node.y + 8);
        ctx.lineTo(node.x - 10, node.y - 12);
        ctx.lineTo(node.x + 8, node.y - 14);
        ctx.lineTo(node.x + 18, node.y + 8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = mix('#33373f', '#6c7a8d', light);
        ctx.beginPath();
        ctx.moveTo(node.x - 10, node.y - 12);
        ctx.lineTo(node.x + 8, node.y - 14);
        ctx.lineTo(node.x + 2, node.y - 2);
        ctx.closePath();
        ctx.fill();
      } else if (node.kind === 'tali') {
        // Pandan clump: spiky leaves with fibre to pull.
        ctx.strokeStyle = mix('#1d4a2a', '#52b788', light);
        ctx.lineWidth = 4;
        for (let i = -2; i <= 2; i += 1) {
          ctx.beginPath();
          ctx.moveTo(node.x, node.y + 6);
          ctx.quadraticCurveTo(node.x + i * 8, node.y - 14, node.x + i * 14, node.y - 22 - Math.abs(i) * -4);
          ctx.stroke();
        }
      }
    }
  }

  function drawPalm(x, y, light, coconuts) {
    ctx.strokeStyle = mix('#5e4126', '#8a6a3e', light);
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(x, y + 8);
    ctx.quadraticCurveTo(x + 8, y - 34, x + 22, y - 62);
    ctx.stroke();
    ctx.strokeStyle = mix('#1d4a2a', '#52b788', light);
    ctx.lineWidth = 5;
    const topX = x + 22;
    const topY = y - 62;
    for (let i = 0; i < 6; i += 1) {
      const a = (-0.15 - i * 0.52) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(topX + Math.cos(a) * 26, topY + Math.sin(a) * 16 - 8, topX + Math.cos(a) * 44, topY + Math.sin(a) * 26 + 10);
      ctx.stroke();
    }
    if (coconuts > 0) {
      ctx.fillStyle = mix('#3f5a26', '#7fb069', light);
      ctx.beginPath();
      ctx.arc(topX - 6, topY + 8, 7, 0, 6.29);
      ctx.arc(topX + 6, topY + 10, 7, 0, 6.29);
      ctx.fill();
    }
  }

  function drawBuildings(state, light) {
    const t = state.timeSurvived;
    // Campfire pit: stone ring, logs, flames, glow.
    const f = CAMPFIRE;
    ctx.fillStyle = mix('#4a4f58', '#8d99ae', light);
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * 6.283;
      ctx.beginPath();
      ctx.arc(f.x + Math.cos(a) * 20, f.y + Math.sin(a) * 8, 5, 0, 6.29);
      ctx.fill();
    }
    if (state.built.campfire) {
      ctx.strokeStyle = mix('#4a2f1a', '#8a6a3e', light);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(f.x - 14, f.y + 4);
      ctx.lineTo(f.x + 14, f.y - 4);
      ctx.moveTo(f.x + 14, f.y + 4);
      ctx.lineTo(f.x - 14, f.y - 4);
      ctx.stroke();
      const fl = 1 + Math.sin(t * 9) * 0.12 + Math.sin(t * 23) * 0.06;
      drawFlame(f.x, f.y - 8, 16 * fl, '#ff9f1c', '#ff5714');
      drawFlame(f.x, f.y - 6, 9 * fl, '#ffe66d', '#ff9f1c');
      ctx.fillStyle = 'rgba(255,159,28,0.20)';
      ctx.beginPath();
      ctx.arc(f.x, f.y - 6, 46 + Math.sin(t * 7) * 4, 0, 6.29);
      ctx.fill();
    } else {
      ctx.strokeStyle = mix('#5e4a33', '#e8c98f', light);
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.ellipse(f.x, f.y, 24, 10, 0, 0, 6.29);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Pondok (shelter): thatch roof on posts; half-built shows the bare frame.
    const s = { x: 838, y: 306 };
    const prog = state.built.shelter ? 1 : state.built.shelterProgress;
    if (prog > 0) {
      ctx.strokeStyle = mix('#5e4126', '#8a6a3e', light);
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(s.x - 34, s.y + 18);
      ctx.lineTo(s.x - 34, s.y - 22);
      ctx.moveTo(s.x + 34, s.y + 18);
      ctx.lineTo(s.x + 34, s.y - 22);
      ctx.stroke();
      if (prog >= 1) {
        ctx.fillStyle = mix('#6b4a2a', '#c9a227', light);
        ctx.beginPath();
        ctx.moveTo(s.x - 52, s.y - 18);
        ctx.lineTo(s.x, s.y - 58);
        ctx.lineTo(s.x + 52, s.y - 18);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = mix('#4a2f1a', '#8a6a3e', light);
        ctx.lineWidth = 2;
        for (let i = -2; i <= 2; i += 1) {
          ctx.beginPath();
          ctx.moveTo(s.x + i * 16, s.y - 18 - Math.abs(i) * -8);
          ctx.lineTo(s.x + i * 12, s.y - 44);
          ctx.stroke();
        }
        ctx.fillStyle = mix('#7a5a34', '#b08954', light);
        ctx.fillRect(s.x - 34, s.y - 20, 68, 38);
        ctx.fillStyle = '#2b2d42';
        ctx.fillRect(s.x - 9, s.y - 2, 18, 20);
      } else {
        // Half-built: roof beams only, no thatch yet.
        ctx.strokeStyle = mix('#6b4a2a', '#c9a227', light);
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(s.x - 52, s.y - 18);
        ctx.lineTo(s.x, s.y - 58);
        ctx.lineTo(s.x + 52, s.y - 18);
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('PONDOK 50%', s.x, s.y - 68);
      }
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(s.x - 40, s.y - 56, 80, 76);
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PONDOK', s.x, s.y - 62);
    }
  }

  function drawFlame(x, y, r, c1, c2) {
    ctx.fillStyle = c1;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x + r * 0.7, y - r * 0.2, x + r * 0.35, y + r * 0.4);
    ctx.quadraticCurveTo(x, y + r * 0.7, x - r * 0.35, y + r * 0.4);
    ctx.quadraticCurveTo(x - r * 0.7, y - r * 0.2, x, y - r);
    ctx.fill();
    ctx.fillStyle = c2;
    ctx.beginPath();
    ctx.moveTo(x, y - r * 0.6);
    ctx.quadraticCurveTo(x + r * 0.4, y, x, y + r * 0.35);
    ctx.quadraticCurveTo(x - r * 0.4, y, x, y - r * 0.6);
    ctx.fill();
  }

  function drawBoars(state, light) {
    for (const boar of state.boars) {
      const bob = Math.sin(boar.bob) * 2;
      const d = boar.dir;
      ctx.save();
      ctx.translate(boar.x, boar.y + bob * 0.4);
      ctx.scale(d, 1);
      // Legs.
      ctx.strokeStyle = '#3e2723';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-16, 2);
      ctx.lineTo(-16, 14);
      ctx.moveTo(14, 2);
      ctx.lineTo(14, 14);
      ctx.stroke();
      // Body: dark bristly boar.
      ctx.fillStyle = mix('#2e1d18', '#5d4037', light);
      ctx.beginPath();
      ctx.ellipse(0, -6, 30, 16, 0, 0, 6.29);
      ctx.fill();
      // Bristle ridge.
      ctx.fillStyle = mix('#1c100c', '#3e2723', light);
      ctx.beginPath();
      ctx.moveTo(-28, -14);
      ctx.lineTo(-18, -26);
      ctx.lineTo(-8, -18);
      ctx.lineTo(2, -26);
      ctx.lineTo(12, -18);
      ctx.lineTo(22, -24);
      ctx.lineTo(28, -12);
      ctx.closePath();
      ctx.fill();
      // Head, snout, tusks.
      ctx.fillStyle = mix('#2e1d18', '#5d4037', light);
      ctx.beginPath();
      ctx.ellipse(28, -10, 14, 10, 0, 0, 6.29);
      ctx.fill();
      ctx.fillStyle = mix('#4a2f28', '#8d6e63', light);
      ctx.beginPath();
      ctx.ellipse(40, -8, 7, 5, 0, 0, 6.29);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(34, -4);
      ctx.quadraticCurveTo(40, 2, 44, -2);
      ctx.quadraticCurveTo(40, 0, 36, -6);
      ctx.fill();
      // Angry eye.
      ctx.fillStyle = '#ff5252';
      ctx.beginPath();
      ctx.arc(30, -14, 2.6, 0, 6.29);
      ctx.fill();
      // Ear.
      ctx.fillStyle = mix('#2e1d18', '#5d4037', light);
      ctx.beginPath();
      ctx.moveTo(18, -20);
      ctx.lineTo(22, -30);
      ctx.lineTo(28, -20);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      // Telegraph: red "!" and pawing dust while it readies a charge.
      if (boar.mode === 'telegraph') {
        ctx.fillStyle = '#ff5252';
        ctx.font = 'bold 30px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!', boar.x, boar.y - 44);
        ctx.fillStyle = 'rgba(200,180,140,0.7)';
        ctx.beginPath();
        ctx.arc(boar.x + d * 34, boar.y + 12, 5 + Math.sin(state.timeSurvived * 20) * 2, 0, 6.29);
        ctx.fill();
      }
      // Name tag so the threat reads even when small.
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(boar.x - 42, boar.y - 62, 84, 16);
      ctx.fillStyle = '#ffb3b3';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BABI HUTAN', boar.x, boar.y - 50);
    }
  }

  function drawPlayer(state, light) {
    const p = state.player;
    const bob = p.moving ? Math.sin(state.timeSurvived * 12) * 2 : Math.sin(state.timeSurvived * 2.5) * 1;
    const t = state.timeSurvived;
    ctx.save();
    ctx.translate(p.x, p.y + bob * 0.4);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 14 - bob * 0.4, 18, 5, 0, 0, 6.29);
    ctx.fill();
    // Boots and legs.
    ctx.fillStyle = '#2b2d42';
    ctx.fillRect(-9, 2, 7, 12);
    ctx.fillRect(2, 2, 7, 12);
    // Yellow raincoat: Darma's unmistakable silhouette.
    ctx.fillStyle = mix('#b8860b', '#ffd60a', light);
    ctx.beginPath();
    ctx.moveTo(-13, 12);
    ctx.lineTo(-11, -16);
    ctx.quadraticCurveTo(0, -22, 11, -16);
    ctx.lineTo(13, 12);
    ctx.quadraticCurveTo(0, 17, -13, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = mix('#8a6508', '#eab308', light);
    ctx.fillRect(-13, -4, 26, 4);
    // Arm + lantern (left hand).
    ctx.strokeStyle = mix('#b8860b', '#ffd60a', light);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-10, -10);
    ctx.lineTo(-20, 2);
    ctx.stroke();
    ctx.fillStyle = '#2b2d42';
    ctx.fillRect(-26, -2, 10, 14);
    ctx.fillStyle = '#ffe66d';
    ctx.fillRect(-24, 1, 6, 8);
    ctx.fillStyle = 'rgba(255,230,109,0.30)';
    ctx.beginPath();
    ctx.arc(-21, 5, 16 + Math.sin(t * 5) * 2, 0, 6.29);
    ctx.fill();
    // Torch arm (right hand) when raised.
    if (p.torchUp || state.flashT > 0) {
      ctx.strokeStyle = mix('#b8860b', '#ffd60a', light);
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(10, -10);
      ctx.lineTo(24, -26);
      ctx.stroke();
      ctx.strokeStyle = '#6b4a2a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(24, -26);
      ctx.lineTo(30, -36);
      ctx.stroke();
      drawFlame(31, -38, 11, '#ff9f1c', '#ffe66d');
      ctx.fillStyle = 'rgba(255,200,80,0.30)';
      ctx.beginPath();
      ctx.arc(31, -36, 34 + Math.sin(t * 8) * 4, 0, 6.29);
      ctx.fill();
    }
    // Head + wide-brim hat.
    ctx.fillStyle = mix('#8a5a3b', '#f1c27d', light);
    ctx.beginPath();
    ctx.arc(0, -26, 9, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = mix('#8a6508', '#eab308', light);
    ctx.beginPath();
    ctx.ellipse(0, -30, 17, 5, 0, 0, 6.29);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -32, 9, Math.PI, 0);
    ctx.fill();
    // Face direction.
    ctx.fillStyle = '#2b2d42';
    ctx.beginPath();
    ctx.arc(p.dir * 4, -26, 1.6, 0, 6.29);
    ctx.fill();
    ctx.restore();
    // Gather progress ring.
    if (p.gatherNode && p.gatherT > 0) {
      const frac = p.gatherT / 0.55;
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 52, 14, 0, 6.29);
      ctx.stroke();
      ctx.strokeStyle = '#ffd60a';
      ctx.beginPath();
      ctx.arc(p.x, p.y - 52, 14, -Math.PI / 2, -Math.PI / 2 + frac * 6.283);
      ctx.stroke();
    }
    // Gather prompt.
    const node = nearestNode(state);
    if (node && !p.gatherNode) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      const label = `E — Kumpulkan ${ITEMS[node.kind].name}`;
      ctx.font = 'bold 15px sans-serif';
      const w = ctx.measureText(label).width + 18;
      ctx.fillRect(p.x - w / 2, p.y - 78, w, 24);
      ctx.fillStyle = '#ffe66d';
      ctx.textAlign = 'center';
      ctx.fillText(label, p.x, p.y - 61);
    }
  }

  function drawStorm(state, light) {
    const storm = state.storm;
    if (!storm.active) return;
    const t = state.timeSurvived;
    // Dark storm clouds rolling in.
    ctx.fillStyle = 'rgba(10,16,32,0.55)';
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.ellipse(140 + i * 260, 34 + Math.sin(t + i) * 4, 150, 26, 0, 0, 6.29);
      ctx.fill();
    }
    if (storm.phase === 'warn') {
      ctx.fillStyle = '#ff5252';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('! OMBAK BADAI !', VIEW.width / 2, 150);
      ctx.font = 'bold 17px sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText('Naik ke batu tinggi — jangan di pantai!', VIEW.width / 2, 176);
    } else if (storm.phase === 'crash') {
      // The wave itself: a white-capped wall sweeping up the beach.
      const prog = 1 - storm.timer / 1.6;
      const top = 480 - prog * 130;
      ctx.fillStyle = mix('#0f3550', '#2ec4b6', light);
      ctx.beginPath();
      ctx.moveTo(0, 480);
      ctx.lineTo(0, top + 30);
      for (let x = 0; x <= VIEW.width; x += 24) {
        ctx.lineTo(x, top + Math.sin(x * 0.02 + t * 9) * 12);
      }
      ctx.lineTo(VIEW.width, 480);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.moveTo(0, top + 34);
      for (let x = 0; x <= VIEW.width; x += 24) {
        ctx.lineTo(x, top + Math.sin(x * 0.02 + t * 9) * 12);
      }
      ctx.lineTo(VIEW.width, top + 52);
      ctx.lineTo(0, top + 52);
      ctx.closePath();
      ctx.fill();
      // Spray.
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      for (let i = 0; i < 30; i += 1) {
        const x = (i * 97 + 31) % VIEW.width;
        const y = top + 6 + ((i * 53) % 40);
        ctx.beginPath();
        ctx.arc(x, y, 2 + (i % 3), 0, 6.29);
        ctx.fill();
      }
      // Rain streaks.
      ctx.strokeStyle = 'rgba(200,220,255,0.5)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 40; i += 1) {
        const x = (i * 173 + t * 220) % VIEW.width;
        const y = (i * 89 + t * 300) % 300;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 6, y + 16);
        ctx.stroke();
      }
    }
  }

  function drawNight(state, light) {
    const dark = darkness(state);
    if (dark <= 0) return;
    ctx.fillStyle = `rgba(5,10,32,${dark})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Light pools: campfire, lantern, torch, lamp beam.
    ctx.globalCompositeOperation = 'lighter';
    const t = state.timeSurvived;
    if (state.built.campfire) {
      const g = ctx.createRadialGradient(CAMPFIRE.x, CAMPFIRE.y - 8, 8, CAMPFIRE.x, CAMPFIRE.y - 8, 120);
      g.addColorStop(0, 'rgba(255,159,28,0.55)');
      g.addColorStop(1, 'rgba(255,159,28,0)');
      ctx.fillStyle = g;
      ctx.fillRect(CAMPFIRE.x - 120, CAMPFIRE.y - 128, 240, 240);
    }
    const p = state.player;
    const lg = ctx.createRadialGradient(p.x - 21, p.y + 5, 4, p.x - 21, p.y + 5, 70);
    lg.addColorStop(0, 'rgba(255,230,109,0.45)');
    lg.addColorStop(1, 'rgba(255,230,109,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(p.x - 91, p.y - 65, 140, 140);
    if (state.flashT > 0) {
      const fg = ctx.createRadialGradient(p.x + 31, p.y - 36, 4, p.x + 31, p.y - 36, 110);
      fg.addColorStop(0, 'rgba(255,220,120,0.5)');
      fg.addColorStop(1, 'rgba(255,220,120,0)');
      ctx.fillStyle = fg;
      ctx.fillRect(p.x - 79, p.y - 146, 220, 220);
    }
    // The lighthouse beam: a sweeping cone of warm light.
    if (state.lamp.lit) {
      const angle = (t * 0.55) % (Math.PI * 2);
      const bx = LIGHTHOUSE.x;
      const by = LIGHTHOUSE.topY + 16;
      const len = 720;
      const spread = 0.20;
      const grad = ctx.createLinearGradient(bx, by, bx + Math.cos(angle) * len, by + Math.sin(angle) * len);
      grad.addColorStop(0, 'rgba(255,230,140,0.55)');
      grad.addColorStop(1, 'rgba(255,230,140,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.arc(bx, by, len, angle - spread, angle + spread);
      ctx.closePath();
      ctx.fill();
      // A faint counter-beam the other way, as real lighthouses sweep.
      ctx.fillStyle = 'rgba(255,230,140,0.10)';
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.arc(bx, by, len, angle + Math.PI - spread, angle + Math.PI + spread);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // ---- HUD ----

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(8,14,30,0.72)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  function bar(x, y, w, h, frac, fill, label, value) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 6);
    ctx.fill();
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, Math.max(6, (w - 4) * clamp(frac, 0, 1)), h - 4, 4);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x, y - 5);
    ctx.textAlign = 'right';
    ctx.fillText(String(value), x + w, y - 5);
  }

  function drawHUD(state, screen) {
    if (screen === SCREEN_TITLE) return;
    // Top-left: health + hunger. Title on its own line, bars below with room.
    panel(10, 8, 300, 92);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('DARMA · PENJAGA MERCUSUAR', 22, 24);
    bar(22, 44, 220, 16, state.health / 100, '#e63946', 'KESEHATAN', Math.ceil(state.health));
    bar(22, 72, 220, 16, state.hunger / 100, '#f4a261', 'LAPAR', Math.ceil(state.hunger));
    // Top-centre: day counter + day/night clock.
    panel(500, 8, 280, 92);
    ctx.fillStyle = '#ffe66d';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`HARI ${Math.min(state.day, DAYS_TO_WIN)} / ${DAYS_TO_WIN}`, 640, 40);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(isDay(state) ? '☀ SIANG' : '☾ MALAM', 640, 62);
    const prog = phaseProgress(state);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(520, 74, 240, 8);
    ctx.fillStyle = isDay(state) ? '#ffd94d' : '#9db8e8';
    ctx.fillRect(520, 74, 240 * prog, 8);
    // Top-right: lamp + objective.
    panel(970, 8, 300, 92);
    ctx.fillStyle = state.lamp.lit ? '#80ed99' : '#ff6b6b';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(state.lamp.lit ? '● LAMPU MENYALA' : '● LAMPU PADAM', 984, 36);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('Bertahan 5 hari · Jaga lampu tetap menyala', 984, 60);
    ctx.fillText(`Dikumpulkan: ${state.gathered} · Dibangun: ${state.builtCount}`, 984, 80);
    // Bottom: 6-slot inventory.
    const slot = 58;
    const gap = 8;
    const total = 6 * slot + 5 * gap;
    const x0 = (VIEW.width - total) / 2;
    const y0 = VIEW.height - slot - 10;
    panel(x0 - 10, y0 - 26, total + 20, slot + 36);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TAS — E kumpul · Q bangun · F makan · Spasi obor', VIEW.width / 2, y0 - 10);
    INVENTORY_ORDER.forEach((key, i) => {
      const x = x0 + i * (slot + gap);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.roundRect(x, y0, slot, slot, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      drawIcon(key, x + slot / 2, y0 + slot / 2 - 4, 26);
      const count = state.inv[key] ?? 0;
      ctx.fillStyle = count > 0 ? '#ffe66d' : 'rgba(255,255,255,0.5)';
      ctx.font = 'bold 17px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(String(count), x + slot - 5, y0 + slot - 6);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(key.toUpperCase(), x + 4, y0 + 13);
    });
  }

  /** The six item icons, drawn in code (shared by HUD and world). */
  function drawIcon(kind, x, y, size) {
    const s = size / 26;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    if (kind === 'kayu') {
      ctx.fillStyle = '#b08954';
      ctx.fillRect(-13, -5, 26, 10);
      ctx.fillStyle = '#8a6a3e';
      ctx.beginPath();
      ctx.arc(-13, 0, 5, 0, 6.29);
      ctx.fill();
      ctx.strokeStyle = '#6b4a2a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-4, -5);
      ctx.lineTo(-4, 5);
      ctx.moveTo(4, -5);
      ctx.lineTo(4, 5);
      ctx.stroke();
    } else if (kind === 'kelapa') {
      ctx.fillStyle = '#7fb069';
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, 6.29);
      ctx.fill();
      ctx.fillStyle = '#5a8a44';
      ctx.beginPath();
      ctx.arc(-4, -4, 4, 0, 6.29);
      ctx.fill();
      ctx.fillStyle = '#f1faee';
      ctx.beginPath();
      ctx.arc(4, -5, 3, 0, 6.29);
      ctx.fill();
    } else if (kind === 'ikan') {
      ctx.fillStyle = '#5aa9e6';
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 6, 0, 0, 6.29);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(-17, -6);
      ctx.lineTo(-17, 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1d3557';
      ctx.beginPath();
      ctx.arc(7, -1, 1.8, 0, 6.29);
      ctx.fill();
    } else if (kind === 'batu') {
      ctx.fillStyle = '#8d99ae';
      ctx.beginPath();
      ctx.moveTo(-11, 8);
      ctx.lineTo(-6, -8);
      ctx.lineTo(6, -10);
      ctx.lineTo(12, 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#6c7a8d';
      ctx.beginPath();
      ctx.moveTo(-6, -8);
      ctx.lineTo(6, -10);
      ctx.lineTo(2, 0);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'tali') {
      ctx.strokeStyle = '#e9c46a';
      ctx.lineWidth = 3;
      for (let r = 3; r <= 11; r += 4) {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, 6.29);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.quadraticCurveTo(16, -8, 12, -12);
      ctx.stroke();
    } else if (kind === 'obor') {
      ctx.strokeStyle = '#6b4a2a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-4, 12);
      ctx.lineTo(4, -6);
      ctx.stroke();
      drawFlame(5, -10, 8, '#ff9f1c', '#ffe66d');
    }
    ctx.restore();
  }

  function drawBuildMenu(state) {
    panel(880, 108, 380, 300);
    ctx.fillStyle = '#ffe66d';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('BANGUN (Q untuk tutup)', 900, 124);
    RECIPES.forEach((recipe, i) => {
      const y = 140 + i * 60;
      const selected = state.menuIndex === i;
      const check = canBuild(state, recipe);
      ctx.fillStyle = selected ? 'rgba(255,230,109,0.22)' : 'rgba(255,255,255,0.06)';
      ctx.beginPath();
      ctx.roundRect(892, y, 356, 52, 8);
      ctx.fill();
      ctx.fillStyle = check.ok ? '#fff' : '#9aa0a6';
      ctx.font = 'bold 17px sans-serif';
      ctx.fillText(`${selected ? '▶ ' : ''}${recipe.name}`, 904, y + 20);
      ctx.fillStyle = '#cfd8dc';
      ctx.font = '13px sans-serif';
      ctx.fillText(recipe.desc, 904, y + 38);
      ctx.fillStyle = check.ok ? '#80ed99' : '#ff8fa3';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(check.ok ? costText(recipe) : `✕ ${costText(recipe)}`, 1236, y + 20);
      ctx.textAlign = 'left';
    });
    ctx.fillStyle = '#fff';
    ctx.font = '13px sans-serif';
    ctx.fillText('↑↓ pilih · E bangun · Q tutup', 900, 384);
  }

  function drawMessage(state) {
    ctx.font = 'bold 18px sans-serif';
    const w = ctx.measureText(state.message).width + 30;
    panel((VIEW.width - w) / 2, 108, w, 34);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText(state.message, VIEW.width / 2, 131);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(5,10,32,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffe66d';
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MERCUSUAR TERAKHIR', VIEW.width / 2, 150);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('Darma, penjaga mercusuar — bertahan 5 hari di Pulau Karang', VIEW.width / 2, 188);
    ctx.font = '17px sans-serif';
    ctx.fillText('Siang: kumpulkan kayu, kelapa, ikan dan batu. Bangun pondok, api unggun, jaga lampu.', VIEW.width / 2, 224);
    ctx.fillText('Malam: babi hutan mengintai dan ombak badai menghantam pantai. Usir babi dengan obor.', VIEW.width / 2, 248);
    ctx.fillStyle = '#80ed99';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('WASD / panah gerak · E kumpul · Q bangun · F makan · Spasi obor · P jeda', VIEW.width / 2, 292);
    ctx.fillStyle = '#ffe66d';
    ctx.font = 'bold 24px sans-serif';
    const blink = Math.sin(state.timeSurvived * 4) > -0.2;
    if (blink) ctx.fillText('Tekan SPASI untuk mulai', VIEW.width / 2, 340);
    if (best > 0) {
      ctx.fillStyle = '#fff';
      ctx.font = '16px sans-serif';
      ctx.fillText(`Rekor: bertahan ${best} hari`, VIEW.width / 2, 372);
    }
  }

  function drawPause() {
    ctx.fillStyle = 'rgba(5,10,32,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('JEDA', VIEW.width / 2, 220);
    ctx.font = '18px sans-serif';
    ctx.fillText('Tekan P atau Spasi untuk lanjut', VIEW.width / 2, 258);
  }

  function drawOver(state) {
    ctx.fillStyle = 'rgba(20,4,8,0.68)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ff6b6b';
    ctx.font = 'bold 48px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DARMA TAK BERTAHAN', VIEW.width / 2, 200);
    ctx.fillStyle = '#fff';
    ctx.font = '20px sans-serif';
    ctx.fillText(`Bertahan sampai hari ${state.day} dari ${DAYS_TO_WIN} · Dikumpulkan ${state.gathered} · Dibangun ${state.builtCount}`, VIEW.width / 2, 244);
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Tekan SPASI untuk mencoba lagi', VIEW.width / 2, 292);
  }

  function drawWin(state) {
    ctx.fillStyle = 'rgba(4,20,10,0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#80ed99';
    ctx.font = 'bold 48px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DARMA BERTAHAN 5 HARI!', VIEW.width / 2, 200);
    ctx.fillStyle = '#fff';
    ctx.font = '20px sans-serif';
    ctx.fillText(`Lampu tetap menyala · Dikumpulkan ${state.gathered} · Dibangun ${state.builtCount} · Ikan ${state.fishCaught}`, VIEW.width / 2, 244);
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Pulau Karang aman. Tekan SPASI untuk main lagi.', VIEW.width / 2, 292);
  }

  return { draw };
}
