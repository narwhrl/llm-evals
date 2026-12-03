// Procedural ambient drone (Web Audio). No samples and no network: detuned
// oscillators plus a filtered noise bed under a slow LFO. The AudioContext is
// only created inside a user gesture, so browsers never log an autoplay error.

export function createDrone() {
  let ctx = null;
  let master = null;
  let on = false;

  function build() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(ctx.destination);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 300;
    filter.Q.value = 0.9;
    filter.connect(master);

    const voices = [
      [27.5, 'sine', 0.34],
      [55.0, 'sawtooth', 0.16],
      [82.6, 'sine', 0.24],
      [110.4, 'triangle', 0.12],
      [164.2, 'sine', 0.06],
    ];
    for (const [freq, type, gain] of voices) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = gain;
      osc.connect(g);
      g.connect(filter);
      osc.start();
    }

    // Deterministic noise bed (LCG) — generated locally, never fetched.
    const len = Math.floor(ctx.sampleRate * 2);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 0x2f6e2b1;
    for (let i = 0; i < len; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      data[i] = (seed / 4294967296) * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const ng = ctx.createGain();
    ng.gain.value = 0.045;
    noise.connect(ng);
    ng.connect(filter);
    noise.start();

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 130;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();
    return true;
  }

  return {
    get on() {
      return on;
    },
    /** Returns the new state; never throws. */
    async toggle() {
      try {
        if (!ctx && !build()) return false;
        if (on) {
          master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.25);
          on = false;
          setTimeout(() => {
            if (!on && ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
          }, 900);
          return false;
        }
        if (ctx.state !== 'running') await ctx.resume();
        master.gain.setTargetAtTime(0.42, ctx.currentTime, 0.9);
        on = true;
        return true;
      } catch {
        on = false;
        return false;
      }
    },
    async dispose() {
      on = false;
      try {
        if (ctx) await ctx.close();
      } catch {
        /* already closed */
      }
      ctx = null;
    },
  };
}
