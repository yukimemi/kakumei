// What the README GIF shows. The recorder itself knows nothing about the game.
import type { Card } from "../../src/game/cards.ts";
import type { Game, GameEvent } from "../../src/game/engine.ts";
import type { ClientMessage, TimedEvent } from "../../src/game/protocol.ts";
import type { Phone } from "./record.ts";
import type { Take } from "./rehearse.ts";

export const PHONES = [
  { name: "パパ", avatar: "🦁" },
  { name: "ママ", avatar: "🐰" },
] as const;
export const CPUS = 2;
export const BACKDROP = "radial-gradient(120% 90% at 50% 0%, #4a0f2e, #12081f)";

/** The message a player would send to cause the first of these events. */
export const toMessage: (events: readonly GameEvent[], game: Game) => ClientMessage = ([first]) => {
  if (first.type === "play") return { t: "play", cards: first.cards };
  if (first.type === "pass") return { t: "pass" };
  throw new Error(`no message for ${first.type}`);
};

const firstRevolution = (events: readonly TimedEvent[]) => events.find((e) => e.type === "revolution");

/** Lower is better; null when the round is not worth filming. */
export function rate({ events, ids, order }: Take): number | null {
  const revolution = firstRevolution(events);
  if (revolution?.by !== ids[0] || order[0] !== ids[0]) return null;
  return (revolution.at - events[0].at) * 2 + events[events.length - 1].at;
}

/** The parts to keep, in server time. */
export function scenes(events: readonly TimedEvent[]): [from: number, to: number][] {
  const revolution = firstRevolution(events)!;
  const winner = events.find((e) => e.type === "finish")!;
  const over = events[events.length - 1];
  return [
    [events[0].at - 2200, revolution.at + 3400],
    [winner.at - 1600, winner.at + 1700],
    [over.at - 400, over.at + 4200],
  ];
}

/** Does with taps what `message` says. */
export async function act(phone: Phone, message: ClientMessage, hand: readonly Card[]) {
  if (message.t === "pass") return phone.tap(".mine .btn-pass");
  if (message.t !== "play") throw new Error(`cannot act out ${message.t}`);
  for (const card of message.cards) await phone.tap(".hand-card", hand.indexOf(card));
  await phone.tap(".mine .btn-go");
}
