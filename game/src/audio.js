// Sound, synthesised live with WebAudio — no audio files, no network.
// Engine hum follows throttle, wind follows speed, rings chime, a hard
// touchdown thuds and a crash crunches. Created on the first gesture.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let windGain = null;
  let windSource = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') void ctx.resume();
      return true;
    }
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return false;
      ctx = new AudioContext();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 420;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      windSource = ctx.createBufferSource();
      windSource.buffer = buffer;
      windSource.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 700;
      windGain = ctx.createGain();
      windGain.gain.value = 0;
      windSource.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(ctx.destination);
      windSource.start();
      return true;
    } catch {
      ctx = null;
      return false;
    }
  }

  function blip(freq, seconds, type, volume) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = muted ? 0 : engineGain.gain.value;
      return muted;
    },
    /** Called every frame while flying: throttle 0..1, speed in knots. */
    update(throttle, speed) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      engineOsc.frequency.setTargetAtTime(52 + throttle * 68, t, 0.1);
      engineGain.gain.setTargetAtTime(0.02 + throttle * 0.05, t, 0.1);
      windGain.gain.setTargetAtTime(Math.min(0.06, speed * 0.00035), t, 0.15);
    },
    ring() { blip(880, 0.5, 'sine', 0.16); blip(1318, 0.6, 'sine', 0.1); },
    land() { blip(120, 0.35, 'triangle', 0.25); },
    crash() { blip(60, 0.8, 'square', 0.22); blip(45, 1.0, 'sawtooth', 0.15); },
    click() { blip(660, 0.08, 'sine', 0.08); },
  };
}
