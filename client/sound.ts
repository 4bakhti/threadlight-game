import { type Cue, NOTES } from "./cues.ts";
import { Music } from "./music.ts";
import { playNote } from "./tone.ts";

const VOLUME = 0.5;

/** Plays the effects and the music. The browser makes every tone itself, so there are no files. */
export class Sound {
  private context: AudioContext | null = null;
  private output: AudioNode | null = null;
  private music: Music | null = null;
  private wantsMusic = false;

  constructor(
    public muted: boolean,
    public musicMuted: boolean,
  ) {
    // Browsers only allow sound after the player has touched or pressed something.
    for (const type of ["pointerup", "keydown"]) addEventListener(type, () => this.update());
    document.addEventListener("visibilitychange", () => this.update());
  }

  /** Brings the browser's audio in line with what the player wants. */
  private update(): void {
    const isOn = !this.muted && !document.hidden;
    // A phone also stops the audio after a call or after another app was in front.
    if (!isOn) this.context?.suspend().catch(() => {});
    else if (!this.context) this.open();
    else if (this.context.state !== "running") this.context.resume().catch(() => {});
    this.music?.switch(this.wantsMusic && !this.musicMuted);
  }

  private open(): void {
    // A page that nobody has touched may not make a sound, and the browser would complain.
    if (typeof AudioContext === "undefined" || !navigator.userActivation?.hasBeenActive) return;
    this.context = new AudioContext();
    const output = this.context.createGain();
    output.gain.value = VOLUME;
    output.connect(this.context.destination);
    this.output = output;
    this.music = new Music(output);
  }

  play(cues: Cue[]): void {
    // Tones for a sleeping context would all sound at once when it wakes up.
    if (this.muted || !this.output || this.context?.state !== "running") return;
    for (const { kind, pitch } of cues)
      for (const note of NOTES[kind]) playNote(this.output, note, this.context.currentTime, pitch);
  }

  /** Whether this part of the game has music. */
  setMusic(wantsMusic: boolean): void {
    if (wantsMusic === this.wantsMusic) return;
    this.wantsMusic = wantsMusic;
    this.update();
  }

  mute(muted: boolean): void {
    this.muted = muted;
    this.update();
  }

  muteMusic(muted: boolean): void {
    this.musicMuted = muted;
    this.update();
  }
}
