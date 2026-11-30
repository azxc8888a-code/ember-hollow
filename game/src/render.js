// All of Ember Hollow's art: canvas shapes only, drawn fresh every frame.
import { CYCLE, PLAYER, RECIPES, VIEW, WORLD } from './config.js';
import { darknessOf, phaseOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function hash(n) {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1; let ox = 0; let oy = 0; let cw = VIEW.width; let ch = VIEW.height;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    cw = VIEW.width * scale; ch = VIEW.height * scale;
    ox = (canvas.width - cw) / 2; oy = (canvas.height - ch) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function cameraFor(state) {
    const p = state.player;
    const x = Math.max(0, Math.min(WORLD.width - VIEW.width, p.x - VIEW.width / 2));
    const y = Math.max(0, Math.min(WORLD.height - VIEW.height, p.y - VIEW.height / 2));
    return { x, y };
  }

  function drawGround(state, cam) {
    // Grass base with soft patches on a coarse grid.
    ctx.fillStyle = '#5d8a4a';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const cell = 80;
    const x0 = Math.floor(cam.x / cell); const y0 = Math.floor(cam.y / cell);
    for (let gy = y0; gy < y0 + VIEW.height / cell + 2; gy++) {
      for (let gx = x0; gx < x0 + VIEW.width / cell + 2; gx++) {
        const h = hash(gx * 31 + gy * 57);
        ctx.fillStyle = h > 0.6 ? '#64924f' : h > 0.3 ? '#588345' : '#5d8a4a';
        ctx.fillRect(gx * cell - cam.x, gy * cell - cam.y, cell + 1, cell + 1);
        if (h > 0.82) {
          ctx.fillStyle = '#6f9a55';
          ctx.beginPath();
          ctx.ellipse(gx * cell - cam.x + 40, gy * cell - cam.y + 40, 26, 14, h * 3, 0, 6.3);
          ctx.fill();
        }
      }
    }
    // Dirt path through the middle.
    ctx.fillStyle = '#8a6b45';
    ctx.globalAlpha = 0.5;
    ctx.fillRect(0, WORLD.height / 2 - cam.y - 16, VIEW.width, 32);
    ctx.globalAlpha = 1;
    // Pond
    const pond = state.pond;
    ctx.fillStyle = '#3f7f9e';
    ctx.beginPath(); ctx.ellipse(pond.x - cam.x, pond.y - cam.y, pond.rx, pond.ry, 0, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#5da3c2';
    ctx.beginPath(); ctx.ellipse(pond.x - cam.x - 30, pond.y - cam.y - 18, pond.rx * 0.55, pond.ry * 0.5, 0, 0, 6.3); ctx.fill();
    // World edge fence posts
    ctx.fillStyle = '#6b4a2b';
    for (let x = 20; x < WORLD.width; x += 90) {
      ctx.fillRect(x - cam.x, 8 - cam.y, 8, 22);
      ctx.fillRect(x - cam.x, WORLD.height - 30 - cam.y, 8, 22);
    }
    for (let y = 20; y < WORLD.height; y += 90) {
      ctx.fillRect(8 - cam.x, y - cam.y, 8, 22);
      ctx.fillRect(WORLD.width - 16 - cam.x, y - cam.y, 8, 22);
    }
  }

  function drawResource(r, cam, t) {
    const x = r.x - cam.x; const y = r.y - cam.y;
    if (x < -80 || y < -100 || x > VIEW.width + 80 || y > VIEW.height + 80) return;
    if (r.hp <= 0) {
      ctx.fillStyle = 'rgba(70,50,30,0.55)';
      ctx.beginPath(); ctx.ellipse(x, y + 8, 16, 7, 0, 0, 6.3); ctx.fill();
      return;
    }
    const sway = Math.sin(t * 1.3 + r.sway) * 2;
    if (r.type === 'tree') {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.ellipse(x, y + 16, 24, 8, 0, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#6b4a2b';
      ctx.fillRect(x - 5, y - 6, 10, 24);
      ctx.fillStyle = '#2f6b34';
      ctx.beginPath(); ctx.arc(x + sway, y - 26, 26, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#3b7d40';
      ctx.beginPath(); ctx.arc(x - 14 + sway, y - 14, 18, 0, 6.3); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 15 + sway, y - 16, 17, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#d64545';
      ctx.beginPath(); ctx.arc(x - 8 + sway, y - 24, 3.5, 0, 6.3); ctx.arc(x + 10 + sway, y - 30, 3.5, 0, 6.3); ctx.fill();
    } else if (r.type === 'rock') {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.ellipse(x, y + 10, 22, 7, 0, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#8d9299';
      ctx.beginPath();
      ctx.moveTo(x - 20, y + 10); ctx.lineTo(x - 12, y - 12); ctx.lineTo(x + 4, y - 18); ctx.lineTo(x + 18, y - 6); ctx.lineTo(x + 20, y + 10);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#a7adb5';
      ctx.beginPath(); ctx.moveTo(x - 12, y - 12); ctx.lineTo(x + 4, y - 18); ctx.lineTo(x + 8, y - 2); ctx.lineTo(x - 4, y); ctx.closePath(); ctx.fill();
      if (r.hp < r.maxHp) { ctx.strokeStyle = '#5d6167'; ctx.beginPath(); ctx.moveTo(x - 6, y - 10); ctx.lineTo(x + 2, y + 4); ctx.stroke(); }
    } else if (r.type === 'bush') {
      ctx.fillStyle = '#3f7a3a';
      ctx.beginPath(); ctx.arc(x, y, 17, 0, 6.3); ctx.arc(x - 13, y + 5, 12, 0, 6.3); ctx.arc(x + 13, y + 5, 12, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#c73e6d';
      for (const [dx, dy] of [[-9, -6], [4, -11], [11, 2], [-2, 6], [-14, 4]]) {
        ctx.beginPath(); ctx.arc(x + dx, y + dy, 3.4, 0, 6.3); ctx.fill();
      }
    } else {
      ctx.strokeStyle = '#7fae56'; ctx.lineWidth = 2.5;
      for (const dx of [-8, -3, 2, 7]) {
        ctx.beginPath(); ctx.moveTo(x + dx, y + 8); ctx.quadraticCurveTo(x + dx + sway, y - 6, x + dx + sway * 1.6, y - 14); ctx.stroke();
      }
      ctx.lineWidth = 1;
    }
    if (r.hp < r.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(x - 16, y - 52, 32, 5);
      ctx.fillStyle = '#ffd166'; ctx.fillRect(x - 16, y - 52, 32 * (r.hp / r.maxHp), 5);
    }
  }

  function drawBuild(b, cam, t) {
    const x = b.x - cam.x; const y = b.y - cam.y;
    if (x < -80 || y < -100 || x > VIEW.width + 80 || y > VIEW.height + 80) return;
    if (b.type === 'campfire') {
      ctx.fillStyle = '#7a7f87';
      for (const a of [0, 1.1, 2.2, 3.3, 4.4, 5.5]) { ctx.beginPath(); ctx.arc(x + Math.cos(a) * 16, y + Math.sin(a) * 9, 6, 0, 6.3); ctx.fill(); }
      ctx.fillStyle = '#5a3a22';
      ctx.save(); ctx.translate(x, y); ctx.rotate(0.5); ctx.fillRect(-14, -3, 28, 6); ctx.rotate(-1); ctx.fillRect(-14, -3, 28, 6); ctx.restore();
      const fl = 1 + Math.sin(t * 11 + b.x) * 0.18;
      ctx.fillStyle = '#ff8c3b';
      ctx.beginPath(); ctx.ellipse(x, y - 10 * fl, 9, 15 * fl, 0, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.ellipse(x, y - 7 * fl, 5, 9 * fl, 0, 0, 6.3); ctx.fill();
    } else if (b.type === 'wall') {
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(x - 26, y + 8, 52, 7);
      ctx.fillStyle = '#8a5a33';
      ctx.fillRect(x - 26, y - 20, 52, 30);
      ctx.fillStyle = '#a06a3d';
      ctx.fillRect(x - 26, y - 20, 52, 7); ctx.fillRect(x - 26, y - 6, 52, 6);
      ctx.fillStyle = '#6e4525';
      ctx.fillRect(x - 20, y - 26, 7, 8); ctx.fillRect(x - 4, y - 26, 7, 8); ctx.fillRect(x + 12, y - 26, 7, 8);
    } else {
      ctx.fillStyle = '#6b4a2b'; ctx.fillRect(x - 3, y - 26, 6, 34);
      const fl = 1 + Math.sin(t * 9 + b.y) * 0.2;
      ctx.fillStyle = '#ff9f43';
      ctx.beginPath(); ctx.ellipse(x, y - 32 * fl, 6, 10 * fl, 0, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#ffe08a';
      ctx.beginPath(); ctx.ellipse(x, y - 30 * fl, 3, 6 * fl, 0, 0, 6.3); ctx.fill();
    }
  }

  function drawCreature(c, cam) {
    const x = c.x - cam.x; const y = c.y - cam.y + Math.sin(c.wobble) * 2;
    if (x < -60 || y < -80 || x > VIEW.width + 60 || y > VIEW.height + 60) return;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(x, y + 13, 16, 6, 0, 0, 6.3); ctx.fill();
    ctx.fillStyle = c.flash > 0 ? '#e8e4ff' : '#3a3350';
    ctx.beginPath(); ctx.ellipse(x, y, 15, 13, 0, 0, 6.3); ctx.fill();
    ctx.fillStyle = c.flash > 0 ? '#fff' : '#574a7a';
    ctx.beginPath(); ctx.arc(x - 7, y - 9, 5, 0, 6.3); ctx.arc(x + 7, y - 9, 5, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#ff5d5d';
    ctx.beginPath(); ctx.arc(x - 5, y - 2, 2.6, 0, 6.3); ctx.arc(x + 5, y - 2, 2.6, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(x - 5, y + 5); ctx.lineTo(x - 2, y + 9); ctx.lineTo(x + 1, y + 5); ctx.moveTo(x + 3, y + 5); ctx.lineTo(x + 6, y + 9); ctx.lineTo(x + 9, y + 5); ctx.fill();
    if (c.hp < 68) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x - 15, y - 26, 30, 4);
      ctx.fillStyle = '#ff7b7b'; ctx.fillRect(x - 15, y - 26, 30 * Math.max(0, c.hp / 68), 4);
    }
  }

  function drawPlayer(state, cam, t) {
    const p = state.player;
    const x = p.x - cam.x; const y = p.y - cam.y;
    const bob = Math.sin(t * 10) * (Math.abs(p.vx) + Math.abs(p.vy) > 0 ? 1.5 : 0.6);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(x, y + 16, 15, 6, 0, 0, 6.3); ctx.fill();
    // cloak body
    ctx.fillStyle = p.hurtT > 0 ? '#e0655a' : '#c96f3b';
    roundRect(ctx, x - 11, y - 8 + bob, 22, 24, 8); ctx.fill();
    // head + hood
    ctx.fillStyle = '#f2c99a';
    ctx.beginPath(); ctx.arc(x, y - 14 + bob, 9, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#7a4a8c';
    ctx.beginPath(); ctx.arc(x, y - 16 + bob, 11, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.fillRect(x - 11, y - 18 + bob, 22, 4);
    // eyes toward facing
    ctx.fillStyle = '#26303a';
    ctx.beginPath(); ctx.arc(x + p.face * 3 - 3, y - 13 + bob, 1.6, 0, 6.3); ctx.arc(x + p.face * 3 + 3, y - 13 + bob, 1.6, 0, 6.3); ctx.fill();
    // stick tool, swings when gathering or fighting
    const swing = p.swingT > 0 ? Math.sin((0.22 - p.swingT) / 0.22 * Math.PI) * 0.9 : 0.15;
    ctx.save();
    ctx.translate(x + p.face * 10, y + 2 + bob);
    ctx.rotate(p.face * (0.5 + swing));
    ctx.fillStyle = '#8a5a33'; ctx.fillRect(0, -2, 24, 4);
    ctx.restore();
    // lantern glow dot
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(x - p.face * 12, y + 6 + bob, 3.5, 0, 6.3); ctx.fill();
  }

  function drawNight(state, cam) {
    const dark = darknessOf(state.time);
    if (dark <= 0.01) return;
    ctx.fillStyle = `rgba(10,16,48,${0.62 * dark})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // stars
    ctx.fillStyle = `rgba(255,255,255,${0.8 * dark})`;
    for (let i = 0; i < 70; i++) {
      const sx = hash(i * 7.3) * VIEW.width; const sy = hash(i * 13.7) * VIEW.height * 0.5;
      ctx.fillRect(sx, sy, 2, 2);
    }
    // warm light pools: cut holes with radial gradients
    ctx.globalCompositeOperation = 'lighter';
    function glow(wx, wy, radius, alpha) {
      const x = wx - cam.x; const y = wy - cam.y;
      const g = ctx.createRadialGradient(x, y, 4, x, y, radius);
      g.addColorStop(0, `rgba(255,170,70,${alpha * dark})`);
      g.addColorStop(1, 'rgba(255,170,70,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, radius, 0, 6.3); ctx.fill();
    }
    for (const b of state.builds) {
      if (b.type === 'campfire') glow(b.x, b.y, 150, 0.5);
      if (b.type === 'torch') glow(b.x, b.y - 26, 95, 0.42);
    }
    glow(state.player.x, state.player.y, 78, 0.30);
    ctx.globalCompositeOperation = 'source-over';
  }

  function bar(x, y, w, frac, color, label, value) {
    ctx.fillStyle = 'rgba(10,14,20,0.72)';
    roundRect(ctx, x - 4, y - 4, w + 8, 30, 8); ctx.fill();
    ctx.fillStyle = '#e9f2e4';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(label, x, y + 8);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(x + 58, y, w - 58, 10);
    ctx.fillStyle = color;
    ctx.fillRect(x + 58, y, (w - 58) * Math.max(0, Math.min(1, frac)), 10);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(value, x + 58, y + 22);
  }

  function drawHud(state, best) {
    const p = state.player;
    bar(16, 16, 250, p.health / PLAYER.maxHealth, '#e85d5d', 'HEALTH', `${Math.ceil(p.health)} / 100`);
    bar(16, 54, 250, p.hunger / PLAYER.maxHunger, '#f2a541', 'HUNGER', `${Math.ceil(p.hunger)} / 100`);

    // Clock: day count, phase, sun/moon arc
    ctx.fillStyle = 'rgba(10,14,20,0.72)';
    roundRect(ctx, VIEW.width - 236, 12, 220, 62, 10); ctx.fill();
    const phase = phaseOf(state.time);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`Day ${state.day} — ${phase === 'day' ? 'Daytime' : phase === 'night' ? 'Night' : 'Dawn'}`, VIEW.width - 222, 36);
    ctx.font = '11px system-ui, sans-serif'; ctx.fillStyle = '#cfe3ff';
    ctx.fillText(phase === 'night' ? 'Gloomlings are out. Stay near firelight.' : 'Gather, eat and build before dark.', VIEW.width - 222, 54);
    const frac = state.time / CYCLE;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(VIEW.width - 48, 44, 16, Math.PI, 0); ctx.stroke();
    const ang = Math.PI + frac * Math.PI * 2;
    ctx.fillStyle = phase === 'night' ? '#dfe9ff' : '#ffd166';
    ctx.beginPath(); ctx.arc(VIEW.width - 48 + Math.cos(ang) * 16, 44 + Math.sin(ang) * 16, 5, 0, 6.3); ctx.fill();

    // Inventory slots
    const items = [
      ['wood', '#a06a3d', 'Wood'], ['stone', '#9aa1a9', 'Stone'], ['berry', '#c73e6d', 'Berry'], ['fiber', '#7fae56', 'Fiber'],
    ];
    const iw = 86; const ix = (VIEW.width - iw * 4 - 18) / 2; const iy = VIEW.height - 64;
    ctx.fillStyle = 'rgba(10,14,20,0.72)';
    roundRect(ctx, ix - 8, iy - 8, iw * 4 + 34, 56, 10); ctx.fill();
    items.forEach(([key, color, label], i) => {
      const x = ix + i * (iw + 6);
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      roundRect(ctx, x, iy, iw, 40, 7); ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(x + 14, iy + 20, 8, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText(`${label} ×${state.inv[key]}`, x + 27, iy + 25);
    });

    // Build menu + controls (left bottom)
    ctx.fillStyle = 'rgba(10,14,20,0.66)';
    roundRect(ctx, 12, VIEW.height - 118, 252, 104, 10); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('BUILD (click places it near you)', 22, VIEW.height - 96);
    ctx.fillStyle = '#e9f2e4'; ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('[1] Campfire — 3 wood + 2 stone', 22, VIEW.height - 76);
    ctx.fillText('[2] Wood wall — 2 wood', 22, VIEW.height - 58);
    ctx.fillText('[3] Torch post — 1 wood + 1 fiber', 22, VIEW.height - 40);
    ctx.fillStyle = '#bcd3ea'; ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('WASD move · Click/E gather · Space fight · Q eat · P pause', 22, VIEW.height - 22);

    if (best > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(`Best: ${best} day${best === 1 ? '' : 's'}`, VIEW.width - 92, VIEW.height - 14);
    }

    // Message toast
    if (state.messageT > 0 && state.message) {
      ctx.font = 'bold 14px system-ui, sans-serif';
      const w = ctx.measureText(state.message).width + 28;
      ctx.fillStyle = 'rgba(10,14,20,0.78)';
      roundRect(ctx, (VIEW.width - w) / 2, 88, w, 32, 9); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText(state.message, (VIEW.width - w) / 2 + 14, 109);
    }

    // Low-health vignette
    if (p.health < 30) {
      ctx.fillStyle = `rgba(180,20,20,${0.22 * (1 - p.health / 30)})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
  }

  function drawFloaters(state, cam) {
    ctx.font = 'bold 13px system-ui, sans-serif';
    for (const f of state.floaters) {
      ctx.globalAlpha = Math.max(0, 1 - f.t / 1.4);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x - cam.x - 18, f.y - cam.y);
    }
    ctx.globalAlpha = 1;
  }

  function panel(title, lines, footer) {
    ctx.fillStyle = 'rgba(8,12,20,0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = 'rgba(16,24,36,0.94)';
    roundRect(ctx, VIEW.width / 2 - 320, 78, 640, 356, 18); ctx.fill();
    ctx.strokeStyle = '#ffb35c'; ctx.lineWidth = 2;
    roundRect(ctx, VIEW.width / 2 - 320, 78, 640, 356, 18); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166'; ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(title, VIEW.width / 2, 148);
    ctx.fillStyle = '#e9f2e4'; ctx.font = '16px system-ui, sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 186 + i * 24));
    ctx.fillStyle = '#9fd0ff'; ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(footer, VIEW.width / 2, 408);
    ctx.textAlign = 'left';
  }

  function draw(state, screen, best, nowSeconds) {
    const t = nowSeconds || 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#101820';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, VIEW.width, VIEW.height); ctx.clip();

    const cam = cameraFor(state);
    drawGround(state, cam);

    // Y-sorted world objects
    const drawables = [];
    for (const r of state.resources) drawables.push({ y: r.y, fn: () => drawResource(r, cam, t) });
    for (const b of state.builds) drawables.push({ y: b.y, fn: () => drawBuild(b, cam, t) });
    for (const c of state.creatures) drawables.push({ y: c.y, fn: () => drawCreature(c, cam) });
    drawables.push({ y: state.player.y, fn: () => drawPlayer(state, cam, t) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.fn();

    drawNight(state, cam);
    drawFloaters(state, cam);
    drawHud(state, best);

    if (screen === SCREEN_TITLE) {
      panel('EMBER HOLLOW', [
        'A tiny survival game in a strange little hollow.',
        '',
        'Move: WASD or arrow keys   Gather / fight: mouse click, E or Space',
        'Eat berries: Q   Build: 1 campfire · 2 wall · 3 torch   Pause: P',
        '',
        'Chop trees, mine rocks, pick berries. Eat before hunger empties.',
        'Build a campfire before night — gloomlings bite in the dark.',
        'How many days can you last?',
      ], 'Press Enter, Space, or click to start');
    } else if (screen === SCREEN_PAUSED) {
      panel('PAUSED', ['The hollow waits for you.'], 'Press P or Enter to keep playing');
    } else if (screen === SCREEN_OVER) {
      panel('THE HOLLOW CLAIMS YOU', [
        `You survived to day ${state.day}.`,
        `Gathered ${state.stats.gathered} · Built ${state.stats.built} · Gloomlings down ${state.stats.kills} · Berries eaten ${state.stats.eaten}`,
        best > 0 ? `Best run: ${best} day${best === 1 ? '' : 's'}` : '',
      ], 'Press Enter, Space, or click to try again');
    }
    ctx.restore();
  }

  return { draw, resize, cameraFor, toWorld(screenX, screenY, state) {
    const rect = canvas.getBoundingClientRect();
    const px = (screenX / rect.width) * canvas.width;
    const py = (screenY / rect.height) * canvas.height;
    const vx = (px - ox) / scale; const vy = (py - oy) / scale;
    const cam = cameraFor(state);
    return { x: vx + cam.x, y: vy + cam.y };
  } };
}
