// Sound: every effect is synthesised with WebAudio — filtered noise for thuds,
// a short pitch drop for pops, a little arpeggio for wins. No audio files, no
// network. The context is created on the first user gesture; until then every
// call is a silent no-op.
export function createAudio() {
  const audio = {
    enabled: true,
    ctx: null,
    master: null,
  };

  function ensure() {
    if (!audio.enabled) return null;
    try {
      if (!audio.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        audio.ctx = new AC();
        audio.master = audio.ctx.createGain();
        audio.master.gain.value = 0.5;
        audio.master.connect(audio.ctx.destination);
      }
      if (audio.ctx.state === 'suspended') void audio.ctx.resume();
      return audio.ctx;
    } catch {
      return null;
    }
  }

  function noiseBurst(ctx, seconds, filterFreq, gainValue) {
    const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    src.connect(filter).connect(gain).connect(audio.master);
    src.start();
  }

  function tone(freq, seconds, type, gainValue, slideTo) {
    const ctx = audio.ctx;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(gain).connect(audio.master);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  }

  audio.unlock = () => ensure();

  /** A dull thud, louder with the impact (strength 0..1). */
  audio.thud = (strength) => {
    const ctx = ensure();
    if (!ctx) return;
    noiseBurst(ctx, 0.12 + strength * 0.08, 300 + strength * 500, 0.15 + strength * 0.5);
  };

  /** Wood cracking on a hard hit. */
  audio.crack = () => {
    const ctx = ensure();
    if (!ctx) return;
    noiseBurst(ctx, 0.07, 2400, 0.22);
    tone(180, 0.06, 'square', 0.08, 90);
  };

  /** A balloon popping. */
  audio.pop = () => {
    const ctx = ensure();
    if (!ctx) return;
    noiseBurst(ctx, 0.09, 3200, 0.4);
    tone(520, 0.12, 'sine', 0.2, 90);
  };

  /** A soft click for toolbar picks and placements. */
  audio.click = () => {
    const ctx = ensure();
    if (!ctx) return;
    tone(660, 0.05, 'triangle', 0.12);
  };

  /** A rising whoosh when a rocket lights. */
  audio.whoosh = () => {
    const ctx = ensure();
    if (!ctx) return;
    noiseBurst(ctx, 0.5, 900, 0.18);
  };

  /** A splash: bright filtered noise, like a stone hitting water. */
  audio.splash = () => {
    const ctx = ensure();
    if (!ctx) return;
    noiseBurst(ctx, 0.25, 1800, 0.3);
    tone(300, 0.18, 'sine', 0.1, 120);
  };

  /** A bomb going off: a low thump with a pitch drop underneath it. */
  audio.boom = () => {
    const ctx = ensure();
    if (!ctx) return;
    noiseBurst(ctx, 0.5, 420, 0.6);
    tone(120, 0.4, 'sine', 0.4, 38);
  };

  /** The win arpeggio: star reached, targets cleared, quake survived. */
  audio.chime = () => {
    const ctx = ensure();
    if (!ctx) return;
    [523, 659, 784, 1047].forEach((freq, i) => {
      setTimeout(() => tone(freq, 0.35, 'sine', 0.18), i * 90);
    });
  };

  return audio;
}
