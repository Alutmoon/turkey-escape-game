// Gobble Run — the renderer: every pixel the player sees, drawn on one
// canvas from the world state. No assets are loaded; the turkey, the farmer,
// the farmyard, the barn and the kitchen are all vector shapes in autumn
// colours. Screens (title / caught / escaped) are overlays on the live scene.

import { VIEW, PLAYER, FARMER, ESCAPE_DISTANCE, PALETTES, TURKEY, FARMER_COLORS, HAZARD_COLORS } from './config.js';

/** Draw one frame. `ui` is { screen, time, best, muted, banner, bannerTimer }. */
export function drawScene(ctx, world, ui) {
  const palette = PALETTES[world.stage.id];
  drawBackground(ctx, world, palette, ui.time);
  drawPickups(ctx, world, ui.time);
  drawObstacles(ctx, world, ui.time);
  drawFarmer(ctx, world, ui.time);
  drawTurkey(ctx, world, ui.time);
  drawParticles(ctx, world);
  drawHud(ctx, world, palette, ui);
  if (ui.screen === 'title') drawTitle(ctx, world, ui);
  if (ui.screen === 'caught') drawEnd(ctx, world, ui, false);
  if (ui.screen === 'escaped') drawEnd(ctx, world, ui, true);
  if (ui.screen === 'paused') drawPaused(ctx, ui);
}

