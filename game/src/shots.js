// The screenshot scenes behind ?shot=night|day|build|storm. Each one stages a real
// game state — the same state the loop plays, the same renderer — with a fixed seed,
// so the frame is what a real game looks like and always comes out the same.
import { CAMPFIRE } from './config.js';
import { isDay } from './world.js';

/**
 * Stage `world` for the named scene and return the screen to draw over it.
 * night: Darma by the campfire under the sweeping beam, boar at the edge of the light.
 * day: gathering driftwood on a bright morning, lamp being repaired.
 * build: the build menu open, campfire lit, pondok half-built, bag full of materials.
 * storm: a storm wave breaking over the beach while a boar charges, torch raised.
 */
export function stageShot(name, world) {
  const state = world.state;
  world.reset();
  const s = world.state;

  if (name === 'day') {
    s.day = 2;
    s.time = 0.15;
    s.player.x = 252;
    s.player.y = 402;
    s.player.dir = 1;
    s.player.gatherT = 0.35;
    s.player.gatherNode = s.nodes.find((n) => n.kind === 'kayu' && n.x === 252);
    s.inv = { kayu: 3, kelapa: 2, ikan: 1, batu: 2, tali: 1, obor: 1 };
    s.gathered = 9;
    s.builtCount = 0;
    s.lamp.condition = 64;
    s.health = 96;
    s.hunger = 88;
    return { screen: 'play' };
  }

  if (name === 'build') {
    s.day = 2;
    s.time = 0.40;
    s.player.x = 560;
    s.player.y = 386;
    s.player.dir = 1;
    s.built.campfire = true;
    s.built.shelterProgress = 0.5;
    s.menuOpen = true;
    s.menuIndex = 1;
    s.inv = { kayu: 6, kelapa: 4, ikan: 2, batu: 5, tali: 2, obor: 1 };
    s.gathered = 14;
    s.builtCount = 1;
    s.health = 92;
    s.hunger = 76;
    return { screen: 'play' };
  }

  if (name === 'storm') {
    s.day = 3;
    s.time = 0.68;
    s.player.x = 560;
    s.player.y = 368;
    s.player.dir = 1;
    s.player.torchUp = true;
    s.flashT = 0.9;
    s.built.campfire = true;
    s.built.shelter = true;
    s.built.shelterProgress = 1;
    s.storm = { active: true, phase: 'crash', timer: 0.35, warned: true };
    s.shake = 0.7;
    s.boars = [{
      x: 920, y: 360, mode: 'charge', modeT: 0.4, cooldown: 0,
      stolen: 0, dir: -1, bob: 1.2,
    }];
    s.inv = { kayu: 2, kelapa: 1, ikan: 0, batu: 3, tali: 0, obor: 2 };
    s.gathered = 22;
    s.builtCount = 2;
    s.health = 58;
    s.hunger = 41;
    s.message = 'OMBAK BADAI! Babi hutan menyerang!';
    s.messageTimer = 3;
    return { screen: 'play' };
  }

  // Default: night, the cover.
  s.day = 1;
  s.time = 0.70;
  s.player.x = CAMPFIRE.x - 50;
  s.player.y = CAMPFIRE.y;
  s.player.dir = 1;
  s.player.torchUp = false;
  s.built.campfire = true;
  s.built.shelter = true;
  s.built.shelterProgress = 1;
  s.lamp.lit = true;
  s.lamp.condition = 88;
  s.boars = [{
    x: 712, y: 348, mode: 'stalk', modeT: 1.2, cooldown: 0,
    stolen: 0, dir: 1, bob: 0.6,
  }];
  s.inv = { kayu: 4, kelapa: 2, ikan: 1, batu: 3, tali: 1, obor: 1 };
  s.gathered = 11;
  s.builtCount = 2;
  s.health = 82;
  s.hunger = 64;
  s.message = 'Malam tiba. Lampu menyala — jaga apimu, babi hutan mengintai.';
  s.messageTimer = 3;
  return { screen: 'play' };
}

export { isDay };
