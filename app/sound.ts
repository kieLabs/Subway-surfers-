let context: AudioContext | null = null;
let master: GainNode | null = null;
let musicTimer: number | undefined;
let musicEnabled = false;
let noteIndex = 0;

const melody = [392, 523.25, 587.33, 659.25, 523.25, 440, 392, 329.63];

function getAudio() {
  if (typeof window === "undefined") return null;
  context ??= new window.AudioContext();
  if (!master) {
    master = context.createGain();
    master.gain.value = 0.12;
    master.connect(context.destination);
  }
  if (context.state === "suspended") void context.resume();
  return { context, master };
}

function tone(frequency: number, duration: number, type: OscillatorType, volume = 0.12) {
  const audio = getAudio();
  if (!audio) return;
  const oscillator = audio.context.createOscillator();
  const gain = audio.context.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, audio.context.currentTime);
  gain.gain.exponentialRampToValueAtTime(volume, audio.context.currentTime + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, audio.context.currentTime + duration);
  oscillator.connect(gain).connect(audio.master);
  oscillator.start();
  oscillator.stop(audio.context.currentTime + duration + 0.02);
}

export function playNote(kind: "coin" | "jump" | "power" | "crash" | "slide") {
  const notes: Record<typeof kind, number[]> = {
    coin: [1046.5, 1318.5],
    jump: [440, 659.25],
    power: [523.25, 659.25, 783.99],
    crash: [220, 164.81],
    slide: [329.63, 246.94],
  };
  notes[kind].forEach((frequency, index) =>
    window.setTimeout(
      () => tone(frequency, kind === "coin" ? 0.12 : 0.16, "triangle"),
      index * 65,
    ),
  );
}

export function toggleMusic(enabled: boolean) {
  musicEnabled = enabled;
  if (musicTimer !== undefined) {
    window.clearInterval(musicTimer);
    musicTimer = undefined;
  }
  if (!enabled) return;
  void getAudio();
  musicTimer = window.setInterval(() => {
    if (!musicEnabled) return;
    tone(melody[noteIndex % melody.length], 0.2, "sine", 0.055);
    if (noteIndex % 2 === 0) tone(melody[noteIndex % melody.length] / 2, 0.28, "triangle", 0.045);
    noteIndex += 1;
  }, 230);
}
