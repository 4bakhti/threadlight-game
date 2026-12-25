/** One tone. Times are in seconds, and `to` lets it glide to another frequency. */
export interface Note {
  frequency: number;
  to?: number;
  at: number;
  lasts: number;
  volume: number;
  wave: OscillatorType;
  /** Seconds in which a soft tone grows and later fades. Without it the tone is struck like a bell. */
  rise?: number;
}

/** Plays a tone into `output`, `at` seconds after `start`. */
export function playNote(output: AudioNode, note: Note, start: number, pitch = 1): void {
  const { context } = output;
  const from = start + note.at;
  const end = from + note.lasts;
  const oscillator = context.createOscillator();
  oscillator.type = note.wave;
  oscillator.frequency.setValueAtTime(note.frequency * pitch, from);
  if (note.to) oscillator.frequency.exponentialRampToValueAtTime(note.to * pitch, end);
  const envelope = context.createGain();
  const { gain } = envelope;
  // Every tone starts and ends in silence. A hard edge would click.
  gain.setValueAtTime(0, from);
  gain.linearRampToValueAtTime(note.volume, from + (note.rise ?? 0.01));
  if (note.rise) {
    gain.setValueAtTime(note.volume, end - note.rise);
    gain.linearRampToValueAtTime(0, end);
  } else {
    gain.exponentialRampToValueAtTime(0.001, end);
  }
  oscillator.connect(envelope).connect(output);
  oscillator.start(from);
  oscillator.stop(end);
}
