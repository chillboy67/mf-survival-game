/* Sounds, synthesized live with WebAudio — no audio files, nothing fetched.
   A soft wind hums underneath; chops, pickups, bites and howls sit on top. */

export function createAudio() {
  const audio = {
    ctx: null, muted: false, wind: null,
    init() {
      if (audio.ctx) return;
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        audio.ctx = new Ctx();
        audio.startWind();
      } catch (err) {
        audio.ctx = null;
      }
    },
    startWind() {
      if (!audio.ctx) return;
      const buffer = audio.ctx.createBuffer(1, audio.ctx.sampleRate * 2, audio.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const noise = audio.ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const filter = audio.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      const gain = audio.ctx.createGain();
      gain.gain.value = 0.035;
      noise.connect(filter).connect(gain).connect(audio.ctx.destination);
      noise.start();
      audio.wind = { gain };
    },
    tone(freq, dur, type, vol, slideTo) {
      if (!audio.ctx || audio.muted) return;
      const t = audio.ctx.currentTime;
      const osc = audio.ctx.createOscillator();
      const gain = audio.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      gain.gain.setValueAtTime(vol || 0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain).connect(audio.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    },
    chop() { audio.tone(190, 0.09, 'triangle', 0.16, 90); },
    pickup() { audio.tone(660, 0.1, 'sine', 0.1, 990); },
    craft() { audio.tone(330, 0.12, 'triangle', 0.12, 520); audio.tone(520, 0.14, 'sine', 0.08, 780); },
    hurt() { audio.tone(140, 0.22, 'sawtooth', 0.14, 70); },
    wolfHit() { audio.tone(260, 0.08, 'square', 0.1, 160); },
    howl() { audio.tone(420, 0.9, 'sine', 0.05, 760); },
    eat() { audio.tone(520, 0.08, 'sine', 0.09, 700); },
    fire() { audio.tone(90, 0.4, 'triangle', 0.07, 60); },
    toggleMute() {
      audio.muted = !audio.muted;
      return audio.muted;
    },
  };
  return audio;
}
