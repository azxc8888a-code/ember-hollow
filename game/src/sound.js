// Tiny synthesized sound effects with WebAudio: no audio files, no network.
export function createSound() {
  let ctx = null;
  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch { return null; }
    return ctx;
  }
  function tone(freq, dur, type, gain, slideTo) {
    const ac = ensure();
    if (!ac) return;
    if (ac.state === 'suspended') ac.resume();
    const t = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  return {
    gather() { tone(180, 0.09, 'triangle', 0.12, 90); },
    eat() { tone(520, 0.12, 'sine', 0.10, 760); },
    build() { tone(240, 0.14, 'square', 0.06, 180); tone(360, 0.1, 'triangle', 0.08, 300); },
    hit() { tone(140, 0.16, 'sawtooth', 0.10, 70); },
    kill() { tone(660, 0.18, 'triangle', 0.10, 220); },
    denied() { tone(160, 0.12, 'sine', 0.08, 120); },
    over() { tone(320, 0.5, 'triangle', 0.12, 80); },
  };
}
