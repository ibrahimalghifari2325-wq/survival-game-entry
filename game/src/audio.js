// Sounds: one job — every sound the game makes, synthesised live with WebAudio.
// No audio files, no network: oscillators and filtered noise only.
export function createAudio() {
  let ctx = null;
  let master = null;
  let waveNodes = null;
  let crackleTimer = null;

  /** Start the audio graph on the first user gesture; safe to call twice. */
  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
      startWaves();
      return true;
    } catch {
      return false;
    }
  }

  /** Looping surf: brown-ish noise through a slow-breathing low-pass filter. */
  function startWaves() {
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0.16;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start();
    lfo.start();
    waveNodes = { gain };
  }

  /** A short tone with a pitch slide: the building block for blips and chirps. */
  function tone(freqA, freqB, seconds, type, volume, when = 0) {
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freqA, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqB), t0 + seconds);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  /** A burst of filtered noise: thunks, snorts, crashes, crackles. */
  function noise(seconds, filterFreq, volume, type = 'lowpass') {
    if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start();
  }

  return {
    ensure,
    /** Day or night ambience: gulls by day, wind by night. */
    setDay(isDaytime) {
      if (!ctx || !waveNodes) return;
      waveNodes.gain.gain.value = isDaytime ? 0.16 : 0.22;
    },
    gull() {
      if (!ctx) return;
      tone(1400, 900, 0.18, 'sine', 0.10);
      tone(1500, 1000, 0.15, 'sine', 0.08, 0.22);
    },
    pickup() {
      tone(620, 940, 0.12, 'triangle', 0.22);
    },
    eat() {
      noise(0.09, 900, 0.25);
      noise(0.09, 700, 0.2);
    },
    thunk() {
      tone(140, 60, 0.16, 'sine', 0.4);
      noise(0.08, 300, 0.25);
    },
    snort() {
      noise(0.16, 500, 0.35);
      tone(180, 90, 0.2, 'sawtooth', 0.12);
    },
    flash() {
      noise(0.3, 2400, 0.2, 'bandpass');
      tone(300, 900, 0.25, 'sine', 0.12);
    },
    waveCrash() {
      noise(1.1, 700, 0.5);
    },
    hit() {
      tone(220, 70, 0.25, 'sawtooth', 0.3);
      noise(0.15, 400, 0.3);
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.35, 'triangle', 0.2, i * 0.16));
    },
    lose() {
      [392, 330, 262, 196].forEach((f, i) => tone(f, f * 0.9, 0.4, 'triangle', 0.18, i * 0.2));
    },
    /** Fire crackle while the campfire burns: random tiny pops, self-scheduling. */
    startCrackle() {
      if (!ctx || crackleTimer !== null) return;
      const pop = () => {
        if (!ctx) return;
        noise(0.03 + Math.random() * 0.04, 1800 + Math.random() * 1500, 0.10 + Math.random() * 0.12, 'bandpass');
        crackleTimer = window.setTimeout(pop, 90 + Math.random() * 320);
      };
      pop();
    },
    stopCrackle() {
      if (crackleTimer !== null) {
        window.clearTimeout(crackleTimer);
        crackleTimer = null;
      }
    },
  };
}
