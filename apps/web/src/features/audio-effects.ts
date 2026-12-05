const bundled: Record<string, string> = {
  correct: "/sounds/chime.wav",
  incorrect: "/sounds/buzzer.wav",
  applause: "/sounds/celebration.wav",
};
const patterns: Record<string, number[]> = {
  countdown: [523, 523, 523, 784],
  "time-up": [349, 262],
  suspense: [110, 104, 117, 131, 123, 139],
  victory: [523, 659, 784, 1047],
  cheering: [660, 587, 784, 880, 988],
  "grand-prize": [392, 523, 659, 784, 1047, 1319],
  "game-start": [440, 554, 660],
  "game-end": [660, 494, 392],
  round: [587, 784],
};
const generated = new Map<string, string>();

/** Generate short original cues locally, with no network or decoding dependency. */
export function effectUrl(kind: string): string {
  if (bundled[kind]) return bundled[kind];
  const existing = generated.get(kind);
  if (existing) return existing;
  const roll = kind === "drumroll";
  const notes = patterns[kind] ?? [523, 659];
  const rate = 16000;
  const beat = kind === "countdown" ? 0.38 : kind === "suspense" ? 0.43 : 0.17;
  const samples = Math.ceil(rate * (roll ? 2.4 : beat * notes.length));
  const wave = new DataView(new ArrayBuffer(44 + samples * 2));
  const text = (offset: number, value: string) =>
    [...value].forEach((character, i) =>
      wave.setUint8(offset + i, character.charCodeAt(0)),
    );
  text(0, "RIFF");
  wave.setUint32(4, wave.byteLength - 8, true);
  text(8, "WAVEfmt ");
  wave.setUint32(16, 16, true);
  wave.setUint16(20, 1, true);
  wave.setUint16(22, 1, true);
  wave.setUint32(24, rate, true);
  wave.setUint32(28, rate * 2, true);
  wave.setUint16(32, 2, true);
  wave.setUint16(34, 16, true);
  text(36, "data");
  wave.setUint32(40, samples * 2, true);
  for (let i = 0; i < samples; i++) {
    const time = i / rate;
    const phase = time % (roll ? 0.065 : beat);
    const frequency =
      notes[Math.min(notes.length - 1, Math.floor(time / beat))];
    const envelope =
      Math.min(1, phase * 170) * Math.exp(-phase * (roll ? 55 : 12));
    const tone = roll
      ? ((Math.random() - 0.5) * 1.4 + Math.sin(time * 1070) * 0.25) *
        (0.4 + time / 4)
      : Math.sin(time * frequency * Math.PI * 2) +
        0.18 * Math.sin(time * frequency * Math.PI * 4);
    wave.setInt16(44 + i * 2, tone * envelope * 11500, true);
  }
  const url = URL.createObjectURL(
    new Blob([wave.buffer], { type: "audio/wav" }),
  );
  generated.set(kind, url);
  return url;
}