function drawBackground(ctx, world, palette, time) {
  const { width, height, groundY } = VIEW;
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, palette.skyTop);
  sky.addColorStop(1, palette.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, groundY);

  // Sun (or the kitchen window glow in the last stage).
  ctx.fillStyle = palette.sun;
  ctx.beginPath();
  ctx.arc(1080, 110, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 230, 109, 0.25)';
  ctx.beginPath();
  ctx.arc(1080, 110, 70 + Math.sin(time * 0.8) * 6, 0, Math.PI * 2);
  ctx.fill();

  // Clouds drift slowly on their own clock.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  for (let i = 0; i < 4; i += 1) {
    const cx = ((i * 340 + time * 12) % (width + 260)) - 130;
    const cy = 70 + i * 42;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 62, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 44, cy + 6, 44, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Far hills and the barn silhouette, parallax 0.2.
  const hillOff = (world.scrolled * 0.2) % 480;
  ctx.fillStyle = palette.hillFar;
  for (let i = -1; i < 4; i += 1) {
    ctx.beginPath();
    ctx.arc(i * 480 - hillOff + 200, groundY + 30, 260, Math.PI, 0);
    ctx.fill();
  }
  ctx.fillStyle = palette.hill;
  for (let i = -1; i < 4; i += 1) {
    ctx.beginPath();
    ctx.arc(i * 480 - hillOff + 440, groundY + 40, 220, Math.PI, 0);
    ctx.fill();
  }

  // Stage dressing: barn beams, kitchen tiles, or a fence line.
  if (world.stage.id === 'barn') {
    ctx.fillStyle = 'rgba(30, 16, 8, 0.55)';
    ctx.fillRect(0, 0, width, 26);
    for (let i = 0; i < 6; i += 1) {
      const bx = ((i * 260 - world.scrolled * 0.5) % (width + 260) + width + 260) % (width + 260) - 130;
      ctx.fillRect(bx, 26, 18, 90);
    }
    // A hanging lantern sways.
    const lx = width - 220;
    const sway = Math.sin(time * 1.2) * 8;
    ctx.strokeStyle = '#2a1608';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(lx, 26);
    ctx.lineTo(lx + sway, 96);
    ctx.stroke();
    ctx.fillStyle = '#ffcf5c';
    ctx.beginPath();
    ctx.arc(lx + sway, 110, 16, 0, Math.PI * 2);
    ctx.fill();
  } else if (world.stage.id === 'kitchen') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 2;
    for (let x = 0; x < width; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, groundY);
      ctx.stroke();
    }
    for (let y = 0; y < groundY; y += 80) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    // Hanging pots.
    ctx.fillStyle = '#293241';
    for (let i = 0; i < 3; i += 1) {
      const px = 240 + i * 320;
      ctx.beginPath();
      ctx.arc(px, 120, 34, 0, Math.PI);
      ctx.fill();
      ctx.fillRect(px - 40, 112, 80, 8);
    }
    // The open window: the escape, glowing at the right end of the stage.
    if (world.distance > ESCAPE_DISTANCE - 120) {
      const glow = 0.6 + Math.sin(time * 3) * 0.3;
      ctx.fillStyle = `rgba(255, 214, 10, ${glow})`;
      ctx.fillRect(1160, 300, 90, 130);
      ctx.fillStyle = '#1d3557';
      ctx.fillRect(1180, 320, 50, 110);
    }
  } else {
    // Farmyard fence line, parallax 0.5.
    const fenceOff = (world.scrolled * 0.5) % 120;
    ctx.fillStyle = HAZARD_COLORS.fence;
    for (let x = -fenceOff; x < width; x += 120) {
      ctx.fillRect(x, groundY - 64, 10, 64);
      ctx.fillRect(x + 10, groundY - 58, 110, 8);
      ctx.fillRect(x + 10, groundY - 34, 110, 8);
    }
  }

  // Ground: a top strip plus a body that scrolls its texture.
  ctx.fillStyle = palette.groundTop;
  ctx.fillRect(0, groundY, width, 14);
  ctx.fillStyle = palette.ground;
  ctx.fillRect(0, groundY + 14, width, height - groundY - 14);
  const texOff = world.scrolled % 90;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  for (let x = -texOff; x < width; x += 90) {
    ctx.beginPath();
    ctx.ellipse(x + 30, groundY + 42, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + 70, groundY + 62, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPickups(ctx, world, time) {
  for (const item of world.pickups) {
    if (item.taken) continue;
    const bobY = item.y + Math.sin(item.bob) * 4;
    if (item.kind === 'corn' || item.kind === 'goldenCorn') {
      ctx.save();
      ctx.translate(item.x + 13, bobY + 15);
      ctx.rotate(Math.sin(time * 2 + item.bob) * 0.12);
      ctx.fillStyle = item.kind === 'goldenCorn' ? HAZARD_COLORS.goldenCorn : HAZARD_COLORS.corn;
      ctx.beginPath();
      ctx.ellipse(0, 0, 11, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
      for (let r = -1; r <= 1; r += 1) {
        ctx.fillRect(r * 6 - 1, -12, 2, 24);
      }
      ctx.fillStyle = '#588157';
      ctx.beginPath();
      ctx.ellipse(0, 16, 8, 5, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (item.kind === 'pie') {
      ctx.save();
      ctx.translate(item.x + 15, bobY + 15);
      ctx.fillStyle = '#f4d58d';
      ctx.beginPath();
      ctx.moveTo(-14, 8);
      ctx.lineTo(14, 8);
      ctx.lineTo(10, -10);
      ctx.lineTo(-10, -10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = HAZARD_COLORS.pie;
      ctx.beginPath();
      ctx.moveTo(-14, 8);
      ctx.lineTo(14, 8);
      ctx.lineTo(10, -4);
      ctx.lineTo(-10, -4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (item.kind === 'feather') {
      ctx.save();
      ctx.translate(item.x + 15, bobY + 15);
      ctx.rotate(Math.sin(time * 2) * 0.2);
      ctx.fillStyle = HAZARD_COLORS.feather;
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c9ced6';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(0, 14);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawObstacles(ctx, world, time) {
  for (const o of world.obstacles) {
    if (o.kind === 'fence') {
      ctx.fillStyle = HAZARD_COLORS.fence;
      ctx.fillRect(o.x, o.y, 8, o.h);
      ctx.fillRect(o.x + o.w - 8, o.y, 8, o.h);
      ctx.fillRect(o.x - 4, o.y + 10, o.w + 8, 8);
      ctx.fillRect(o.x - 4, o.y + 34, o.w + 8, 8);
    } else if (o.kind === 'hay') {
      ctx.fillStyle = HAZARD_COLORS.hay;
      ctx.beginPath();
      ctx.ellipse(o.x + o.w / 2, o.y + o.h / 2, o.w / 2, o.h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b0893c';
      ctx.lineWidth = 2;
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath();
        ctx.moveTo(o.x + o.w / 2 + i * 12, o.y + 8);
        ctx.lineTo(o.x + o.w / 2 + i * 12, o.y + o.h - 8);
        ctx.stroke();
      }
    } else if (o.kind === 'mud') {
      ctx.fillStyle = HAZARD_COLORS.mud;
      ctx.beginPath();
      ctx.ellipse(o.x + o.w / 2, VIEW.groundY - 6, o.w / 2, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
      ctx.beginPath();
      ctx.ellipse(o.x + o.w / 2 - 20, VIEW.groundY - 8, 18, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (o.kind === 'oven') {
      const flameUp = (o.flameTimer % 1.8) < 0.9;
      ctx.fillStyle = HAZARD_COLORS.oven;
      ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.fillStyle = '#565d63';
      ctx.fillRect(o.x + 8, o.y + 10, o.w - 16, o.h - 20);
      // Door window with the fire inside.
      ctx.fillStyle = flameUp ? HAZARD_COLORS.ovenGlow : '#7a3b00';
      ctx.fillRect(o.x + 18, o.y + 34, o.w - 36, 44);
      ctx.fillStyle = '#2a2e33';
      ctx.fillRect(o.x + 18, o.y + 34, o.w - 36, 6);
      // Chimney with drifting smoke.
      ctx.fillRect(o.x + o.w - 30, o.y - 34, 20, 34);
      ctx.fillStyle = 'rgba(220, 220, 220, 0.5)';
      for (let i = 0; i < 3; i += 1) {
        const sy = o.y - 44 - ((time * 22 + i * 26) % 78);
        ctx.beginPath();
        ctx.arc(o.x + o.w - 20 + Math.sin(time + i) * 6, sy, 7 + i * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      // Flame licking out of the top when the oven is hot.
      if (flameUp) {
        const flick = Math.sin(time * 14) * 6;
        ctx.fillStyle = '#ffb703';
        ctx.beginPath();
        ctx.moveTo(o.x + 14, o.y);
        ctx.quadraticCurveTo(o.x + o.w / 2 + flick, o.y - 44, o.x + o.w - 14, o.y);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fb8500';
        ctx.beginPath();
        ctx.moveTo(o.x + 26, o.y);
        ctx.quadraticCurveTo(o.x + o.w / 2 - flick, o.y - 28, o.x + o.w - 26, o.y);
        ctx.closePath();
        ctx.fill();
      }
    } else if (o.kind === 'knifeFall') {
      if (o.state === 'warn') {
        // Telegraph: the blade hovers at the top, a glint flashes, and a
        // shadow marks where it will land — all at the knife's real x.
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.beginPath();
        ctx.ellipse(o.x + 13, VIEW.groundY - 4, 20, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        const blink = Math.sin(time * 18) > 0 ? 1 : 0.35;
        ctx.globalAlpha = blink;
        ctx.beginPath();
        ctx.moveTo(o.x + 13, 30);
        ctx.lineTo(o.x + 21, 52);
        ctx.lineTo(o.x + 13, 74);
        ctx.lineTo(o.x + 5, 52);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
        drawKnife(ctx, o.x + 13, 110, 0);
      } else {
        drawKnife(ctx, o.x + 13, o.y + o.h / 2, o.state === 'stuck' ? 0.5 : 0);
      }
    } else if (o.kind === 'knifeSwing') {
      const angle = 0.8 * Math.sin(o.phase);
      const bladeX = o.pivotX + 180 * Math.sin(angle);
      const bladeY = 500 - 130 * (1 - Math.cos(angle));
      ctx.strokeStyle = '#8d99ae';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(o.pivotX, 150);
      ctx.lineTo(bladeX, bladeY + 20);
      ctx.stroke();
      drawKnife(ctx, bladeX, bladeY + 45, angle * 0.6);
    }
  }
}

function drawKnife(ctx, x, y, tilt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.fillStyle = HAZARD_COLORS.knifeBlade;
  ctx.beginPath();
  ctx.moveTo(-8, -32);
  ctx.lineTo(8, -32);
  ctx.lineTo(8, 14);
  ctx.lineTo(0, 30);
  ctx.lineTo(-8, 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-5, -28, 3, 34);
  ctx.fillStyle = HAZARD_COLORS.knifeHandle;
  ctx.fillRect(-6, -46, 12, 16);
  ctx.restore();
}

function drawTurkey(ctx, world, time) {
  const p = world.player;
  const x = PLAYER.screenX;
  const feetY = p.y;
  const blink = p.invulnerable > 0 && Math.floor(time * 12) % 2 === 0;
  if (blink) return;
  if (p.hidden) {
    // Only the eyes peek out of the hay bale the turkey is hiding in.
    ctx.fillStyle = HAZARD_COLORS.hay;
    ctx.beginPath();
    ctx.ellipse(x + 32, feetY - 28, 40, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d3557';
    ctx.beginPath();
    ctx.arc(x + 22, feetY - 34, 4, 0, Math.PI * 2);
    ctx.arc(x + 42, feetY - 34, 4, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const ducking = p.ducking;
  const bodyY = ducking ? feetY - 30 : feetY - 48;
  const legSwing = p.onGround ? Math.sin(p.runPhase) * 14 : 8;
  // Legs.
  ctx.strokeStyle = TURKEY.leg;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 22, bodyY + 20);
  ctx.lineTo(x + 22 + legSwing, feetY);
  ctx.moveTo(x + 42, bodyY + 20);
  ctx.lineTo(x + 42 - legSwing, feetY);
  ctx.stroke();
  // Tail fan, swaying with the run.
  const sway = Math.sin(time * 3) * 0.06;
  for (let i = 0; i < 5; i += 1) {
    const angle = -0.9 + i * 0.45 + sway;
    ctx.save();
    ctx.translate(x + 6, bodyY + 4);
    ctx.rotate(angle);
    ctx.fillStyle = TURKEY.tail[i];
    ctx.beginPath();
    ctx.ellipse(-26, 0, 26, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Body.
  ctx.fillStyle = TURKEY.body;
  ctx.beginPath();
  ctx.ellipse(x + 32, bodyY, 34, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = TURKEY.bodyDark;
  ctx.beginPath();
  ctx.ellipse(x + 32, bodyY + 12, 28, 12, 0, 0, Math.PI);
  ctx.fill();
  // Wing, flapping on a jump.
  const flap = p.onGround ? Math.sin(p.runPhase) * 0.15 : -0.5;
  ctx.save();
  ctx.translate(x + 30, bodyY - 2);
  ctx.rotate(flap);
  ctx.fillStyle = TURKEY.wing;
  ctx.beginPath();
  ctx.ellipse(0, 0, 18, 10, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Head, beak, wattle, eye.
  const headX = ducking ? x + 56 : x + 54;
  const headY = ducking ? bodyY - 16 : bodyY - 34;
  ctx.fillStyle = TURKEY.head;
  ctx.beginPath();
  ctx.arc(headX, headY, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = TURKEY.beak;
  ctx.beginPath();
  ctx.moveTo(headX + 10, headY - 4);
  ctx.lineTo(headX + 26, headY + 2);
  ctx.lineTo(headX + 10, headY + 7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = TURKEY.wattle;
  ctx.beginPath();
  ctx.ellipse(headX + 8, headY + 12, 5, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d3557';
  ctx.beginPath();
  ctx.arc(headX + 4, headY - 4, 2.5, 0, Math.PI * 2);
  ctx.fill();
  // A shield shimmers around the turkey while it lasts.
  if (p.shield) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x + 32, bodyY, 52, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Boost leaves a little speed trail.
  if (p.boostTimer > 0) {
    ctx.fillStyle = 'rgba(255, 214, 10, 0.5)';
    ctx.beginPath();
    ctx.ellipse(x - 6, bodyY, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFarmer(ctx, world, time) {
  const f = world.farmer;
  const x = world.farmerX();
  if (x < -120 || x > VIEW.width + 40) return;
  const feetY = VIEW.groundY;
  const searching = f.state === 'search';
  const legSwing = searching ? 0 : Math.sin(f.runPhase) * 16;
  // Legs and boots.
  ctx.strokeStyle = FARMER_COLORS.overalls;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 26, feetY - 52);
  ctx.lineTo(x + 26 + legSwing, feetY - 6);
  ctx.moveTo(x + 48, feetY - 52);
  ctx.lineTo(x + 48 - legSwing, feetY - 6);
  ctx.stroke();
  ctx.fillStyle = FARMER_COLORS.boots;
  ctx.fillRect(x + 18 + legSwing, feetY - 10, 18, 10);
  ctx.fillRect(x + 40 - legSwing, feetY - 10, 18, 10);
  // Torso: red shirt, blue overalls.
  ctx.fillStyle = FARMER_COLORS.shirt;
  ctx.fillRect(x + 14, feetY - 96, 46, 46);
  ctx.fillStyle = FARMER_COLORS.overalls;
  ctx.fillRect(x + 18, feetY - 96, 38, 52);
  ctx.fillStyle = '#ffd60a';
  ctx.fillRect(x + 22, feetY - 92, 6, 6);
  ctx.fillRect(x + 46, feetY - 92, 6, 6);
  // Pitchfork arm.
  ctx.strokeStyle = FARMER_COLORS.skin;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(x + 56, feetY - 88);
  ctx.lineTo(x + 74, feetY - 64);
  ctx.stroke();
  ctx.strokeStyle = '#8d99ae';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + 74, feetY - 116);
  ctx.lineTo(x + 74, feetY - 52);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 66, feetY - 116);
  ctx.lineTo(x + 66, feetY - 100);
  ctx.moveTo(x + 74, feetY - 116);
  ctx.lineTo(x + 74, feetY - 100);
  ctx.moveTo(x + 82, feetY - 116);
  ctx.lineTo(x + 82, feetY - 100);
  ctx.stroke();
  // Head, beard, straw hat.
  ctx.fillStyle = FARMER_COLORS.skin;
  ctx.beginPath();
  ctx.arc(x + 38, feetY - 110, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = FARMER_COLORS.beard;
  ctx.beginPath();
  ctx.arc(x + 38, feetY - 100, 12, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = FARMER_COLORS.hat;
  ctx.beginPath();
  ctx.ellipse(x + 38, feetY - 122, 26, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 38, feetY - 124, 14, Math.PI, 0);
  ctx.fill();
  // Eyes: angry when chasing, puzzled when searching.
  ctx.fillStyle = '#1d3557';
  if (searching) {
    ctx.beginPath();
    ctx.arc(x + 32, feetY - 112, 2.5, 0, Math.PI * 2);
    ctx.arc(x + 44, feetY - 112, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillStyle = '#1d3557';
    ctx.fillText('?', x + 58, feetY - 132);
  } else {
    ctx.beginPath();
    ctx.moveTo(x + 28, feetY - 116);
    ctx.lineTo(x + 36, feetY - 112);
    ctx.moveTo(x + 48, feetY - 116);
    ctx.lineTo(x + 40, feetY - 112);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + 32, feetY - 110, 2.5, 0, Math.PI * 2);
    ctx.arc(x + 44, feetY - 110, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles(ctx, world) {
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, world, palette, ui) {
  const pad = 16;
  ctx.font = 'bold 20px system-ui, sans-serif';
  // Score, distance and stage, top left.
  ctx.fillStyle = palette.panel;
  roundRect(ctx, pad, pad, 300, 92, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`SCORE  ${world.score}`, pad + 16, pad + 30);
  ctx.fillText(`${Math.floor(world.distance)} m  ·  ${world.stage.name}`, pad + 16, pad + 58);
  const remaining = Math.max(0, ESCAPE_DISTANCE - Math.floor(world.distance));
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#ffd60a';
  ctx.fillText(`${remaining} m to the open window`, pad + 16, pad + 82);
  // Lives and power-ups, top right.
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = palette.panel;
  roundRect(ctx, VIEW.width - 236, pad, 220, 52, 12);
  ctx.fill();
  let hearts = '';
  for (let i = 0; i < PLAYER.lives; i += 1) hearts += i < world.lives ? '♥ ' : '♡ ';
  ctx.fillStyle = '#ef476f';
  ctx.fillText(hearts, VIEW.width - 220, pad + 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = '16px system-ui, sans-serif';
  if (world.player.shield) ctx.fillText('🛡 shield', VIEW.width - 220, pad + 78);
  if (world.player.boostTimer > 0) ctx.fillText('⚡ pie boost!', VIEW.width - 220, pad + (world.player.shield ? 100 : 78));
  // Farmer proximity: how close the chase is, on the left edge.
  const gapM = Math.max(0, Math.round(world.farmer.gap / 10));
  const danger = world.farmer.gap < 90;
  ctx.fillStyle = palette.panel;
  roundRect(ctx, pad, 130, 150, 64, 12);
  ctx.fill();
  ctx.fillStyle = danger ? '#ef476f' : '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(danger ? 'FARMER! CLOSE' : 'FARMER', pad + 14, 154);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${gapM} m behind`, pad + 14, 178);
  ctx.fillStyle = danger ? '#ef476f' : '#588157';
  ctx.fillRect(pad + 14, 186, (1 - world.farmer.gap / FARMER.maxGap) * 122, 6);
  // Stage banner, fading after a stage change.
  if (ui.bannerTimer > 0) {
    ctx.globalAlpha = Math.min(1, ui.bannerTimer);
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.lineWidth = 6;
    ctx.strokeText(ui.banner, VIEW.width / 2, 200);
    ctx.fillText(ui.banner, VIEW.width / 2, 200);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
  // Controls hint early in a run.
  if (ui.screen === 'playing' && world.time < 9) {
    ctx.globalAlpha = Math.min(1, (9 - world.time) / 2);
    ctx.font = '16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('SPACE / ↑ jump    ↓ hide in hay    → sprint    ← slow    P pause    M mute', VIEW.width / 2, VIEW.height - 24);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
  if (ui.muted) {
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('🔇 muted (M)', VIEW.width - 140, VIEW.height - 24);
  }
}

function drawTitle(ctx, world, ui) {
  ctx.fillStyle = 'rgba(20, 10, 5, 0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.lineWidth = 10;
  ctx.strokeText('GOBBLE RUN', VIEW.width / 2, 190);
  ctx.fillText('GOBBLE RUN', VIEW.width / 2, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('The Great Thanksgiving Escape', VIEW.width / 2, 240);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('The farmer is coming. The oven is hot. The knife is out.', VIEW.width / 2, 286);
  ctx.fillText('Run 1500 m through the farmyard, the barn and the kitchen —', VIEW.width / 2, 318);
  ctx.fillText('jump the fences, hide in the hay, and slip out the open window.', VIEW.width / 2, 348);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffd60a';
  const blink = Math.floor(ui.time * 1.6) % 2 === 0;
  if (blink) ctx.fillText('Press ENTER or click to run', VIEW.width / 2, 420);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('SPACE / ↑ jump   ·   ↓ duck & hide in hay   ·   → sprint   ·   ← slow down', VIEW.width / 2, 470);
  ctx.fillText('Grab corn for points, pie for speed, feathers for a shield.', VIEW.width / 2, 498);
  if (ui.best > 0) {
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillStyle = '#ffd60a';
    ctx.fillText(`Best score: ${ui.best}`, VIEW.width / 2, 548);
  }
  ctx.textAlign = 'left';
}

function drawEnd(ctx, world, ui, escaped) {
  ctx.fillStyle = escaped ? 'rgba(30, 50, 10, 0.55)' : 'rgba(60, 5, 5, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = escaped ? '#ffd60a' : '#ef476f';
  ctx.font = 'bold 76px system-ui, sans-serif';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.lineWidth = 10;
  const title = escaped ? 'ESCAPED!' : 'CAUGHT!';
  ctx.strokeText(title, VIEW.width / 2, 210);
  ctx.fillText(title, VIEW.width / 2, 210);
  ctx.fillStyle = '#ffffff';
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText(
    escaped
      ? 'Out the window, over the fence, and free — no Thanksgiving dinner today.'
      : 'The farmer got you. The oven was already warm.',
    VIEW.width / 2,
    268,
  );
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`Score: ${world.score}`, VIEW.width / 2, 340);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(
    `${Math.floor(world.distance)} m run  ·  ${world.stats.corn} corn  ·  ${world.stats.hides} hides  ·  ${world.stats.nearMisses} near misses`,
    VIEW.width / 2,
    384,
  );
  if (escaped) {
    ctx.fillText(`Time: ${world.time.toFixed(1)} s`, VIEW.width / 2, 416);
  }
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffd60a';
  const blink = Math.floor(ui.time * 1.6) % 2 === 0;
  if (blink) ctx.fillText('Press R or click to run again', VIEW.width / 2, 480);
  ctx.textAlign = 'left';
}

function drawPaused(ctx, ui) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.width / 2, 330);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Press P to keep running', VIEW.width / 2, 380);
  ctx.textAlign = 'left';
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
