import { type Cue, NOTES, type Note } from "./cues.ts";

const VOLUME = 0.5;

/** Plays the sounds. The browser makes every tone itself, so there are no sound files. */
export class Sound {
  private context: AudioContext | null = null;
  private output: GainNode | null = null;

  constructor(public muted: boolean) {
    // Browsers only allow sound after the player has touched or pressed something.
    for (const type of ["pointerup", "keydown"]) addEventListener(type, () => this.wake());
  }

  private wake(): void {
    if (this.muted || typeof AudioContext === "undefined") return;
    if (!this.context) {
      this.context = new AudioContext();
      this.output = this.context.createGain();
      this.output.gain.value = VOLUME;
      this.output.connect(this.context.destination);
    }
    // A phone also stops the sound after a call or after another app was in front.
    if (this.context.state !== "running") this.context.resume().catch(() => {});
  }

  play(cues: Cue[]): void {
    // Tones for a sleeping context would all sound at once when it wakes up.
    if (this.muted || this.context?.state !== "running") return;
    for (const { kind, pitch } of cues) for (const note of NOTES[kind]) this.tone(note, pitch);
  }

  private tone(note: Note, pitch: number): void {
    const { context, output } = this;
    if (!context || !output) return;
    const start = context.currentTime + note.at;
    const end = start + note.lasts;
    const oscillator = context.createOscillator();
    oscillator.type = note.wave;
    oscillator.frequency.setValueAtTime(note.frequency * pitch, start);
    if (note.to) oscillator.frequency.exponentialRampToValueAtTime(note.to * pitch, end);
    const envelope = context.createGain();
    // A short rise and a slow fall. A hard start or end would click.
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(note.volume, start + 0.01);
    envelope.gain.exponentialRampToValueAtTime(0.001, end);
    oscillator.connect(envelope).connect(output);
    oscillator.start(start);
    oscillator.stop(end);
  }

  mute(muted: boolean): void {
    this.muted = muted;
    // Also ends a sound that is still playing.
    if (muted) this.context?.suspend().catch(() => {});
    else this.wake();
  }
}
