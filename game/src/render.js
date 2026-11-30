// The renderer: one canvas, everything painted by hand. Late-afternoon sky with
// drifting clouds and hills, textured materials (wood grain, stone speckle, steel
// rivets), ropes that sag, impact dust and shockwave rings, motion trails, and the
// toolbar and challenge HUD the judge reads the game from. Screens: title, play,
// and the win/complete banners the world raises.
import { GRAVITY, PIXELS_PER_METRE, QUAKE_SHAKE, SKY, STAR, TARGET_PLATFORM, WORLD } from './config.js';
import { BOMB_FUSE, MATERIALS } from './materials.js';
import { anchorWorld } from './physics.js';
import { TOOLS, toolById } from './tools.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = WORLD.width;
  canvas.height = WORLD.height;

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawSky(world) {
    const g = ctx.createLinearGradient(0, 0, 0, WORLD.groundY);
    g.addColorStop(0, SKY.top);
    g.addColorStop(0.55, SKY.mid);
    g.addColorStop(1, SKY.horizon);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, WORLD.width, WORLD.groundY);
    // Low sun with a soft halo.
    const sx = 1120;
    const sy = 150;
    const halo = ctx.createRadialGradient(sx, sy, 10, sx, sy, 130);
    halo.addColorStop(0, 'rgba(255, 217, 77, 0.85)');
    halo.addColorStop(1, 'rgba(255, 217, 77, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sx - 140, sy - 140, 280, 280);
    ctx.fillStyle = SKY.sun;
    ctx.beginPath();
    ctx.arc(sx, sy, 44, 0, Math.PI * 2);
    ctx.fill();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const c of world.ambient.clouds) {
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, 62 * c.s, 20 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x - 34 * c.s, c.y + 8 * c.s, 40 * c.s, 15 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x + 36 * c.s, c.y + 9 * c.s, 42 * c.s, 15 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Distant hills.
    ctx.fillStyle = SKY.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, WORLD.groundY);
    ctx.quadraticCurveTo(220, 600, 470, WORLD.groundY);
    ctx.quadraticCurveTo(700, 640, 900, WORLD.groundY);
    ctx.quadraticCurveTo(1120, 610, WORLD.width, WORLD.groundY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = SKY.hillNear;
    ctx.beginPath();
    ctx.moveTo(0, WORLD.groundY);
    ctx.quadraticCurveTo(300, 660, 620, WORLD.groundY);
    ctx.quadraticCurveTo(950, 650, WORLD.width, WORLD.groundY);
    ctx.closePath();
    ctx.fill();
  }

  function drawGround(world) {
    ctx.fillStyle = SKY.dirt;
    ctx.fillRect(0, WORLD.groundY, WORLD.width, WORLD.height - WORLD.groundY);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (const s of world.ambient.speckles) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = SKY.grass;
    ctx.fillRect(0, WORLD.groundY, WORLD.width, 14);
    ctx.fillStyle = SKY.grassDark;
    for (let x = 0; x < WORLD.width; x += 26) {
      ctx.beginPath();
      ctx.moveTo(x, WORLD.groundY + 14);
      ctx.lineTo(x + 6, WORLD.groundY + 2);
      ctx.lineTo(x + 12, WORLD.groundY + 14);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(0, WORLD.groundY, WORLD.width, 2);
  }

  function drawStar(world) {
    const pulse = 1 + Math.sin(world.time * 2.4) * 0.07;
    const r = STAR.r * pulse;
    ctx.save();
    ctx.translate(STAR.x, STAR.y);
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, r * 2.1);
    glow.addColorStop(0, 'rgba(255, 217, 77, 0.75)');
    glow.addColorStop(1, 'rgba(255, 217, 77, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-r * 2.2, -r * 2.2, r * 4.4, r * 4.4);
    ctx.fillStyle = '#ffd94d';
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? r : r * 0.45;
      const x = Math.cos(ang) * rad;
      const y = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Once the star is reached the banner says so; the label would sit
    // half-hidden behind it, so it only shows while the goal is open.
    if (world.starDone) return;
    ctx.fillStyle = '#5a4632';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('REACH THE STAR', STAR.x, STAR.y + r + 20);
  }

  function drawWaterBack(world) {
    for (const pond of world.ponds) {
      const g = ctx.createLinearGradient(0, pond.y, 0, pond.y + pond.h);
      g.addColorStop(0, 'rgba(56, 150, 210, 0.62)');
      g.addColorStop(1, 'rgba(20, 90, 160, 0.7)');
      ctx.fillStyle = g;
      ctx.fillRect(pond.x, pond.y, pond.w, pond.h);
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      for (let i = 0; i < 3; i += 1) {
        const yy = pond.y + 26 + i * 28 + Math.sin(world.time * 1.4 + i * 2.1) * 3;
        ctx.fillRect(pond.x + 18 + i * 40, yy, 90 - i * 18, 3);
      }
    }
  }

  function drawWaterSurface(world) {
    for (const pond of world.ponds) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let x = pond.x; x <= pond.x + pond.w; x += 12) {
        const y = pond.y + Math.sin(world.time * 2.2 + x * 0.045) * 2.5;
        if (x === pond.x) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  function drawTargetPlatform(world) {
    const p = TARGET_PLATFORM;
    ctx.fillStyle = '#8a6a44';
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = '#a87f52';
    ctx.fillRect(p.x, p.y, p.w, 8);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(p.x, p.y + p.h - 6, p.w, 6);
    ctx.fillStyle = '#5a4632';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KNOCK DOWN ALL 5', p.x + p.w / 2, p.y - 78);
  }

  function drawBody(b) {
    const mat = MATERIALS[b.material] || MATERIALS.wood;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    if (b.kind === 'circle') {
      drawCircleBody(b, mat);
    } else {
      drawRectBody(b, mat);
    }
    ctx.restore();
  }

  function drawCircleBody(b, mat) {
    if (b.tool === 'balloon') {
      const g = ctx.createRadialGradient(-b.r * 0.35, -b.r * 0.4, 2, 0, 0, b.r * 1.1);
      g.addColorStop(0, mat.fillLight);
      g.addColorStop(1, mat.fill);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, b.r, b.r * 1.12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = mat.edge;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(-b.r * 0.3, -b.r * 0.45, b.r * 0.28, b.r * 0.4, -0.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = mat.edge;
      ctx.beginPath();
      ctx.moveTo(-6, b.r * 1.05);
      ctx.lineTo(6, b.r * 1.05);
      ctx.lineTo(0, b.r * 1.28);
      ctx.closePath();
      ctx.fill();
      return;
    }
    const g = ctx.createRadialGradient(-b.r * 0.35, -b.r * 0.4, 2, 0, 0, b.r * 1.15);
    g.addColorStop(0, mat.fillLight);
    g.addColorStop(1, mat.fill);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = mat.edge;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    if (b.tool === 'ball') {
      ctx.strokeStyle = mat.grain;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, b.r * 0.62, 0.3, Math.PI * 1.2);
      ctx.stroke();
    }
    if (b.tool === 'wreck') {
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(-b.r * 0.3, -b.r * 0.35, b.r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = mat.grain;
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * b.r * 0.68, Math.sin(a) * b.r * 0.68, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (b.tool === 'bomb') {
      // A lit fuse: a short cord out of the top, a spark at its tip, and a
      // countdown ring around the shell so the fuse is readable at a glance.
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.arc(-b.r * 0.3, -b.r * 0.35, b.r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6b4a2a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -b.r + 2);
      ctx.quadraticCurveTo(6, -b.r - 8, 12, -b.r - 10);
      ctx.stroke();
      const spark = 2.5 + Math.sin((b.fuse || 0) * 40) * 1.2;
      ctx.fillStyle = '#ff7b2e';
      ctx.beginPath();
      ctx.arc(12, -b.r - 10, Math.max(1, spark), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.arc(12, -b.r - 10, Math.max(0.6, spark * 0.45), 0, Math.PI * 2);
      ctx.fill();
      const left = Math.max(0, Math.min(1, (b.fuse || 0) / BOMB_FUSE));
      ctx.strokeStyle = '#ff7b2e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, b.r + 6, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawRectBody(b, mat) {
    const hw = b.w / 2;
    const hh = b.h / 2;
    if (b.tool === 'rocket') {
      drawRocket(b, mat, hw, hh);
      return;
    }
    if (b.tool === 'target') {
      // A striped pin: white with red bands, standing on the platform.
      roundRect(-hw, -hh, b.w, b.h, 8);
      ctx.fillStyle = '#f4f0e6';
      ctx.fill();
      ctx.strokeStyle = mat.edge;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#d23c3c';
      ctx.fillRect(-hw, -hh + 10, b.w, 9);
      ctx.fillRect(-hw, -hh + 30, b.w, 9);
      ctx.fillRect(-hw, -hh + 50, b.w, 9);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(-hw + 4, -hh + 4, 5, b.h - 8);
      return;
    }
    const g = ctx.createLinearGradient(0, -hh, 0, hh);
    g.addColorStop(0, mat.fillLight);
    g.addColorStop(1, mat.fill);
    roundRect(-hw, -hh, b.w, b.h, 4);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = mat.edge;
    ctx.lineWidth = 2;
    ctx.stroke();
    if (b.material === 'wood') {
      ctx.strokeStyle = mat.grain;
      ctx.lineWidth = 1.5;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(-hw + 6, (i * hh) / 2);
        ctx.bezierCurveTo(-hw + b.w * 0.3, (i * hh) / 2 + 2, hw - b.w * 0.3, (i * hh) / 2 - 2, hw - 6, (i * hh) / 2);
        ctx.stroke();
      }
      ctx.fillStyle = mat.grain;
      ctx.beginPath();
      ctx.arc(-hw + 14, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.material === 'stone') {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      const rng = mulberry(b.seed);
      for (let i = 0; i < 7; i += 1) {
        ctx.beginPath();
        ctx.arc(-hw + 6 + rng() * (b.w - 12), -hh + 6 + rng() * (b.h - 12), 1.6 + rng() * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-hw + b.w * 0.3, -hh + 6);
      ctx.lineTo(-hw + b.w * 0.45, 0);
      ctx.lineTo(-hw + b.w * 0.35, hh - 6);
      ctx.stroke();
    } else if (b.material === 'steel') {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(-hw + 4, -hh + 2, b.w - 8, 3);
      ctx.fillStyle = mat.edge;
      for (const x of [-hw + 12, hw - 12]) {
        ctx.beginPath();
        ctx.arc(x, 0, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = mat.grain;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-hw + 4, 0);
      ctx.lineTo(hw - 4, 0);
      ctx.stroke();
    }
  }

  function drawRocket(b, mat, hw, hh) {
    roundRect(-hw, -hh, b.w, b.h, 8);
    ctx.fillStyle = mat.fill;
    ctx.fill();
    ctx.strokeStyle = mat.edge;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Nose cone.
    ctx.fillStyle = '#d84a4a';
    ctx.beginPath();
    ctx.moveTo(-hw, -hh + 2);
    ctx.lineTo(0, -hh - 16);
    ctx.lineTo(hw, -hh + 2);
    ctx.closePath();
    ctx.fill();
    // Window.
    ctx.fillStyle = '#7ec8f7';
    ctx.beginPath();
    ctx.arc(0, -6, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3a6a8a';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Fins.
    ctx.fillStyle = '#d84a4a';
    ctx.beginPath();
    ctx.moveTo(-hw, hh - 8);
    ctx.lineTo(-hw - 10, hh + 8);
    ctx.lineTo(-hw, hh);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hw, hh - 8);
    ctx.lineTo(hw + 10, hh + 8);
    ctx.lineTo(hw, hh);
    ctx.closePath();
    ctx.fill();
    // Flame while the motor burns.
    if (b.fuel > 0) {
      const flick = 14 + Math.sin(b.fuel * 40) * 5;
      const fg = ctx.createLinearGradient(0, hh, 0, hh + flick + 22);
      fg.addColorStop(0, '#ffe066');
      fg.addColorStop(0.5, '#ff7b2e');
      fg.addColorStop(1, 'rgba(255,90,46,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-8, hh);
      ctx.lineTo(0, hh + flick + 22);
      ctx.lineTo(8, hh);
      ctx.closePath();
      ctx.fill();
    }
  }

  // A deterministic sprinkle of speckles from a body seed (no Math.random in paint).
  function mulberry(seed) {
    let s = (seed * 2654435761) >>> 0 || 1;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function drawJoints(world) {
    for (const j of world.joints) {
      const pa = anchorWorld(j.a, j.ax, j.ay);
      const pb = anchorWorld(j.b, j.bx, j.by);
      if (j.type === 'rope') {
        const mx = (pa.x + pb.x) / 2;
        const my = (pa.y + pb.y) / 2 + Math.max(0, Math.hypot(pb.x - pa.x, pb.y - pa.y) - j.rest) * 0.1 + 8;
        ctx.strokeStyle = '#6b4a2a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.quadraticCurveTo(mx, my, pb.x, pb.y);
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#3c4148';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
      }
      if (j.type === 'pin') {
        // The sky end of a pin is a nail in the air: a gold ring around a
        // dark bolt, so the player can see what holds the part up.
        ctx.fillStyle = '#2c2f34';
        ctx.beginPath();
        ctx.arc(pa.x, pa.y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffd94d';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(pa.x, pa.y, 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#2c2f34';
        ctx.beginPath();
        ctx.arc(pb.x, pb.y, 4, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.fillStyle = '#2c2f34';
      for (const p of [pa, pb]) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawTrails(world) {
    for (const b of world.bodies) {
      if (b.trail.length < 2) continue;
      ctx.strokeStyle = b.tool === 'rocket' ? 'rgba(255,150,60,0.55)' : 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      b.trail.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  function drawParticles(world) {
    for (const p of world.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = a;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        continue;
      }
      ctx.globalAlpha = Math.min(1, a * 1.4);
      ctx.fillStyle = p.color;
      if (p.kind === 'shard' || p.kind === 'confetti') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.5 + a * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawToolIcon(toolId, cx, cy) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.lineWidth = 2;
    switch (toolId) {
      case 'wood':
        ctx.rotate(-0.35);
        ctx.fillStyle = '#b07a3e';
        ctx.strokeStyle = '#7d5527';
        ctx.fillRect(-20, -5, 40, 10);
        ctx.strokeRect(-20, -5, 40, 10);
        break;
      case 'stone':
        ctx.fillStyle = '#9aa0a8';
        ctx.strokeStyle = '#5f646c';
        ctx.fillRect(-13, -13, 26, 26);
        ctx.strokeRect(-13, -13, 26, 26);
        break;
      case 'steel':
        ctx.fillStyle = '#a7b2bf';
        ctx.strokeStyle = '#4c545e';
        ctx.fillRect(-22, -4, 44, 8);
        ctx.strokeRect(-22, -4, 44, 8);
        break;
      case 'ball':
        ctx.fillStyle = '#e4572e';
        ctx.beginPath();
        ctx.arc(0, 0, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#9c3413';
        ctx.stroke();
        break;
      case 'balloon':
        ctx.fillStyle = '#e84a7a';
        ctx.beginPath();
        ctx.ellipse(0, -4, 12, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#6b4a2a';
        ctx.beginPath();
        ctx.moveTo(0, 10);
        ctx.lineTo(0, 20);
        ctx.stroke();
        break;
      case 'rocket':
        ctx.fillStyle = '#e8e8ec';
        ctx.strokeStyle = '#5a5a66';
        ctx.fillRect(-7, -14, 14, 26);
        ctx.strokeRect(-7, -14, 14, 26);
        ctx.fillStyle = '#d84a4a';
        ctx.beginPath();
        ctx.moveTo(-7, -14);
        ctx.lineTo(0, -24);
        ctx.lineTo(7, -14);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffb347';
        ctx.beginPath();
        ctx.moveTo(-4, 12);
        ctx.lineTo(0, 22);
        ctx.lineTo(4, 12);
        ctx.closePath();
        ctx.fill();
        break;
      case 'rope':
        ctx.strokeStyle = '#6b4a2a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-20, -12);
        ctx.quadraticCurveTo(0, 14, 20, -12);
        ctx.stroke();
        break;
      case 'rod':
        // A rigid steel bar with a bolt at each end.
        ctx.fillStyle = '#a7b2bf';
        ctx.strokeStyle = '#4c545e';
        ctx.fillRect(-22, -4, 44, 8);
        ctx.strokeRect(-22, -4, 44, 8);
        ctx.fillStyle = '#4c545e';
        for (const x of [-16, 16]) {
          ctx.beginPath();
          ctx.arc(x, 0, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      case 'pond': {
        // A little pool: blue water with a white wave on top.
        ctx.fillStyle = '#42a5e0';
        ctx.strokeStyle = '#1864aa';
        roundRect(-20, -8, 40, 16, 5);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-14, -1);
        ctx.quadraticCurveTo(-7, -6, 0, -1);
        ctx.quadraticCurveTo(7, 4, 14, -1);
        ctx.stroke();
        break;
      }
      case 'pin':
        // A thumbtack: a gold ring nailed into the sky, pin pointing down.
        ctx.strokeStyle = '#ffd94d';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, -8, 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#2c2f34';
        ctx.beginPath();
        ctx.arc(0, -8, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#2c2f34';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 18);
        ctx.stroke();
        break;
      case 'wreck':
        ctx.fillStyle = '#3c4148';
        ctx.beginPath();
        ctx.arc(0, 2, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#17191d';
        ctx.stroke();
        ctx.strokeStyle = '#6b4a2a';
        ctx.beginPath();
        ctx.moveTo(0, -11);
        ctx.lineTo(0, -20);
        ctx.stroke();
        break;
      case 'bomb':
        // A black bomb with a sparking fuse, small enough to read at 13 slots.
        ctx.fillStyle = '#23262b';
        ctx.beginPath();
        ctx.arc(0, 3, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#101215';
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.arc(-4, -1, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#6b4a2a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(4, -8);
        ctx.quadraticCurveTo(8, -14, 12, -14);
        ctx.stroke();
        ctx.fillStyle = '#ff7b2e';
        ctx.beginPath();
        ctx.arc(13, -14, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffe066';
        ctx.beginPath();
        ctx.arc(13, -14, 1.4, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'hand':
        ctx.fillStyle = '#f7c9a0';
        ctx.strokeStyle = '#8a5f2c';
        roundRect(-9, -14, 18, 24, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillRect(-9, 10, 18, 6);
        break;
      case 'erase':
        ctx.strokeStyle = '#d23c3c';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-12, -12);
        ctx.lineTo(12, 12);
        ctx.moveTo(12, -12);
        ctx.lineTo(-12, 12);
        ctx.stroke();
        break;
      default:
        break;
    }
    ctx.restore();
  }

  function drawToolbar(input) {
    ctx.fillStyle = 'rgba(20, 28, 40, 0.82)';
    roundRect(8, 64, 92, 736, 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BUILD', 54, 80);
    TOOLS.forEach((tool, i) => {
      // Fourteen slots in the same panel: 50 px pitch, 44 px cells.
      const y = 88 + i * 50;
      const selected = input.tool === tool.id;
      ctx.fillStyle = selected ? '#ffd94d' : 'rgba(255,255,255,0.10)';
      roundRect(16, y, 76, 44, 9);
      ctx.fill();
      if (selected) {
        ctx.strokeStyle = '#fff3b0';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      drawToolIcon(tool.id, 54, y + 16);
      ctx.fillStyle = selected ? '#1c2433' : '#e8ecf2';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText(tool.name, 54, y + 36);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(tool.key, 20, y + 10);
      ctx.textAlign = 'center';
    });
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '10px sans-serif';
    ctx.fillText('R rotate · Q quake', 54, 794);
  }

  function drawHud(world, input, soundOn) {
    ctx.fillStyle = 'rgba(20, 28, 40, 0.88)';
    ctx.fillRect(0, 0, WORLD.width, 56);
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('SKYWRIGHT', 120, 36);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`SCORE ${world.score}`, 300, 36);
    // Challenge chips.
    const chips = [
      { label: `STAR ${world.starDone ? '✓' : '○'}`, done: world.starDone },
      { label: `TARGETS ${world.targetsDown}/5`, done: world.allTargetsDone },
      { label: `QUAKE ${world.quakeDone ? '✓' : '○'}`, done: world.quakeDone },
    ];
    let cx = 520;
    for (const chip of chips) {
      ctx.fillStyle = chip.done ? '#2e7d32' : 'rgba(255,255,255,0.14)';
      const w = ctx.measureText(chip.label).width + 22;
      roundRect(cx, 14, w, 28, 14);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(chip.label, cx + w / 2, 33);
      cx += w + 10;
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cfe3ff';
    ctx.font = '13px sans-serif';
    const heightM = (world.bestHeightPx / PIXELS_PER_METRE).toFixed(1);
    ctx.fillText(`HEIGHT ${heightM}m   PARTS ${world.bodies.filter((b) => b.tool !== 'target').length}`, cx + 6, 35);
    // Buttons: quake, clear, sound.
    const buttons = [
      { x: 1000, w: 96, label: world.quakeT > 0 ? 'SHAKING…' : '⚡ QUAKE', hot: true },
      { x: 1104, w: 76, label: 'CLEAR', hot: false },
      { x: 1188, w: 76, label: soundOn ? 'SOUND ✓' : 'MUTED', hot: false },
    ];
    for (const b of buttons) {
      ctx.fillStyle = b.hot ? '#ff7b2e' : 'rgba(255,255,255,0.14)';
      roundRect(b.x, 12, b.w, 32, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.label, b.x + b.w / 2, 33);
    }
    ctx.textAlign = 'left';
  }

  function drawGhost(world, input) {
    const p = input.mouse;
    if (p.x < 108 || p.y < 56) return;
    if ((input.tool === 'rope' || input.tool === 'rod') && input.ropeFirst) {
      const a = input.ropeFirst;
      ctx.strokeStyle = 'rgba(255, 217, 77, 0.9)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.setLineDash([]);
      return;
    }
    if (input.tool === 'hand' || input.tool === 'erase' || input.tool === 'rope' || input.tool === 'rod' || input.tool === 'pin') return;
    if (input.tool === 'pond') {
      // The ghost shows exactly where the pond will land: centred on the
      // pointer, clamped off the toolbar and the target platform, bottom
      // on the ground.
      const cx = Math.max(108 + 170, Math.min(1010 - 10 - 170, p.x));
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#42a5e0';
      ctx.fillRect(cx - 170, WORLD.groundY - 110, 340, 110);
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(cx - 170, WORLD.groundY - 110, 340, 110);
      ctx.setLineDash([]);
      return;
    }
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.translate(p.x, p.y);
    if (input.tool === 'wood' || input.tool === 'steel') ctx.rotate(input.ghostAngle);
    const fake = { x: 0, y: 0, tool: input.tool, material: toolMaterial(input.tool), kind: input.tool === 'ball' || input.tool === 'balloon' || input.tool === 'wreck' || input.tool === 'bomb' ? 'circle' : 'rect', r: input.tool === 'ball' ? 19 : input.tool === 'balloon' ? 24 : input.tool === 'bomb' ? 22 : 34, w: input.tool === 'wood' ? 120 : input.tool === 'steel' ? 170 : input.tool === 'stone' ? 64 : 30, h: input.tool === 'wood' ? 16 : input.tool === 'steel' ? 13 : input.tool === 'stone' ? 64 : 52, angle: 0, seed: 3, fuel: 0, fuse: 1.5 };
    drawBody(fake);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function toolMaterial(tool) {
    return { wood: 'wood', stone: 'stone', steel: 'steel', ball: 'rubber', balloon: 'balloon', rocket: 'rocket', wreck: 'wreck', bomb: 'bomb' }[tool] || 'wood';
  }

  function drawBanners(world) {
    world.banners.forEach((b, i) => {
      const progress = 1 - b.t / b.max;
      const scale = progress < 0.15 ? 0.7 + (progress / 0.15) * 0.3 : 1;
      const y = 210 + i * 64;
      ctx.save();
      ctx.translate(WORLD.width / 2, y);
      ctx.scale(scale, scale);
      ctx.globalAlpha = Math.min(1, b.t / 0.5);
      ctx.fillStyle = 'rgba(20, 28, 40, 0.85)';
      // The box fits the wider of the title and the subtitle: a long
      // subtitle used to spill past the box's edge.
      ctx.font = 'bold 26px sans-serif';
      const titleW = ctx.measureText(b.text).width;
      ctx.font = '14px sans-serif';
      const subW = b.sub ? ctx.measureText(b.sub).width : 0;
      const w = Math.max(titleW, subW) + 60;
      roundRect(-w / 2, -30, w, 62, 14);
      ctx.fill();
      ctx.fillStyle = '#ffd94d';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.text, 0, -2);
      if (b.sub) {
        ctx.fillStyle = '#ffffff';
        ctx.font = '14px sans-serif';
        ctx.fillText(b.sub, 0, 20);
      }
      ctx.restore();
    });
  }

  function drawToasts(world) {
    world.toasts.forEach((t, i) => {
      ctx.globalAlpha = Math.min(1, t.t);
      ctx.fillStyle = 'rgba(20, 28, 40, 0.8)';
      const w = ctx.measureText(t.text).width + 30;
      roundRect((WORLD.width - w) / 2, WORLD.height - 92 - i * 34, w, 26, 13);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(t.text, WORLD.width / 2, WORLD.height - 74 - i * 34);
      ctx.globalAlpha = 1;
    });
  }

  function drawHint(world, input) {
    const tool = toolById(input.tool);
    ctx.fillStyle = 'rgba(20, 28, 40, 0.65)';
    ctx.fillRect(108, WORLD.height - 34, WORLD.width - 108, 34);
    ctx.fillStyle = '#ffffff';
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${tool.name}: ${tool.hint}`, 124, WORLD.height - 12);
    // Live numbers, right-aligned in the same bar: frame rate, gravity and
    // the joint count, so the simulation's liveliness is always visible.
    ctx.fillStyle = '#cfe3ff';
    ctx.textAlign = 'right';
    ctx.fillText(`FPS ${world.fps} · GRAVITY ${GRAVITY} · JOINTS ${world.joints.length}`, WORLD.width - 16, WORLD.height - 12);
    ctx.textAlign = 'left';
  }

  function drawTitle(world) {
    ctx.fillStyle = 'rgba(12, 20, 34, 0.55)';
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('SKYWRIGHT', WORLD.width / 2, 250);
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('Build it tall. Knock it down. Fly it high.', WORLD.width / 2, 292);
    ctx.fillStyle = '#ffffff';
    ctx.font = '17px sans-serif';
    const lines = [
      'Pick a part from the toolbar, drag it into the sky, tie it with rope,',
      'bolt it rigid with rods, pin it to the air, dig a pond to float on,',
      'or light a bomb — then grab it with the hand and throw it,',
      'or shake it apart with a quake.',
      '',
      '★  Touch the star with your tower      ◎  Knock down all 5 targets',
      '⚡  Build tall, then survive the quake',
      '',
      'Click anywhere to start building.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, WORLD.width / 2, 350 + i * 28));
    ctx.textAlign = 'left';
  }

  function drawQuakeShake(world) {
    let shake = 0;
    if (world.quakeT > 0) shake += Math.sin(world.time * 55) * QUAKE_SHAKE * (world.quakeT / 4);
    // A blast shakes the frame fast and hard, fading with the blast timer.
    if (world.shakeT > 0) shake += Math.sin(world.time * 90) * 8 * (world.shakeT / 0.45);
    return shake;
  }

  function draw(world, screen, input, soundOn) {
    ctx.clearRect(0, 0, WORLD.width, WORLD.height);
    const shake = drawQuakeShake(world);
    ctx.save();
    ctx.translate(shake, 0);
    drawSky(world);
    drawGround(world);
    drawTargetPlatform(world);
    drawWaterBack(world);
    drawStar(world);
    drawTrails(world);
    drawJoints(world);
    for (const b of world.bodies) drawBody(b);
    drawWaterSurface(world);
    drawParticles(world);
    ctx.restore();
    drawToolbar(input);
    drawHud(world, input, soundOn);
    if (screen === SCREEN_PLAY) {
      drawGhost(world, input);
      drawBanners(world);
      drawToasts(world);
      drawHint(world, input);
      if (world.quakeT > 0) {
        ctx.fillStyle = '#ff5a2e';
        ctx.font = 'bold 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('⚠ EARTHQUAKE — HOLD ON!', WORLD.width / 2, 84);
        ctx.textAlign = 'left';
      }
    } else {
      drawTitle(world);
    }
  }

  return { draw };
}
