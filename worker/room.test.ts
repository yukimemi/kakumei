import { describe, expect, it } from "vitest";
import type { ClientMessage } from "../src/game/protocol.ts";
import { createRoom, drop, handle, join, nextAction, type RoomState, tick, viewFor } from "./room.ts";

const rng = Math.random;

function seat(room: RoomState, name: string): string {
  const player = join(room, `token-of-${name}-000000`, name, "🦁");
  if (typeof player === "string") throw new Error(player);
  return player.id;
}

function must(room: RoomState, id: string, message: ClientMessage, now = 0) {
  const update = handle(room, id, message, now, rng);
  if (typeof update === "string") throw new Error(update);
  return update;
}

/** Runs CPUs and timeouts until the game wants a connected human, or ends. */
function settle(room: RoomState) {
  let now = room.busyUntil;
  for (let i = 0; i < 3000; i++) {
    const action = nextAction(room);
    if (!action) break;
    now = Math.max(now, action.at);
    tick(room, now, rng);
  }
  return now;
}

describe("room", () => {
  it("never shows a player anyone else's cards", () => {
    const room = createRoom("1234", 0);
    const a = seat(room, "a");
    const b = seat(room, "b");
    must(room, a, { t: "start" });
    const seen = JSON.stringify(viewFor(room, a));
    expect(viewFor(room, a).table?.hand).toHaveLength(27);
    expect(viewFor(room, a).table?.hand).not.toEqual(viewFor(room, b).table?.hand);
    expect(seen).not.toContain("token-of");
    expect(seen).not.toContain(JSON.stringify(viewFor(room, b).table?.hand));
  });

  it("lets only the host change rules, and keeps bad values out", () => {
    const room = createRoom("1234", 0);
    const a = seat(room, "a");
    const b = seat(room, "b");
    expect(handle(room, b, { t: "settings", rules: { stairs: false } }, 0, rng)).toBe("notHost");
    must(room, a, { t: "settings", rules: { stairs: false, jokers: 9 as never } });
    expect(room.rules.stairs).toBe(false);
    expect(room.rules.jokers).toBe(2);
  });

  it("passes the host's buttons on while the host is away", () => {
    const room = createRoom("1234", 0);
    const a = seat(room, "a");
    const b = seat(room, "b");
    drop(room, a, 0);
    expect(viewFor(room, b).host).toBe(b);
    seat(room, "a");
    expect(viewFor(room, b).host).toBe(a);
  });

  it("puts events on the clock in order, never on top of each other", () => {
    const room = createRoom("1234", 0);
    const a = seat(room, "a");
    must(room, a, { t: "addBot" });
    must(room, a, { t: "addBot" });
    const deal = must(room, a, { t: "start" }, 1000);
    let last = deal.events.at(-1)!.at;
    expect(last).toBeGreaterThan(1000);
    const player = room.players.find((p) => p.id === a)!;
    player.auto = true;
    for (let now = 1000; room.game?.phase !== "over"; now += 50) {
      for (const event of tick(room, now, rng)?.events ?? []) {
        expect(event.at).toBeGreaterThan(last);
        last = event.at;
      }
    }
  });

  it("covers for someone who drops, and hands the seat back on return", () => {
    const room = createRoom("1234", 0);
    const a = seat(room, "a");
    const b = seat(room, "b");
    must(room, a, { t: "start" });
    room.game!.turn = room.game!.seats.findIndex((s) => s.id === b);
    drop(room, b, room.busyUntil);
    const due = nextAction(room)!;
    expect(tick(room, due.at - 1, rng)).toBeNull();
    expect(tick(room, due.at, rng)).not.toBeNull();
    expect(viewFor(room, a).players.find((p) => p.id === b)?.auto).toBe(true);
    seat(room, "b");
    expect(viewFor(room, a).players.find((p) => p.id === b)?.auto).toBe(false);
  });

  it("stands still while every phone is gone", () => {
    const room = createRoom("1234", 0);
    const a = seat(room, "a");
    must(room, a, { t: "addBot" });
    must(room, a, { t: "start" });
    drop(room, a, 0);
    expect(nextAction(room)).toBeNull();
  });

  it("finishes the round for a leaver, then clears the seat and the titles", () => {
    const room = createRoom("1234", 0);
    const a = seat(room, "a");
    const b = seat(room, "b");
    const late = () => viewFor(room, a).players.find((p) => p.name === "late");
    must(room, a, { t: "addBot" });
    must(room, a, { t: "start" });
    must(room, b, { t: "leave" });
    seat(room, "late");
    expect(late()?.waiting).toBe(true);
    room.players.find((p) => p.id === a)!.auto = true;
    const now = settle(room);
    expect(viewFor(room, a).phase).toBe("result");
    expect(room.players.some((p) => p.id === b)).toBe(false);
    must(room, a, { t: "start" }, now);
    expect(late()?.waiting).toBe(false);
    // New faces: no exchange carried over from people who are gone.
    expect(viewFor(room, a).phase).toBe("play");
  });

  it("gives out points and starts the next round with an exchange", () => {
    const room = createRoom("1234", 0);
    const a = seat(room, "a");
    for (let i = 0; i < 3; i++) must(room, a, { t: "addBot" });
    must(room, a, { t: "start" });
    room.players[0].auto = true;
    const now = settle(room);
    expect(room.players.map((p) => p.points).toSorted()).toEqual([0, 1, 2, 3]);
    must(room, a, { t: "start" }, now);
    expect(viewFor(room, a).phase).toBe("exchange");
    expect(viewFor(room, a).round).toBe(2);
  });
});
