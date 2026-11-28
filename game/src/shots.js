// Gobble Run — staged screenshot scenes: each one plays the real rules
// forward from a fresh world with an autopilot, so the frame a screenshot
// captures is what a short game really looks like. `?shot=title|play|caught|
// escaped&seed=N` picks the scene; the seed makes it reproducible.

import { createWorld } from './world.js';
import { STEP, VIEW, PLAYER } from './config.js';

const TURKEY_FRONT = PLAYER.screenX + PLAYER.width;
/** The turkey's collision box right edge: a hazard starts overlapping here. */
const TURKEY_BOX_RIGHT = PLAYER.screenX + 8 + (PLAYER.width - 16);

/**
 * The latest moment to leave the ground for a hazard, in seconds before the
 * hazard's left edge reaches the turkey's box: the turkey must stay above
 * the hazard's height for the whole time the hazard passes under it (its
 * width plus the turkey's box width, at the current speed). Solved from the
 * jump arc h(t) = v*t - g*t^2/2, so the timing holds at any speed.
 */
function jumpThreshold(kind, speed) {
  const spec = {
    fence: { h: 70, w: 30 },
    hay: { h: 56, w: 72 },
    oven: { h: 140, w: 64 },
    knifeFall: { h: 42, w: 26 },
  }[kind];
  if (!spec) return 0;
  const v = PLAYER.jumpVelocity;
  const g = PLAYER.gravity;
  const discriminant = v * v - 2 * g * spec.h;
  if (discriminant <= 0) return 0;
  const highUntil = (v + Math.sqrt(discriminant)) / g;
  const passDuration = (spec.w + (PLAYER.width - 16)) / speed;
  // A 0.08 s safety margin: the fixed-step integration lands the turkey a
  // few pixels below the continuous arc, and the pass must end while the
  // turkey is still clearly above the hazard, not exactly as it descends.
  return highUntil - passDuration - 0.08;
}

/** The good pilot: jumps hazards, ducks swinging knives, hides when the
 *  farmer closes in, sprints on clear ground, and jumps for high corn. */
export function autopilotControls(world) {
  const controls = { jump: false, jumpPressed: false, duck: false, sprint: false, slow: false };
  const p = world.player;
  if (world.status !== 'playing') return controls;
  const speed = Math.max(1, world.currentSpeed);
  const ahead = world.obstacles
    .filter((o) => o.x + o.w > TURKEY_FRONT - 10 && o.x - TURKEY_FRONT < 500)
    .sort((a, b) => a.x - b.x);
  const next = ahead[0];
  const gap = next ? next.x - TURKEY_FRONT : Infinity;
  // Seconds until the hazard's left edge reaches the turkey's box.
  const timeToArrival = next ? (next.x - TURKEY_BOX_RIGHT) / speed : Infinity;

  // A swinging knife overhead: duck under it until it has passed.
  if (next && next.kind === 'knifeSwing' && gap < 320) {
    controls.duck = true;
    return controls;
  }
  // A falling knife still warning: sprint past its landing zone.
  if (next && next.kind === 'knifeFall' && next.state === 'warn') {
    controls.sprint = true;
    return controls;
  }
  // Jumpable hazards: jump at the latest moment that still keeps the turkey
  // above the hazard for its whole pass, and sprint through the approach so
  // the speed the jump was timed on does not drop mid-air.
  if (next && (next.kind === 'fence' || next.kind === 'hay' || next.kind === 'oven')) {
    controls.sprint = true;
    if (timeToArrival < jumpThreshold(next.kind, speed) && p.onGround) {
      controls.jump = true;
      controls.jumpPressed = true;
    }
    return controls;
  }
  if (next && next.kind === 'knifeFall' && next.state === 'stuck') {
    controls.sprint = true;
    if (timeToArrival < jumpThreshold('knifeFall', speed) && p.onGround) {
      controls.jump = true;
      controls.jumpPressed = true;
    }
    return controls;
  }
  // Mud: sprint through it so the farmer gains as little as possible.
  if (next && next.kind === 'mud' && gap < 260) {
    controls.sprint = true;
    return controls;
  }
  // The farmer is closing in and a hay bale is near: duck beside it and hide.
  if (world.farmer.gap < 130) {
    const hay = world.obstacles.find(
      (o) => o.kind === 'hay' && o.x - TURKEY_FRONT > -40 && o.x - TURKEY_FRONT < 260,
    );
    if (hay) {
      controls.duck = true;
      return controls;
    }
  }
  // High corn is worth a hop — but only when it is not sitting over a fence:
  // the corn arc over a hazard is collected by the hazard's own jump, and
  // jumping early for the corn lands the turkey on the fence underneath.
  const hazardNear = ahead.some(
    (o) => (o.kind === 'fence' || o.kind === 'hay' || o.kind === 'oven') && o.x - TURKEY_FRONT < 320,
  );
  const highCorn = !hazardNear && world.pickups.find(
    (c) => !c.taken && c.y < VIEW.groundY - 100 && c.x - TURKEY_FRONT > 0 && c.x - TURKEY_FRONT < 190,
  );
  if (highCorn && p.onGround) {
    controls.sprint = true;
    controls.jump = true;
    controls.jumpPressed = true;
    return controls;
  }
  // Nothing pressing: sprint. The farmer outruns a turkey that only jogs,
  // so a pilot that never sprints gets caught even without stumbling.
  controls.sprint = true;
  return controls;
}

