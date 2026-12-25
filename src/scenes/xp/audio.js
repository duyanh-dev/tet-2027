/** Âm thanh tạo trực tiếp bằng WebAudio: tiếng gõ phím, tiếng bấm, chuông khởi động, hộp nhạc xuân */
const MELODY = [12, null, 9, 7, 9, null, 12, null, 14, null, 12, 9, 7, null, 4, null,
  7, null, 9, 12, 9, null, 7, 4, 2, null, 4, 7, 4, null, 0, null];
const BASS = [-12, -15, -17, -12];
const STEP = 60 / 92 / 2; // một nốt móc ở nhịp 92
const hz = (semi) => 261.63 * 2 ** (semi / 12);

export function createAudio() {
  let ctx = null, master = null, analyser = null, noise = null, bins = null;
  let timer = null, step = 0, nextT = 0;
  const state = { muted: false, playing: false };

  /** Tạo AudioContext ở lần chạm đầu tiên (trình duyệt bắt buộc phải có thao tác của người dùng) */
  function unlock() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!ctx && AC) {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = state.muted ? 0 : 0.8;
      analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.78;
      master.connect(analyser);
      analyser.connect(ctx.destination);
      bins = new Uint8Array(analyser.frequencyBinCount);
      noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.1), ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx?.state === 'suspended') ctx.resume();
    return Boolean(ctx);
  }
  const ready = () => ctx && ctx.state === 'running' && !state.muted;

  /** Một nốt nhạc có bao âm */
  function tone(freq, t, dur, { type = 'triangle', gain = 0.2, attack = 0.005 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  /** Tiếng click ngắn: nhiễu lọc băng + tiếng thịch trầm */
  function click(vol, pitch) {
    if (!unlock() || !ready()) return;
    const t = ctx.currentTime;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise;
    f.type = 'bandpass'; f.frequency.value = pitch + Math.random() * 500; f.Q.value = 1.2;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t); s.stop(t + 0.05);
    tone(150, t, 0.05, { type: 'sine', gain: vol * 0.45 });
  }

  function schedule() {
    while (nextT < ctx.currentTime + 0.3) {
      const i = step % 32, n = MELODY[i];
      if (n != null) {
        tone(hz(n), nextT, 0.9, { gain: 0.16 });
        tone(hz(n + 12), nextT, 0.5, { type: 'sine', gain: 0.04 });
      }
      if (i % 8 === 0) tone(hz(BASS[i / 8]), nextT, 1.6, { type: 'sine', gain: 0.18 });
      nextT += STEP;
      step++;
    }
  }

  return {
    state,
    unlock,
    key: () => click(0.35, 2200),
    tap: () => click(0.18, 3000),
    ding() { if (ready()) { const t = ctx.currentTime; tone(hz(12), t, 0.5, { type: 'sine', gain: 0.12 }); tone(hz(19), t + 0.12, 0.7, { type: 'sine', gain: 0.1 }); } },
    tada() { if (ready()) { const t = ctx.currentTime; [0, 4, 7, 12, 16].forEach((n, i) => tone(hz(n), t + i * 0.07, 0.6, { gain: 0.1 })); } },
    boot() {
      if (!ready()) return;
      const t = ctx.currentTime + 0.05;
      [0, 7, 12, 16, 19].forEach((n, i) => {
        tone(hz(n), t + i * 0.18, 1.6, { type: 'sine', gain: 0.14 });
        tone(hz(n + 12), t + i * 0.18, 1.0, { gain: 0.04 });
      });
      tone(hz(-12), t, 2.4, { type: 'sine', gain: 0.12 });
    },
    toggle() {
      if (!unlock()) return;
      if (state.playing) { state.playing = false; clearInterval(timer); return; }
      state.playing = true;
      nextT = ctx.currentTime + 0.05;
      timer = setInterval(schedule, 100);
    },
    stop() { state.playing = false; clearInterval(timer); step = 0; },
        pause() { state.playing = false; clearInterval(timer); },
    resume() {
      if (state.playing || !unlock()) return;
      state.playing = true;
      nextT = ctx.currentTime + 0.05;
      timer = setInterval(schedule, 100);
    },
    rewind() { step = 0; },
    /** Tiếng băng rơi vào khe: thịch trầm + cạch */
    clunk() {
      if (!ready()) return;
      tone(70, ctx.currentTime, 0.25, { type: 'sine', gain: 0.5 });
      click(0.4, 900);
    },
    /** Tiếng máy chiếu quay, tăng dần rồi nhỏ lại */
    whir(sec = 2.5) {
      if (!ready()) return;
      const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noise; s.loop = true;
      f.type = 'bandpass'; f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(1200, t + sec); f.Q.value = 4;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.12, t + 0.3); g.gain.linearRampToValueAtTime(0.0001, t + sec);
      s.connect(f); f.connect(g); g.connect(master);
      s.start(t); s.stop(t + sec + 0.1);
    },
    setMuted(m) { state.muted = m; if (master) master.gain.value = m ? 0 : 0.8; },
    /** n cột tần số 0..1 cho thanh nhảy nhạc */
    bars(n) {
      const out = new Array(n).fill(0);
      if (!ctx || !state.playing) return out;
      analyser.getByteFrequencyData(bins);
      for (let i = 0; i < n; i++) out[i] = Math.min(1, (bins[1 + Math.floor(i * 1.1)] / 255) * 1.4);
      return out;
    },
    progress: () => (step % 32) / 32,
  };
}