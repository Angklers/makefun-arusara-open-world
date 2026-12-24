// Procedural WebAudio: a soft pentatonic pluck loop (bamboo marimba by
// way of sine + harmonic), lantern chimes, cart rumble, water laps and
// the deep Sunken Bell. No audio files, no network. Starts on the first
// user gesture, as browsers require; N mutes.

const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
const MELODY = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 7, 5, 4, 2, 1,
                0, 2, 4, 2, 5, 4, 6, 5, 4, 2, 1, 2, 0, -1, -1, -1];

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let step = 0;
  let nextNote = 0;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    nextNote = ctx.currentTime + 0.1;
    return true;
  }

  function pluck(freq, when, gain = 0.16, decay = 1.1) {
    const osc = ctx.createOscillator();
    const harm = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    harm.type = 'triangle';
    harm.frequency.value = freq * 2;
    const hg = ctx.createGain();
    hg.gain.value = 0.25;
    g.gain.setValueAtTime(gain, when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + decay);
    osc.connect(g);
    harm.connect(hg);
    hg.connect(g);
    g.connect(master);
    osc.start(when);
    harm.start(when);
    osc.stop(when + decay + 0.05);
    harm.stop(when + decay + 0.05);
  }

  function noiseBurst(when, dur, gain, filterFreq) {
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(when);
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    // Called every frame; schedules the melody a little ahead of time.
    update(mode, speed) {
      if (!ctx || muted) return;
      const now = ctx.currentTime;
      while (nextNote < now + 0.35) {
        const idx = MELODY[step % MELODY.length];
        if (idx >= 0) pluck(SCALE[idx], nextNote, 0.11, 1.3);
        if (step % 8 === 0) pluck(SCALE[0] / 2, nextNote, 0.09, 2.2);
        if (step % 4 === 2) noiseBurst(nextNote, 0.05, 0.012, 6000);
        step += 1;
        nextNote += 0.42;
      }
      // Vehicle texture: wooden rumble on the cart, soft laps in the boat.
      if (speed > 60 && Math.random() < 0.1) {
        if (mode === 'cart') noiseBurst(now, 0.09, 0.03, 320);
        else if (mode === 'boat') noiseBurst(now, 0.22, 0.025, 900);
      }
    },
    chime() {
      if (!ensure()) return;
      const t = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => pluck(f, t + i * 0.09, 0.15, 1.6));
    },
    talk() {
      if (!ensure()) return;
      pluck(440 + Math.random() * 120, ctx.currentTime, 0.06, 0.35);
    },
    pulse() {
      if (!ensure()) return;
      const t = ctx.currentTime;
      pluck(880, t, 0.12, 0.7);
      pluck(1318.5, t + 0.05, 0.08, 0.9);
    },
    bell() {
      if (!ensure()) return;
      const t = ctx.currentTime;
      for (const [mult, gain, decay] of [[1, 0.34, 4.5], [2.02, 0.16, 3.2], [2.74, 0.1, 2.2], [3.76, 0.05, 1.4]]) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 164.81 * mult;
        g.gain.setValueAtTime(gain, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
        osc.connect(g);
        g.connect(master);
        osc.start(t);
        osc.stop(t + decay + 0.1);
      }
      [523.25, 659.25, 783.99].forEach((f, i) => pluck(f, t + 0.5 + i * 0.16, 0.12, 1.8));
    },
  };
}