/** The casual pilot: the same hazard sense as the good pilot, but it only
 *  sprints when the farmer is close. It plays the way a first-time player
 *  does — the farmer stays visible on its heels — which makes it the right
 *  pilot for the gameplay screenshot. */
export function casualPilotControls(world) {
  const controls = autopilotControls(world);
  if (controls.sprint && world.farmer.gap > 160) controls.sprint = false;
  return controls;
}

/** The bad pilot: it never jumps, never ducks, and runs straight into the
 *  farmer's arms. Used for the caught scene only. */
function doomedControls() {
  return { jump: false, jumpPressed: false, duck: false, sprint: false, slow: false };
}

/** Run the world forward with a pilot until `stop` says to, or the cap hits.
 *  Returns the number of steps taken. */
function runForward(world, pilot, stop, maxSeconds) {
  let steps = 0;
  const maxSteps = Math.floor(maxSeconds / STEP);
  while (steps < maxSteps && !stop(world)) {
    world.step(STEP, pilot(world));
    steps += 1;
  }
  return steps;
}

/**
 * Stage one screenshot scene. Returns { world, screen } where screen is the
 * screen main.js should show for the shot. Throws when a scene cannot be
 * staged (for example the good pilot got caught before escaping), so a
 * broken screenshot is never silently served.
 */
export function stageShot(name, seed) {
  if (name === 'title') {
    const world = createWorld(seed);
    runForward(world, autopilotControls, (w) => w.time >= 2.5, 10);
    return { world, screen: 'title' };
  }
  if (name === 'play') {
    const world = createWorld(seed);
    runForward(world, casualPilotControls, (w) => w.time >= 16 || w.status !== 'playing', 60);
    if (world.status !== 'playing') {
      throw new Error(`play shot: the casual pilot did not survive 16 s (status ${world.status} at ${world.time.toFixed(1)} s)`);
    }
    return { world, screen: 'playing' };
  }
  if (name === 'caught') {
    const world = createWorld(seed);
    runForward(world, doomedControls, (w) => w.status === 'caught', 60);
    if (world.status !== 'caught') {
      throw new Error(`caught shot: the doomed pilot was not caught within 60 s (status ${world.status})`);
    }
    return { world, screen: 'caught' };
  }
  if (name === 'escaped') {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const world = createWorld(seed + attempt);
      runForward(world, autopilotControls, (w) => w.status !== 'playing', 200);
      if (world.status === 'escaped') return { world, screen: 'escaped' };
    }
    throw new Error('escaped shot: the pilot did not escape within 5 seeds');
  }
  throw new Error(`unknown shot: ${name}`);
}
