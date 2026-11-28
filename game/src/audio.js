// All sound is synthesised with WebAudio: no audio files ship with the game.
// Every effect is a few oscillators or a burst of filtered noise, and a small
// music loop keeps an autumny bassline going under the run. Audio starts only
// after the player's first gesture, as browsers require.

export function createAudio() {
  const audio = {
    context: null,
    muted: false,
    musicTimer: null,
    musicStep: 0,
    /** Create the context on first use (must follow a user gesture). */
    ensure() {
      if (!audio.context) {
        const Ctor = window.AudioContext ?? window.webkitAudioContext;
        if (!Ctor) return false;
        audio.context = new Ctor();
      }
      if (audio.context.state === 'suspended') void audio.context.resume();
      return true;
    },
    /** One oscillator note: frequency slides from `from` to `to` over `dur`. */
    tone(from, to, dur, type = 'sine', gain = 0.12, when = 0) {
      if (audio.muted || !audio.ensure()) return;
      const now = audio.context.currentTime + when;
      const osc = audio.context.createOscillator();
      const amp = audio.context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(from, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), now + dur);
      amp.gain.setValueAtTime(gain, now);
      amp.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(amp).connect(audio.context.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    },
    /** A short burst of noise through a low-pass filter: thuds and flaps. */
    noise(dur, cutoff = 800, gain = 0.2, when = 0) {
      if (audio.muted || !audio.ensure()) return;
      const now = audio.context.currentTime + when;
      const length = Math.max(1, Math.floor(audio.context.sampleRate * dur));
      const buffer = audio.context.createBuffer(1, length, audio.context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = audio.context.createBufferSource();
      source.buffer = buffer;
      const filter = audio.context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff;
      const amp = audio.context.createGain();
      amp.gain.setValueAtTime(gain, now);
      amp.gain.exponentialRampToValueAtTime(0.001, now + dur);
      source.connect(filter).connect(amp).connect(audio.context.destination);
      source.start(now);
    },
    gobble() {
      // A turkey's greeting: three descending square blips.
      audio.tone(520, 380, 0.09, 'square', 0.07);
      audio.tone(460, 330, 0.09, 'square', 0.07, 0.1);
      audio.tone(400, 260, 0.14, 'square', 0.07, 0.2);
    },
    jump() {
      audio.tone(280, 620, 0.16, 'sine', 0.1);
      audio.noise(0.08, 1200, 0.05);
    },
    pickup() {
      audio.tone(880, 880, 0.07, 'sine', 0.1);
      audio.tone(1318, 1318, 0.1, 'sine', 0.1, 0.07);
    },
    golden() {
      audio.tone(660, 660, 0.07, 'triangle', 0.12);
      audio.tone(880, 880, 0.07, 'triangle', 0.12, 0.07);
      audio.tone(1320, 1320, 0.14, 'triangle', 0.12, 0.14);
    },
    hit() {
      audio.noise(0.22, 500, 0.25);
      audio.tone(160, 60, 0.25, 'sawtooth', 0.14);
    },
    caught() {
      // A descending minor sting: the farmer got you.
      audio.tone(392, 392, 0.18, 'sawtooth', 0.1);
      audio.tone(311, 311, 0.18, 'sawtooth', 0.1, 0.18);
      audio.tone(233, 175, 0.4, 'sawtooth', 0.12, 0.36);
    },
    escaped() {
      // A rising major fanfare: out the window and free.
      [523, 659, 784, 1046].forEach((freq, i) => {
        audio.tone(freq, freq, 0.22, 'triangle', 0.12, i * 0.13);
      });
    },
    stageClear() {
      audio.tone(523, 523, 0.1, 'triangle', 0.1);
      audio.tone(784, 784, 0.16, 'triangle', 0.1, 0.1);
    },
    /** Start the bassline loop; call once when a run begins. */
    startMusic() {
      if (audio.musicTimer || !audio.ensure()) return;
      // C major pentatonic walking bass, one note per beat at 132 bpm.
      const bass = [130.81, 164.81, 196.0, 246.94, 196.0, 164.81, 130.81, 98.0];
      audio.musicTimer = window.setInterval(() => {
        if (audio.muted) return;
        const freq = bass[audio.musicStep % bass.length];
        audio.tone(freq, freq, 0.4, 'triangle', 0.045);
        audio.musicStep += 1;
      }, 454);
    },
    stopMusic() {
      if (audio.musicTimer) {
        window.clearInterval(audio.musicTimer);
        audio.musicTimer = null;
      }
    },
    toggleMute() {
      audio.muted = !audio.muted;
      return audio.muted;
    },
  };
  return audio;
}
