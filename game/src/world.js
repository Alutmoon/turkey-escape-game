// Gobble Run — the world: the turkey, the farmer, the hazards, the pickups
// and the three stages of the escape. Pure logic, no drawing and no sound:
// step() takes the controls and returns what happened; main.js plays sounds
// and render.js draws the state.

import {
  VIEW,
  PX_PER_M,
  ESCAPE_DISTANCE,
  PLAYER,
  FARMER,
  SPEEDS,
  STAGES,
  SCORES,
} from './config.js';
import { makeRandom, pick, range } from './random.js';

export const EVENT_HIT = 'hit';
export const EVENT_PICKUP = 'pickup';
export const EVENT_STAGE = 'stage';
export const EVENT_CAUGHT = 'caught';
export const EVENT_ESCAPED = 'escaped';
export const EVENT_HIDE = 'hide';

const OBSTACLE_DEFS = {
  fence: { w: 30, h: 70 },
  hay: { w: 64, h: 56 },
  mud: { w: 120, h: 16 },
  oven: { w: 64, h: 100 },
  knifeFall: { w: 26, h: 64 },
  knifeSwing: { w: 22, h: 96 },
};

export function createWorld(seed) {
  const world = {
    random: makeRandom(seed),
    time: 0,
    distance: 0,
    scrolled: 0,
    pickupScore: 0,
    bonusScore: 0,
    lives: PLAYER.lives,
    stageIndex: 0,
    status: 'playing',
    spawnTimer: 1.0,
    events: [],
    player: null,
    farmer: null,
    obstacles: [],
    pickups: [],
    particles: [],
    stats: { stumbles: 0, hides: 0, nearMisses: 0, corn: 0 },

    get stage() {
      return STAGES[world.stageIndex];
    },
    get score() {
      return Math.floor(world.distance) + world.pickupScore + world.bonusScore;
    },
    get speed() {
      return world.currentSpeed;
    },
    currentSpeed: STAGES[0].scroll,

    reset(nextSeed) {
      world.random = makeRandom(nextSeed ?? (Math.random() * 1e9) | 0);
      world.time = 0;
      world.distance = 0;
      world.scrolled = 0;
      world.pickupScore = 0;
      world.bonusScore = 0;
      world.lives = PLAYER.lives;
      world.stageIndex = 0;
      world.status = 'playing';
      world.spawnTimer = 1.0;
      world.events = [];
      world.obstacles = [];
      world.pickups = [];
      world.particles = [];
      world.stats = { stumbles: 0, hides: 0, nearMisses: 0, corn: 0 };
      world.player = {
        y: VIEW.groundY,
        vy: 0,
        onGround: true,
        ducking: false,
        hidden: false,
        hideProgress: 0,
        hideTimer: 0,
        invulnerable: 0,
        shield: false,
        boostTimer: 0,
        runPhase: 0,
      };
      world.farmer = {
        gap: FARMER.startGap,
        state: 'chase',
        searchTimer: 0,
        runPhase: 0,
      };
    },

    /** The turkey's collision box, shrunk a little so grazes feel fair. */
    playerBox() {
      const p = world.player;
      const height = p.ducking || p.hidden ? PLAYER.duckHeight : PLAYER.height;
      return {
        x: PLAYER.screenX + 8,
        y: p.y - height + 6,
        w: PLAYER.width - 16,
        h: height - 6,
      };
    },

    /** Where the farmer stands on screen, from the gap behind the turkey. */
    farmerX() {
      return PLAYER.screenX - world.farmer.gap - FARMER.width;
    },

    spawnPattern() {
      const stage = world.stage;
      const kind = pick(world.random, stage.hazards);
      const x = VIEW.width + 60;
      if (kind === 'mud') {
        world.obstacles.push({ kind, x, y: VIEW.groundY - 16, ...OBSTACLE_DEFS.mud, passed: false });
        if (world.random() < 0.6) world.spawnCorn(x + 40, VIEW.groundY - 130);
        return;
      }
      if (kind === 'knifeFall') {
        world.obstacles.push({
          kind,
          x,
          y: -90,
          ...OBSTACLE_DEFS.knifeFall,
          state: 'warn',
          timer: 0.55,
          targetX: x,
          passed: false,
        });
        return;
      }
      if (kind === 'knifeSwing') {
        world.obstacles.push({
          kind,
          x,
          y: 0,
          ...OBSTACLE_DEFS.knifeSwing,
          pivotX: x,
          phase: world.random() * Math.PI * 2,
          passed: false,
        });
        return;
      }
      if (kind === 'oven') {
        world.obstacles.push({
          kind,
          x,
          y: VIEW.groundY - OBSTACLE_DEFS.oven.h,
          ...OBSTACLE_DEFS.oven,
          flameTimer: world.random() * 1.8,
          passed: false,
        });
        return;
      }
      // fence or hay: a jumpable block, sometimes with a corn arc over it.
      world.obstacles.push({
        kind,
        x,
        y: VIEW.groundY - OBSTACLE_DEFS[kind].h,
        ...OBSTACLE_DEFS[kind],
        passed: false,
      });
      if (world.random() < 0.55) {
        world.spawnCorn(x + 10, VIEW.groundY - 150);
        world.spawnCorn(x + 55, VIEW.groundY - 185);
        world.spawnCorn(x + 100, VIEW.groundY - 150);
      } else if (world.random() < 0.3) {
        world.spawnCorn(x + 140, VIEW.groundY - 40);
      }
    },

    spawnCorn(x, y) {
      const golden = world.random() < 0.12;
      world.pickups.push({
        kind: golden ? 'goldenCorn' : 'corn',
        x,
        y,
        w: 26,
        h: 30,
        taken: false,
        bob: world.random() * Math.PI * 2,
      });
      if (world.random() < 0.06) {
        world.pickups.push({
          kind: world.random() < 0.5 ? 'pie' : 'feather',
          x: x + 90,
          y: VIEW.groundY - 46,
          w: 30,
          h: 30,
          taken: false,
          bob: 0,
        });
      }
    },

    burst(x, y, color, count, speed = 160) {
      for (let i = 0; i < count; i += 1) {
        const angle = world.random() * Math.PI * 2;
        const v = range(world.random, speed * 0.4, speed);
        world.particles.push({
          x,
          y,
          vx: Math.cos(angle) * v,
          vy: Math.sin(angle) * v - 80,
          life: range(world.random, 0.4, 0.9),
          maxLife: 0.9,
          color,
          size: range(world.random, 3, 7),
        });
      }
    },

    hurtPlayer() {
      const p = world.player;
      if (p.invulnerable > 0 || p.hidden) return;
      if (p.shield) {
        p.shield = false;
        p.invulnerable = 1.2;
        world.burst(PLAYER.screenX + 32, p.y - 50, '#ffffff', 14, 200);
        world.events.push({ type: EVENT_HIT, shielded: true });
        return;
      }
      world.lives -= 1;
      world.stats.stumbles += 1;
      p.invulnerable = PLAYER.invulnerable;
      world.farmer.gap = Math.max(0, world.farmer.gap - FARMER.stumbleCost);
      world.burst(PLAYER.screenX + 32, p.y - 50, '#e8a33c', 18, 220);
      world.events.push({ type: EVENT_HIT, shielded: false });
      if (world.lives <= 0) world.catchTurkey('stumbled');
    },

    catchTurkey(why) {
      if (world.status !== 'playing') return;
      world.status = 'caught';
      world.events.push({ type: EVENT_CAUGHT, why });
      world.burst(PLAYER.screenX + 32, world.player.y - 50, '#e8a33c', 26, 260);
    },

    escapeTurkey() {
      if (world.status !== 'playing') return;
      world.status = 'escaped';
      world.bonusScore += 150;
      world.events.push({ type: EVENT_ESCAPED });
      world.burst(PLAYER.screenX + 32, world.player.y - 60, '#ffd60a', 40, 300);
    },

    /** One fixed step of the run. `controls` is { jump, jumpPressed, duck, sprint, slow }. */
    step(dt, controls) {
      world.events = [];
      if (world.status !== 'playing') return world.events;
      const p = world.player;
      const f = world.farmer;
      const stage = world.stage;
      world.time += dt;
      let hideHay = null;

      // --- speed: sprint, slow, mud and pie boosts all shape it ---
      let speed = stage.scroll;
      if (controls.sprint) speed = SPEEDS.sprint;
      if (controls.slow) speed = SPEEDS.slow;
      const box = world.playerBox();
      const inMud = world.obstacles.some(
        (o) => o.kind === 'mud' && o.x < box.x + box.w && o.x + o.w > box.x,
      );
      if (inMud) speed *= SPEEDS.mud;
      if (p.boostTimer > 0) {
        speed *= SPEEDS.boost;
        p.boostTimer -= dt;
      }
      if (p.hidden) speed = 120;
      world.currentSpeed = speed;
      world.scrolled += speed * dt;
      world.distance += (speed * dt) / PX_PER_M;
      p.runPhase += (speed / 260) * dt * 10;
      f.runPhase += dt * 11;

      // --- stage changes: the farmyard gives way to the barn, then the kitchen ---
      if (world.stageIndex < STAGES.length - 1 && world.distance >= stage.to) {
        world.stageIndex += 1;
        world.bonusScore += SCORES.stageClear;
        world.events.push({ type: EVENT_STAGE, stage: world.stage.name });
      }
      if (world.distance >= ESCAPE_DISTANCE) {
        world.escapeTurkey();
        return world.events;
      }

      // --- the turkey: jump, duck, hide, fall ---
      p.ducking = controls.duck && p.onGround && !p.hidden;
      if (controls.jumpPressed && p.onGround && !p.hidden) {
        p.vy = -PLAYER.jumpVelocity;
        p.onGround = false;
      }
      if (!p.onGround) {
        p.vy += PLAYER.gravity * dt;
        p.y += p.vy * dt;
        if (p.y >= VIEW.groundY) {
          p.y = VIEW.groundY;
          p.vy = 0;
          p.onGround = true;
        }
      }
      if (p.invulnerable > 0) p.invulnerable -= dt;

      // --- hiding in a hay bale: hold duck beside one and the farmer loses you ---
      // The bale the turkey ducks behind stays put on screen while it hides:
      // the world scrolls, so a bale left to itself would slide past in under
      // half a second and no hide could ever build up.
      const nearHay = world.obstacles.find(
        (o) =>
          o.kind === 'hay' &&
          Math.abs(o.x + o.w / 2 - (PLAYER.screenX + PLAYER.width / 2)) < 150,
      );
      hideHay = nearHay && (p.ducking || p.hidden) ? nearHay : null;
      if (p.ducking && nearHay && f.state === 'chase') {
        p.hideProgress += dt;
        if (p.hideProgress >= 0.5) {
          p.hidden = true;
          p.hideTimer = 2.2;
          p.hideProgress = 0;
          f.state = 'search';
          f.searchTimer = 2.0;
          world.stats.hides += 1;
          world.bonusScore += SCORES.hide;
          world.events.push({ type: EVENT_HIDE });
        }
      } else {
        p.hideProgress = 0;
      }
      if (p.hidden) {
        p.hideTimer -= dt;
        if (p.hideTimer <= 0 || controls.jumpPressed || controls.sprint) p.hidden = false;
      }

      // --- the farmer: chase, or search the hay while the turkey hides ---
      if (f.state === 'search') {
        f.searchTimer -= dt;
        f.gap = Math.min(FARMER.maxGap, f.gap + (FARMER.hideReward / 2.0) * dt);
        if (f.searchTimer <= 0) f.state = 'chase';
      } else {
        f.gap += (speed - stage.farmer) * dt;
        f.gap = Math.max(0, Math.min(FARMER.maxGap, f.gap));
        if (f.gap <= 0) {
          world.catchTurkey('farmer');
          return world.events;
        }
      }

      // --- spawn hazards and pickups ahead ---
      world.spawnTimer -= dt;
      if (world.spawnTimer <= 0) {
        world.spawnPattern();
        world.spawnTimer = stage.spawnInterval * range(world.random, 0.85, 1.25);
      }

      // --- move everything left, update timers, resolve collisions ---
      const turkey = world.playerBox();
      for (const o of world.obstacles) {
        // The bale the turkey is hiding behind does not scroll away.
        if (o !== hideHay) o.x -= speed * dt;
        if (o.kind === 'oven') o.flameTimer += dt;
        if (o.kind === 'knifeFall') {
          o.timer -= dt;
          if (o.state === 'warn' && o.timer <= 0) {
            o.state = 'falling';
            o.timer = 0.22;
          } else if (o.state === 'falling' && o.timer <= 0) {
            o.state = 'stuck';
            o.timer = 8;
            o.y = VIEW.groundY - 42;
            o.h = 42;
          } else if (o.state === 'stuck') {
            o.timer -= dt;
            // A stuck knife stays in the ground long enough to reach the
            // turkey: it is a hazard to jump, not a decoration that vanishes.
            if (o.timer <= 0) o.x = -9999;
          }
          if (o.state === 'falling') {
            const progress = 1 - o.timer / 0.22;
            o.y = -90 + progress * (VIEW.groundY - 42 + 90);
          }
        }
        if (o.kind === 'knifeSwing') o.phase += dt * 2.4;
        // A hazard the turkey just cleared without a hit is a near miss when jumped.
        if (!o.passed && o.x + o.w < turkey.x) {
          o.passed = true;
          if (!p.onGround && o.kind !== 'mud') {
            world.bonusScore += SCORES.nearMiss;
            world.stats.nearMisses += 1;
          }
        }
        if (o.kind === 'mud') continue;
        const hitBox = obstacleBox(o);
        if (hitBox && boxesOverlap(turkey, hitBox)) {
          if (o.kind === 'knifeSwing' && p.ducking) continue;
          world.hurtPlayer();
          if (o.kind !== 'oven') o.x = -9999;
          if (world.status !== 'playing') return world.events;
        }
      }
      world.obstacles = world.obstacles.filter((o) => o.x > -220);

      for (const item of world.pickups) {
        item.x -= speed * dt;
        item.bob += dt * 4;
        if (item.taken) continue;
        const itemBox = { x: item.x, y: item.y + Math.sin(item.bob) * 4, w: item.w, h: item.h };
        if (boxesOverlap(turkey, itemBox)) {
          item.taken = true;
          world.stats.corn += item.kind === 'corn' || item.kind === 'goldenCorn' ? 1 : 0;
          if (item.kind === 'corn') world.pickupScore += SCORES.corn;
          if (item.kind === 'goldenCorn') world.pickupScore += SCORES.goldenCorn;
          if (item.kind === 'pie') p.boostTimer = 3;
          if (item.kind === 'feather') p.shield = true;
          world.burst(item.x + 13, item.y + 10, '#ffd60a', 8, 120);
          world.events.push({ type: EVENT_PICKUP, kind: item.kind });
        }
      }
      world.pickups = world.pickups.filter((item) => !item.taken && item.x > -60);

      // --- particles drift and fade ---
      for (const pt of world.particles) {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 500 * dt;
        pt.life -= dt;
      }
      world.particles = world.particles.filter((pt) => pt.life > 0);
      return world.events;
    },
  };
  world.reset(seed);
  return world;
}

