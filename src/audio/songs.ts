import type { Track } from "../game/protocol.ts";

/** Order matters: with fewer phones than parts, neighbours share a phone. */
export const PARTS = ["lead", "drums", "chords", "bass", "arp"] as const;
export type Part = (typeof PARTS)[number];

export type Voice =
  | { drum: "kick" | "snare" | "hat" | "open" | "crash" | "taiko" }
  | { midi: number; steps: number };

export interface Song {
  /** Length of a sixteenth note. */
  stepMs: number;
  /** Loop length in sixteenths. */
  steps: number;
  parts: Record<Part, Voice[][]>;
  /** Harsher lead and bass. */
  heavy: boolean;
}

const NOTES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function midi(name: string): number {
  const [, letter, accidental, octave] = /^([A-G])([#b]?)(\d)$/.exec(name)!;
  const shift = accidental === "#" ? 1 : accidental === "b" ? -1 : 0;
  return NOTES[letter] + shift + (Number(octave) + 1) * 12;
}

/** "A4:3 -:2 C5:3" — note names with lengths in sixteenths, "-" rests. */
function melody(steps: number, score: string): Voice[][] {
  const out: Voice[][] = Array.from({ length: steps }, () => []);
  let at = 0;
  for (const token of score.trim().split(/\s+/)) {
    const [name, length] = token.split(":");
    if (name !== "-") out[at % steps].push({ midi: midi(name), steps: Number(length) });
    at += Number(length);
  }
  if (at !== steps) throw new Error(`melody is ${at} steps, expected ${steps}`);
  return out;
}

/** Bars of sixteen characters: k kick, s snare, h hat, o open hat, c crash, t taiko. */
function drums(bars: string[][]): Voice[][] {
  const kinds = { k: "kick", s: "snare", h: "hat", o: "open", c: "crash", t: "taiko" } as const;
  return bars.flatMap((lines) =>
    Array.from({ length: 16 }, (_, i) =>
      lines.flatMap((line): Voice[] => {
        const kind = kinds[line[i] as keyof typeof kinds];
        return kind ? [{ drum: kind }] : [];
      }),
    ),
  );
}

/** One entry per bar, root first. */
type Chord = [root: string, ...rest: string[]];

const perBar = (chords: Chord[], bar: (notes: number[], step: number) => Voice[]) =>
  chords.flatMap((chord) => {
    const notes = chord.map(midi);
    return Array.from({ length: 16 }, (_, step) => bar(notes, step));
  });

const F: Chord = ["F3", "A3", "C4", "E4"];
const G: Chord = ["G3", "B3", "D4", "F4"];
const Em: Chord = ["E3", "G3", "B3", "D4"];
const Am: Chord = ["A3", "C4", "E4", "G4"];
const Dm: Chord = ["D3", "F3", "A3", "C4"];
const E7: Chord = ["E3", "G#3", "B3", "D4"];
const C: Chord = ["C3", "E3", "G3", "B3"];
const Bb: Chord = ["Bb3", "D4", "F4", "A4"];

const driving = ["h.h.h.h.h.h.h.h.", "k...k...k...k...", "....s.......s..."];
const drivingCrash = ["c.h.h.h.h.h.h.h.", "k...k...k...k...", "....s.......s..."];
const drivingFill = ["h.h.h.h.h.......", "k...k...k...k...", "....s...s.sss.ss"];

const battleChords = [F, G, Em, Am, F, G, Am, Am, Dm, Em, F, G, F, G, E7, E7];

const battle: Song = {
  stepMs: 60_000 / 158 / 4,
  steps: 256,
  heavy: false,
  parts: {
    lead: melody(
      256,
      `A4:3 C5:3 E5:2 D5:4 C5:4   B4:3 D5:3 G5:2 F5:4 D5:4
       E5:6 G5:2 B4:4 D5:4        C5:6 B4:2 A4:8
       A4:3 C5:3 E5:2 F5:4 E5:4   B4:3 D5:3 G5:2 A5:4 G5:4
       E5:3 C5:3 A4:2 C5:4 E5:4   A5:12 -:4
       F5:4 E5:2 D5:2 A4:4 D5:4   G5:4 E5:2 D5:2 B4:4 E5:4
       A5:4 G5:2 F5:2 C5:4 F5:4   B5:4 A5:2 G5:2 D5:4 G5:4
       A5:6 G5:2 F5:4 C5:4        B5:6 A5:2 G5:4 D5:4
       G#5:8 B5:8                 E5:4 G#5:4 B5:4 D6:4`,
    ),
    drums: drums([
      drivingCrash, driving, driving, driving, driving, driving, driving, drivingFill,
      drivingCrash, driving, driving, driving, driving, driving, drivingFill, drivingFill,
    ]),
    chords: perBar(battleChords, (notes, step) =>
      [0, 3, 6, 10, 12].includes(step) ? notes.map((n) => ({ midi: n, steps: 2 })) : [],
    ),
    bass: perBar(battleChords, ([root], step) =>
      step % 2 ? [] : [{ midi: root - (step % 4 ? 12 : 24), steps: 2 }],
    ),
    arp: perBar(battleChords, (notes, step) => [
      { midi: notes[[0, 1, 2, 3, 2, 1, 2, 3][step % 8]] + 12, steps: 1 },
    ]),
  },
};

const revoltChords = [Am, Am, F, E7, Am, Am, Bb, E7];
const revoltBeat = ["ohohohohohohohoh", "k.kk..k.k.kk..k.", "....s.......s...", "t.....t...t....."];

const revolution: Song = {
  stepMs: 60_000 / 176 / 4,
  steps: 128,
  heavy: true,
  parts: {
    lead: melody(
      128,
      `A5:2 A5:2 G5:2 A5:4 E5:2 G5:4    A5:2 A5:2 C6:2 B5:4 A5:2 G5:4
       F5:4 A5:4 C6:4 A5:4             B5:6 G#5:6 E5:4
       A5:2 A5:2 G5:2 A5:4 E5:2 G5:4    A5:2 C6:2 E6:2 D6:4 C6:2 A5:4
       Bb5:4 D6:4 F6:4 D6:4            E6:8 G#5:4 B5:4`,
    ),
    drums: drums([
      ["c.h.h.h.h.h.h.h.", ...revoltBeat.slice(1)], revoltBeat, revoltBeat, revoltBeat,
      revoltBeat, revoltBeat, revoltBeat,
      ["o.h.o.h.........", "k.kk..k.k.k.k.k.", "....s...ssssssss", "t.....t...t.t.t."],
    ]),
    chords: perBar(revoltChords, (notes, step) =>
      step % 8 === 0 ? notes.map((n) => ({ midi: n, steps: 7 })) : [],
    ),
    bass: perBar(revoltChords, ([root], step) => [
      { midi: root - (step % 8 === 6 ? 12 : 24), steps: 1 },
    ]),
    arp: perBar(revoltChords, (notes, step) => [
      { midi: notes[3 - (step % 4)] + (step % 8 < 4 ? 12 : 24), steps: 1 },
    ]),
  },
};

const lobbyChords = [C, Am, F, G, C, Am, Dm, G];
const lobbyBeat = ["..h...h...h...h.", "k.........k.....", "....s.......s..."];

const lobby: Song = {
  stepMs: 60_000 / 104 / 4,
  steps: 128,
  heavy: false,
  parts: {
    lead: melody(
      128,
      `E5:4 G5:4 A5:6 G5:2   E5:4 D5:4 C5:8
       A4:4 C5:4 E5:6 D5:2   D5:8 -:8
       E5:4 G5:4 C6:6 B5:2   A5:4 G5:4 E5:8
       F5:4 E5:4 D5:4 C5:4   D5:6 G5:6 -:4`,
    ),
    drums: drums(Array.from({ length: 8 }, () => lobbyBeat)),
    chords: perBar(lobbyChords, (notes, step) =>
      [0, 6, 10].includes(step) ? notes.map((n) => ({ midi: n + 12, steps: 3 })) : [],
    ),
    bass: perBar(lobbyChords, ([root], step) =>
      step === 0 || step === 10
        ? [{ midi: root - 12, steps: 5 }]
        : step === 6
          ? [{ midi: root - 5, steps: 3 }]
          : [],
    ),
    arp: perBar(lobbyChords, (notes, step) =>
      step % 2 ? [{ midi: notes[(step >> 1) % 4] + 24, steps: 1 }] : [],
    ),
  },
};

const resultChords = [F, G, Em, Am, F, G, C, C];

const result: Song = {
  stepMs: 60_000 / 132 / 4,
  steps: 128,
  heavy: false,
  parts: {
    lead: melody(
      128,
      `C6:6 A5:2 F5:4 A5:4   B5:6 G5:2 D5:4 G5:4
       G5:6 B5:2 E5:8        A5:4 B5:4 C6:8
       C6:6 A5:2 F5:4 A5:4   D6:6 B5:2 G5:4 B5:4
       C6:4 G5:4 E5:4 G5:4   C6:12 -:4`,
    ),
    drums: drums([
      drivingCrash, driving, driving, driving, driving, driving, driving, drivingFill,
    ]),
    chords: perBar(resultChords, (notes, step) =>
      step % 4 === 2 ? notes.map((n) => ({ midi: n + 12, steps: 2 })) : [],
    ),
    bass: perBar(resultChords, ([root], step) =>
      step % 4 === 0 ? [{ midi: root - (step % 8 ? 12 : 24), steps: 3 }] : [],
    ),
    arp: perBar(resultChords, (notes, step) => [{ midi: notes[step % 4] + 24, steps: 1 }]),
  },
};

export const SONGS: Record<Track, Song> = { lobby, battle, revolution, result };
