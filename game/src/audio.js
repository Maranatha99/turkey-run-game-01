// All sound is synthesised with WebAudio: no audio files, no network. Short effects are
// one oscillator (or a noise burst) with an envelope; the music is a small folk loop — a
// plucked melody over a bass line — scheduled a bar ahead so it keeps time. Nothing here
// throws when audio is unavailable (headless browsers, muted tabs): every call is guarded.

/** Notes of the music loop, as [midi, beats] pairs; 0 is a rest. */
const MELODY = [
  [76, 1], [79, 1], [81, 1], [79, 1], [76, 1], [74, 1], [72, 2],
  [74, 1], [76, 1], [79, 1], [81, 1], [84, 1], [81, 1], [79, 2],
  [81, 1], [79, 1], [76, 1], [74, 1], [76, 1], [72, 1], [74, 2],
  [72, 1], [74, 1], [76, 1], [71, 1], [72, 4],
];
const BASS = [
  [48, 2], [43, 2], [45, 2], [48, 2],
  [48, 2], [43, 2], [45, 2], [48, 2],
  [50, 2], [43, 2], [45, 2], [48, 2],
  [48, 2], [43, 2], [47, 2], [48, 2],
];
const BEAT = 60 / 116 / 2;

function midiToFreq(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

export function createAudio() {
  let context = null;
  let master = null;
  let musicGain = null;
  let muted = false;
  let musicTimer = null;
  let nextNoteTime = 0;
  let melodyIndex = 0;
  let bassIndex = 0;
  let melodyBeat = 0;
  let bassBeat = 0;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(context.destination);
      musicGain = context.createGain();
      musicGain.gain.value = 0.16;
      musicGain.connect(master);
    } catch {
      context = null;
      return false;
    }
    return true;
  }

  /** Call from a user gesture (start key, click) so the browser allows sound. */
  function unlock() {
    if (!ensure()) return;
    if (context.state === 'suspended') context.resume().catch(() => {});
  }

  function tone({ freq, freqEnd, type, at, dur, vol, to }) {
    if (!context) return;
    const start = at ?? context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), start + dur);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(gain);
    gain.connect(to ?? master);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  function noise({ at, dur, vol, freq }) {
    if (!context) return;
    const start = at ?? context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * dur));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq ?? 900;
    const gain = context.createGain();
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
  }

  function scheduleMusic() {
    if (!context) return;
    while (nextNoteTime < context.currentTime + 0.35) {
      const [melodyNote, melodyBeats] = MELODY[melodyIndex];
      if (melodyNote) {
        tone({ freq: midiToFreq(melodyNote), type: 'triangle', at: nextNoteTime, dur: BEAT * melodyBeats * 0.9, vol: 0.5, to: musicGain });
      }
      melodyIndex = (melodyIndex + 1) % MELODY.length;
      melodyBeat += melodyBeats;
      if (melodyBeat >= 8) {
        const [bassNote, bassBeats] = BASS[bassIndex];
        if (bassNote) tone({ freq: midiToFreq(bassNote), type: 'sine', at: nextNoteTime, dur: BEAT * bassBeats * 0.95, vol: 0.9, to: musicGain });
        bassIndex = (bassIndex + 1) % BASS.length;
        bassBeat += bassBeats;
        if (bassBeat >= 8) bassBeat = 0;
        melodyBeat = 0;
      }
      nextNoteTime += BEAT * melodyBeats;
    }
  }

  return {
    unlock,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    startMusic() {
      if (!ensure() || musicTimer) return;
      nextNoteTime = context.currentTime + 0.1;
      melodyIndex = 0;
      bassIndex = 0;
      melodyBeat = 0;
      bassBeat = 0;
      musicTimer = window.setInterval(scheduleMusic, 120);
    },
    stopMusic() {
      if (musicTimer) window.clearInterval(musicTimer);
      musicTimer = null;
    },
    jump() {
      if (!ensure()) return;
      tone({ freq: 320, freqEnd: 640, type: 'square', dur: 0.16, vol: 0.16 });
    },
    land() {
      if (!ensure()) return;
      noise({ dur: 0.08, vol: 0.12, freq: 500 });
    },
    corn() {
      if (!ensure()) return;
      const now = context.currentTime;
      tone({ freq: midiToFreq(88), type: 'sine', at: now, dur: 0.12, vol: 0.25 });
      tone({ freq: midiToFreq(93), type: 'sine', at: now + 0.07, dur: 0.16, vol: 0.25 });
    },
    dodge() {
      if (!ensure()) return;
      tone({ freq: 700, freqEnd: 990, type: 'sine', dur: 0.09, vol: 0.1 });
    },
    hide() {
      if (!ensure()) return;
      noise({ dur: 0.35, vol: 0.14, freq: 1400 });
      tone({ freq: 520, freqEnd: 380, type: 'sine', dur: 0.2, vol: 0.12 });
    },
    gobble() {
      if (!ensure()) return;
      const now = context.currentTime;
      for (let i = 0; i < 3; i += 1) {
        tone({ freq: 420 - i * 40, freqEnd: 240, type: 'sawtooth', at: now + i * 0.11, dur: 0.1, vol: 0.2 });
      }
    },
    stumble() {
      if (!ensure()) return;
      noise({ dur: 0.18, vol: 0.3, freq: 420 });
      tone({ freq: 180, freqEnd: 70, type: 'sawtooth', dur: 0.3, vol: 0.25 });
    },
    yell() {
      if (!ensure()) return;
      const now = context.currentTime;
      tone({ freq: 300, freqEnd: 520, type: 'sawtooth', at: now, dur: 0.28, vol: 0.28 });
      tone({ freq: 300, freqEnd: 520, type: 'sawtooth', at: now + 0.3, dur: 0.22, vol: 0.22 });
    },
    stageClear() {
      if (!ensure()) return;
      const now = context.currentTime;
      [72, 76, 79, 84].forEach((note, i) => {
        tone({ freq: midiToFreq(note), type: 'triangle', at: now + i * 0.09, dur: 0.22, vol: 0.28 });
      });
    },
    caught() {
      if (!ensure()) return;
      const now = context.currentTime;
      [69, 65, 62, 58].forEach((note, i) => {
        tone({ freq: midiToFreq(note), type: 'sawtooth', at: now + i * 0.16, dur: 0.24, vol: 0.22 });
      });
    },
    escaped() {
      if (!ensure()) return;
      const now = context.currentTime;
      [72, 76, 79, 84, 79, 84, 88].forEach((note, i) => {
        tone({ freq: midiToFreq(note), type: 'triangle', at: now + i * 0.11, dur: 0.26, vol: 0.28 });
      });
    },
  };
}
