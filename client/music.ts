import { type Note, playNote } from "./tone.ts";

/** Seconds of one bar. The music is slow, so that it calms and does not push. */
export const BAR = 8;

/** The chords as MIDI notes, one for each bar. Each has the root first and an open sound. */
const CHORDS = [
  [48, 55, 62, 64], // C with a D
  [45, 52, 60, 67], // A minor 7
  [41, 48, 57, 64], // F major 7
  [43, 50, 57, 62], // G without a third, so it floats
  [48, 55, 60, 64], // C
  [40, 47, 55, 62], // E minor 7
  [41, 48, 57, 60], // F
  [43, 50, 55, 62], // G without a third
];
export const BARS = CHORDS.length;

/** The scale of the sound effects: C D E G A over almost two octaves. Its notes never clash. */
const SCALE = [67, 69, 72, 74, 76, 79, 81, 84];
const LAST = SCALE.length - 1;

const frequencyOf = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Composes one bar: the chord is fixed, and the melody is new every time. */
export function composeBar(index: number, random: () => number): { pad: Note[]; melody: Note[] } {
  const pad = (CHORDS[index % BARS] ?? []).map(
    (midi): Note => ({
      frequency: frequencyOf(midi),
      at: 0,
      lasts: BAR + 3,
      rise: 3,
      volume: 0.09,
      wave: "triangle",
    }),
  );
  const melody: Note[] = [];
  let step = Math.floor(random() * SCALE.length);
  // Not more than six of the eight beats, and only small steps, like someone humming.
  for (let beat = 0; beat < 8 && melody.length < 6; beat++) {
    if (random() < 0.5) continue;
    step = Math.min(Math.max(step + Math.floor(random() * 5) - 2, 0), LAST);
    melody.push({
      frequency: frequencyOf(SCALE[step] ?? 72),
      // Never quite on the beat, so that it sounds played and not counted.
      at: beat + random() * 0.08,
      lasts: 2.5,
      volume: 0.12 + random() * 0.06,
      wave: "sine",
    });
  }
  return { pad, melody };
}

/** Quieter than the effects, which tell the player something. */
const VOLUME = 0.65;
const FADE = 2;
/** Bars are planned this many seconds ahead, so that a slow moment of the page makes no gap. */
const AHEAD = 2;

/** Plays the composition for as long as it is switched on. */
export class Music {
  private readonly volume: GainNode;
  private readonly pad: AudioNode;
  private readonly melody: AudioNode;
  private isOn = false;
  private nextBar = 0;
  private index = 0;

  constructor(private readonly output: AudioNode) {
    const { context } = output;
    this.volume = context.createGain();
    this.volume.gain.value = 0;
    this.volume.connect(output);

    // Takes the sharp edge off the chords.
    const soft = context.createBiquadFilter();
    soft.type = "lowpass";
    soft.frequency.value = 900;
    soft.connect(this.volume);
    this.pad = soft;

    // An echo that gets quieter gives the melody the space of a night sky.
    const melody = context.createGain();
    const echo = context.createDelay(1);
    echo.delayTime.value = 0.6;
    const again = context.createGain();
    again.gain.value = 0.4;
    melody.connect(this.volume);
    melody.connect(echo).connect(again).connect(echo);
    again.connect(this.volume);
    this.melody = melody;

    setInterval(() => this.plan(), 500);
  }

  switch(isOn: boolean): void {
    if (isOn === this.isOn) return;
    this.isOn = isOn;
    const now = this.output.context.currentTime;
    this.volume.gain.setTargetAtTime(isOn ? VOLUME : 0, now, FADE / 3);
    this.plan();
  }

  private plan(): void {
    const now = this.output.context.currentTime;
    while (this.isOn && this.nextBar < now + AHEAD) {
      const start = Math.max(this.nextBar, now + 0.1);
      const { pad, melody } = composeBar(this.index, Math.random);
      for (const note of pad) playNote(this.pad, note, start);
      for (const note of melody) playNote(this.melody, note, start);
      this.index++;
      this.nextBar = start + BAR;
    }
  }
}
