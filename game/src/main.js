// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, play, paused,
// game over and win.
//
// ?seed=N fixes the random pattern. ?shot=night|day|build|storm (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DAY, EVENT_HIT, EVENT_OVER, EVENT_WIN, isDay, say } from './world.js';
import {
  ACTION_BUILD, ACTION_CONFIRM, ACTION_EAT, ACTION_FLASH, ACTION_GATHER,
  ACTION_MENU_DOWN, ACTION_MENU_UP, ACTION_PAUSE, createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';
import { eatFood, gatherTick, raiseTorch } from './player.js';
import { RECIPES, build, canBuild } from './craft.js';

const MAX_FRAME = 0.25;
const BEST_KEY_FALLBACK = 'mercusuar-terakhir-best';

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
    return Number.parseInt(window.localStorage.getItem(BEST_KEY_FALLBACK) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY_FALLBACK, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, 0);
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
  let wasDay = true;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    wasDay = true;
    screen = SCREEN_PLAY;
    audio.ensure();
    audio.startCrackle();
    announce('Playing. Survive 5 days on Pulau Karang.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.day > best) {
      best = world.state.day;
      saveBest(best);
    }
    if (won) audio.win();
    else audio.lose();
    announce(won ? 'You survived 5 days!' : `Game over on day ${world.state.day}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) {
      if (actions & ACTION_CONFIRM) startGame();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    // SCREEN_PLAY
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (world.state.menuOpen) {
      if (actions & ACTION_BUILD) world.state.menuOpen = false;
      if (actions & ACTION_MENU_UP) {
        world.state.menuIndex = (world.state.menuIndex + RECIPES.length - 1) % RECIPES.length;
      }
      if (actions & ACTION_MENU_DOWN) {
        world.state.menuIndex = (world.state.menuIndex + 1) % RECIPES.length;
      }
      if (actions & (ACTION_GATHER | ACTION_CONFIRM)) {
        const recipe = RECIPES[world.state.menuIndex];
        if (build(world.state, recipe)) audio.thunk();
      }
      return;
    }
    if (actions & ACTION_BUILD) {
      world.state.menuOpen = true;
      return;
    }
    if (actions & ACTION_EAT) {
      const ate = eatFood(world.state);
      if (ate) audio.eat();
    }
    if (actions & ACTION_FLASH) {
      if (raiseTorch(world.state)) audio.flash();
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { x: 0, y: 0 }, true);
      return;
    }
    const holdingGather = input.held('KeyE');
    gatherTick(world.state, STEP, holdingGather);
    const events = world.step(STEP, input.direction(), false);
    const nowDay = isDay(world.state);
    if (nowDay !== wasDay) {
      audio.setDay(nowDay);
      if (nowDay) audio.gull();
      else audio.snort();
      wasDay = nowDay;
    }
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_DAY) audio.gull();
    if (events & EVENT_OVER) endGame(false);
    else if (events & EVENT_WIN) endGame(true);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Mercusuar Terakhir. Press Space to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
