// Particles: dust puffs, flying shards, shockwave rings, rocket exhaust trails and
// win confetti. Everything is spawned through these helpers so the renderer only
// ever draws what this list holds, and the world can seed the same bursts in a
// screenshot scene as in live play.
export function createParticles() {
  return [];
}

function push(list, p) {
  if (list.length > 420) list.splice(0, list.length - 420);
  list.push(p);
}

export function spawnDust(list, x, y, count, rng) {
  for (let i = 0; i < count; i += 1) {
    const a = rng.range(-Math.PI, 0);
    const sp = rng.range(30, 160);
    push(list, {
      kind: 'dust', x, y: y - 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
      life: rng.range(0.35, 0.8), maxLife: 0.8, size: rng.range(4, 10),
      color: rng.pick(['#cbb693', '#b39b78', '#d8c9a8']),
    });
  }
}

export function spawnShards(list, x, y, count, color, rng) {
  for (let i = 0; i < count; i += 1) {
    const a = rng.range(0, Math.PI * 2);
    const sp = rng.range(90, 340);
    push(list, {
      kind: 'shard', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120,
      life: rng.range(0.4, 0.9), maxLife: 0.9, size: rng.range(3, 8),
      color, rot: rng.range(0, Math.PI * 2), vr: rng.range(-9, 9),
    });
  }
}

export function spawnRing(list, x, y, color) {
  push(list, { kind: 'ring', x, y, vx: 0, vy: 0, life: 0.45, maxLife: 0.45, size: 6, color });
}

export function spawnExhaust(list, x, y, vx, vy, rng) {
  push(list, {
    kind: 'flame', x: x + rng.range(-3, 3), y: y + rng.range(-2, 2),
    vx: vx + rng.range(-25, 25), vy: vy + rng.range(60, 140),
    life: rng.range(0.18, 0.34), maxLife: 0.34, size: rng.range(5, 10),
    color: rng.pick(['#ffb347', '#ff7b2e', '#ffe066', '#ff5a2e']),
  });
}

/** A bomb's fireball: big hot flame particles bursting out in all directions. */
export function spawnFireball(list, x, y, count, rng) {
  for (let i = 0; i < count; i += 1) {
    const a = rng.range(0, Math.PI * 2);
    const sp = rng.range(60, 420);
    push(list, {
      kind: 'flame', x: x + rng.range(-8, 8), y: y + rng.range(-8, 8),
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 90,
      life: rng.range(0.35, 0.8), maxLife: 0.8, size: rng.range(9, 20),
      color: rng.pick(['#ffb347', '#ff7b2e', '#ffe066', '#ff5a2e', '#ff3d00']),
    });
  }
}

/** Grey blast smoke: slow, heavy puffs that drift up after the fireball. */
export function spawnSmoke(list, x, y, count, rng) {
  for (let i = 0; i < count; i += 1) {
    const a = rng.range(-Math.PI, 0);
    const sp = rng.range(20, 120);
    push(list, {
      kind: 'dust', x, y: y - 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 70,
      life: rng.range(0.7, 1.4), maxLife: 1.4, size: rng.range(7, 14),
      color: rng.pick(['#5a5a5a', '#777777', '#444444', '#8a8a8a']),
    });
  }
}

export function spawnTrailDot(list, x, y, color) {
  push(list, {
    kind: 'trail', x, y, vx: 0, vy: 0, life: 0.4, maxLife: 0.4,
    size: 5, color,
  });
}

export function spawnConfetti(list, x, y, count, rng) {
  const colors = ['#ff5a5a', '#ffd94d', '#5ab8ff', '#7be07b', '#e07be0', '#ff9d4d'];
  for (let i = 0; i < count; i += 1) {
    const a = rng.range(-Math.PI * 0.85, -Math.PI * 0.15);
    const sp = rng.range(180, 520);
    push(list, {
      kind: 'confetti', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: rng.range(1.2, 2.2), maxLife: 2.2, size: rng.range(4, 8),
      color: rng.pick(colors), rot: rng.range(0, Math.PI * 2), vr: rng.range(-12, 12),
    });
  }
}

/** A splash where a body plunges into a pond: pale droplets arcing up and a ring on the surface. */
export function spawnSplash(list, x, y, count, rng) {
  for (let i = 0; i < count; i += 1) {
    const a = rng.range(-Math.PI, 0);
    const sp = rng.range(90, 320);
    push(list, {
      kind: 'shard', x: x + rng.range(-8, 8), y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 140,
      life: rng.range(0.35, 0.7), maxLife: 0.7, size: rng.range(3, 7),
      color: rng.pick(['#bfe6ff', '#e8f6ff', '#7ec8f7']), rot: rng.range(0, Math.PI * 2), vr: rng.range(-9, 9),
    });
  }
  spawnRing(list, x, y, 'rgba(255,255,255,0.9)');
}

export function spawnStarBurst(list, x, y, rng) {
  for (let i = 0; i < 26; i += 1) {
    const a = (i / 26) * Math.PI * 2;
    const sp = rng.range(140, 300);
    push(list, {
      kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: rng.range(0.5, 0.9), maxLife: 0.9, size: rng.range(3, 6),
      color: '#ffd94d',
    });
  }
  spawnRing(list, x, y, '#ffe9a8');
}

export function stepParticles(list, dt) {
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const p = list[i];
    p.life -= dt;
    if (p.life <= 0) {
      list.splice(i, 1);
      continue;
    }
    if (p.kind === 'ring') {
      p.size += 620 * dt;
      continue;
    }
    if (p.kind === 'trail') continue;
    p.vy += (p.kind === 'confetti' ? 320 : p.kind === 'dust' ? -40 : 520) * dt;
    p.vx *= 1 - 0.6 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.rot !== undefined) p.rot += p.vr * dt;
  }
}