/** The collision box of a hazard, or null when it cannot hurt right now. */
function obstacleBox(o) {
  if (o.kind === 'knifeFall') {
    if (o.state === 'warn') return null;
    return { x: o.x + 4, y: o.y, w: o.w - 8, h: o.h };
  }
  if (o.kind === 'oven') {
    // The flame licks 40 px above the oven when it is hot: a jump timed for
    // the oven clears the flame too, but a flat-footed run through it burns.
    const flameUp = (o.flameTimer % 1.8) < 0.9;
    if (flameUp) {
      return { x: o.x, y: o.y - 40, w: o.w, h: o.h + 40 };
    }
    return { x: o.x, y: o.y, w: o.w, h: o.h };
  }
  if (o.kind === 'knifeSwing') {
    // A blade on a rope from the kitchen rail: it hangs lowest (and deadliest)
    // straight down, and swings up out of the way to either side. A standing
    // turkey's head reaches into the blade's lowest arc; a ducking turkey
    // passes underneath it.
    const angle = 0.8 * Math.sin(o.phase);
    const bladeX = o.pivotX + 180 * Math.sin(angle);
    const bladeY = 500 - 130 * (1 - Math.cos(angle));
    return { x: bladeX - 11, y: bladeY, w: 22, h: 90 };
  }
  return { x: o.x, y: o.y, w: o.w, h: o.h };
}

function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
