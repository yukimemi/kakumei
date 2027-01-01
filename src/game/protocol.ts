import type { Card, Suit } from "./cards.ts";
import type { GameEvent, Refusal, Title, TrickPlay } from "./engine.ts";
import type { Rules } from "./rules.ts";

export const MAX_PLAYERS = 8;
export const NAME_LENGTH = 8;
export const AVATARS = [
  "🦁", "🐯", "🐼", "🦊", "🐸", "🐙", "🦄", "🐲",
  "🐧", "🐰", "🐻", "🦖", "👑", "🥷", "🤖", "👻",
] as const;
export const TURN_LIMITS = [0, 20, 40] as const;
export const BGM_MODES = ["ensemble", "unison", "host"] as const;

export type TurnLimit = (typeof TURN_LIMITS)[number];
export type BgmMode = (typeof BGM_MODES)[number];
export type Track = "lobby" | "battle" | "revolution" | "result";

export interface Profile {
  name: string;
  avatar: string;
}

export interface PlayerView extends Profile {
  id: string;
  bot: boolean;
  connected: boolean;
  /** The CPU is covering for a disconnected human. */
  auto: boolean;
  /** Sitting out until the next round starts. */
  waiting: boolean;
  points: number;
  cards: number;
  passed: boolean;
  /** Title won last round, or this round once it is over. */
  title: Title | null;
  /** 1-based place this round, null while still playing. */
  place: number | null;
  /** Dropped to the bottom by a foul or by losing the crown. */
  fallen: boolean;
}

export interface TableView {
  hand: Card[];
  turn: string | null;
  dir: 1 | -1;
  trick: TrickPlay[];
  revolution: boolean;
  elevenBack: boolean;
  suitLock: Suit[] | null;
  numberLock: boolean;
  pending: { kind: "give" | "discard"; by: string; to: string; max: number } | null;
  /** Cards you must hand back in the exchange. */
  owes: { to: string; count: number } | null;
  /** Everyone the table is waiting for. */
  waitingFor: string[];
  /** Server time the current choice times out. */
  deadline: number | null;
}

export interface RoomView {
  code: string;
  you: string;
  host: string;
  phase: "lobby" | "exchange" | "play" | "result";
  round: number;
  players: PlayerView[];
  rules: Rules;
  turnLimit: TurnLimit;
  bgmMode: BgmMode;
  bgm: { track: Track; startAt: number };
  /** Set while the round is on hold. */
  paused: { by: string } | null;
  /** Your place in the phone orchestra; `size` 0 means you are silent. */
  orchestra: { index: number; size: number };
  table: TableView | null;
}

export type TimedEvent = GameEvent & { at: number };

/** One phone's turn to chirp for the listener. */
export interface TuningSlot {
  id: string;
  at: number;
}

/** Why the listener could not place a phone. */
export type TuningFault = "unheard" | "unsteady";

export type ClientMessage =
  | { t: "hello"; token: string; name: string; avatar: string }
  | { t: "ping"; c: number }
  | { t: "sound"; on: boolean }
  | { t: "settings"; rules?: Partial<Rules>; turnLimit?: TurnLimit; bgmMode?: BgmMode }
  | { t: "addBot" }
  | { t: "remove"; id: string }
  | { t: "start" }
  /** Back to the lobby, abandoning the round if one is running. */
  | { t: "lobby" }
  | { t: "pause" }
  | { t: "resume" }
  | { t: "play"; cards: Card[] }
  | { t: "pass" }
  /** Answers an exchange, a 7-give or a 10-discard. */
  | { t: "choose"; cards: Card[] }
  | { t: "soundcheck" }
  /** This phone's microphone is open; have everyone chirp in turn. */
  | { t: "tune" }
  /** What the listener worked out: ms each phone should play earlier. */
  | { t: "tuned"; shifts: Record<string, number>; faults: Record<string, TuningFault> }
  | { t: "leave" };

export type Denial =
  | Refusal
  | "roomFull"
  | "noRoom"
  | "removed"
  | "notHost"
  | "tooFew"
  | "paused"
  | "playing"
  | "tuning"
  | "badMessage";

export type ServerMessage =
  | { t: "pong"; c: number; s: number }
  /** Run each event at its `at`, then show `view` at `applyAt`. */
  | { t: "state"; view: RoomView; events: TimedEvent[]; applyAt: number }
  | { t: "soundcheck"; at: number }
  | { t: "tune"; listener: string; slots: TuningSlot[]; endsAt: number }
  /** `shift` is null when this phone could not be compared; `fault` is set if it was the reason. */
  | {
      t: "tuned";
      shift: number | null;
      fault: TuningFault | null;
      faults: { name: string; fault: TuningFault }[];
      /** Names only, for tabs that still run the previous client after a deploy. */
      missed: string[];
    }
  | { t: "denied"; reason: Denial };

/** Head start that lets every phone hear about an event before it plays. */
export const LEAD_MS = 280;

/** How long each event holds the stage before the next one starts. */
export const EVENT_MS: Record<GameEvent["type"], number> = {
  deal: 1700,
  exchange: 900,
  play: 380,
  pass: 260,
  stairs: 700,
  spade3: 1300,
  revolution: 2400,
  elevenBack: 1000,
  suitLock: 850,
  numberLock: 850,
  reverse: 750,
  skip: 750,
  eightCut: 1000,
  give: 700,
  discard: 600,
  lastCard: 700,
  finish: 1700,
  foul: 1700,
  fallen: 2200,
  gekokujo: 2700,
  clear: 420,
  over: 900,
};
