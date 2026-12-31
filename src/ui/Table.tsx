import { type CSSProperties, useEffect, useState } from "react";
import { type Card, SUIT_MARKS } from "../game/cards.ts";
import { isFoulFinish, isReversed } from "../game/engine.ts";
import { type Field, type Illegal, legalMoves, resolvePlay } from "../game/plays.ts";
import type { PlayerView, RoomView, TableView } from "../game/protocol.ts";
import type { RoomClient, Snapshot } from "../net/roomClient.ts";
import { Hand } from "./Hand.tsx";
import { Pile } from "./Pile.tsx";

const WHY: Record<Illegal, string> = {
  shape: "この組み合わせは出せない",
  kind: "場と同じ出し方で",
  count: "枚数を合わせて",
  weak: "もっと強いカードで",
  suitLock: "しばり中! マークを合わせて",
  numberLock: "数しばり中! 連番で",
};

export function Table({ client, snapshot }: { client: RoomClient; snapshot: Snapshot }) {
  const [picked, setPicked] = useState<ReadonlySet<Card>>(new Set());
  const { view, pile, sweeping, busy, gifts } = snapshot;
  const table = view?.table;
  if (!view || !table) return null;

  const { players, you, rules } = view;
  const me = players.find((p) => p.id === you);
  const seated = players.filter((p) => !p.waiting);
  const mySeat = seated.findIndex((p) => p.id === you);
  const others = [...seated.slice(mySeat + 1), ...seated.slice(0, Math.max(0, mySeat))];
  const chosen = table.hand.filter((c) => picked.has(c));
  const reversed = isReversed(table);

  const toggle = (card: Card) => {
    const next = new Set(chosen);
    if (!next.delete(card)) next.add(card);
    setPicked(next);
  };
  const submit = (message: Parameters<RoomClient["send"]>[0]) => {
    client.send(message);
    setPicked(new Set());
  };

  const acting = !busy && table.waitingFor.includes(you);
  const field: Field = {
    rules,
    top: table.trick.at(-1) ?? null,
    reversed,
    suitLock: table.suitLock,
    numberLock: table.numberLock,
  };
  const choosing = table.owes !== null || table.pending?.by === you;
  const moves = acting && !choosing ? legalMoves(table.hand, field) : null;
  const usable = moves && new Set(moves.flatMap((m) => m.cards));

  return (
    <div className="table">
      <ul className="seats" data-count={others.length} data-dir={table.dir}>
        {others.map((p) => (
          <Seat key={p.id} player={p} active={table.waitingFor.includes(p.id)} />
        ))}
      </ul>

      <div className="center">
        <div className="signs">
          {table.revolution && <span className="sign sign-crimson">革命中</span>}
          {table.elevenBack && <span className="sign sign-violet">11バック</span>}
          {table.suitLock && (
            <span className="sign sign-steel">
              しばり {table.suitLock.map((s) => SUIT_MARKS[s]).join("")}
            </span>
          )}
          {table.numberLock && <span className="sign sign-steel">数しばり</span>}
          {rules.nineReverse && (
            <span className="sign sign-plain">{table.dir === 1 ? "↻ 右回り" : "↺ 左回り"}</span>
          )}
        </div>
        <Pile plays={pile} sweeping={sweeping} />
        <p className="order">
          {reversed ? "3 が最強" : "2 が最強"}
          <span>{reversed ? "2 ‹ A ‹ K … 4 ‹ 3" : "3 ‹ 4 … K ‹ A ‹ 2"}</span>
        </p>
      </div>

      <section className="mine" data-active={acting}>
        {table.deadline !== null && acting && (
          <Fuse key={table.deadline} ms={table.deadline - client.clock.now()} />
        )}
        <Actions
          view={view}
          table={table}
          field={field}
          me={me}
          chosen={chosen}
          acting={acting}
          stuck={moves?.length === 0}
          onSubmit={submit}
        />
        <Hand
          cards={table.hand}
          selected={new Set(chosen)}
          usable={usable}
          gifts={gifts}
          round={view.round}
          onToggle={toggle}
        />
        {me && <MyPlate player={me} />}
      </section>
    </div>
  );
}

function Seat({ player, active }: { player: PlayerView; active: boolean }) {
  const offline = !player.bot && !player.connected;
  return (
    <li
      className="seat"
      data-seat={player.id}
      data-active={active}
      data-out={player.place !== null || player.fallen}
      data-passed={player.passed}
    >
      <span className="seat-face">
        {player.avatar}
        {player.place === null && !player.fallen && (
          <b className="seat-count" data-low={player.cards <= 3}>
            {player.cards}
          </b>
        )}
      </span>
      <span className="seat-name">{player.name}</span>
      <span className="seat-note">
        {player.fallen
          ? "最下位"
          : player.place !== null
            ? `${player.place}位`
            : player.passed
              ? "パス"
              : offline
                ? "通信中…"
                : (player.title ?? "")}
      </span>
    </li>
  );
}

function MyPlate({ player }: { player: PlayerView }) {
  return (
    <div className="plate" data-seat={player.id}>
      <span>{player.avatar}</span>
      <b>{player.name}</b>
      {player.title && <span className="plate-title">{player.title}</span>}
      <span className="plate-count">残り {player.cards}枚</span>
    </div>
  );
}

function Actions({
  view,
  table,
  field,
  me,
  chosen,
  acting,
  stuck,
  onSubmit,
}: {
  view: RoomView;
  table: TableView;
  field: Field;
  me: PlayerView | undefined;
  chosen: Card[];
  acting: boolean;
  stuck: boolean;
  onSubmit: (message: Parameters<RoomClient["send"]>[0]) => void;
}) {
  const nameOf = (id: string | undefined) => view.players.find((p) => p.id === id)?.name ?? "";

  if (me?.waiting) return <p className="prompt">次の勝負から参加できます</p>;
  if (me?.fallen) return <p className="prompt">次こそ下剋上!</p>;
  if (me?.place) return <p className="prompt">{me.place}位で上がり! みんなの勝負を見届けよう</p>;
  if (!acting) {
    const waiting = table.waitingFor.filter((id) => id !== view.you).map(nameOf);
    return (
      <p className="prompt prompt-quiet">
        {waiting.length
          ? `${waiting.join("・")} ${view.phase === "exchange" ? "がカードを選択中…" : "の番"}`
          : "…"}
      </p>
    );
  }

  if (table.owes) {
    const { to, count } = table.owes;
    return (
      <>
        <p className="prompt">
          {nameOf(to)} に渡すカードを{count}枚えらぶ
        </p>
        <div className="buttons">
          <button
            type="button"
            className="btn btn-go"
            disabled={chosen.length !== count}
            onClick={() => onSubmit({ t: "choose", cards: chosen })}
          >
            渡す({chosen.length}/{count})
          </button>
        </div>
      </>
    );
  }

  if (table.pending) {
    const { kind, to, max } = table.pending;
    const give = kind === "give";
    return (
      <>
        <p className="prompt">
          {give ? `7渡し! ${nameOf(to)} に` : "10捨て! "}
          {max}枚まで{give ? "渡せる" : "捨てられる"}
        </p>
        <div className="buttons">
          <button
            type="button"
            className="btn btn-go"
            disabled={chosen.length > max}
            onClick={() => onSubmit({ t: "choose", cards: chosen })}
          >
            {chosen.length === 0
              ? give
                ? "渡さない"
                : "捨てない"
              : `${chosen.length}枚 ${give ? "渡す" : "捨てる"}`}
          </button>
        </div>
      </>
    );
  }

  const play = chosen.length ? resolvePlay(chosen, field) : null;
  const refused = typeof play === "string" ? WHY[play] : null;
  const foul =
    play !== null &&
    typeof play !== "string" &&
    chosen.length === table.hand.length &&
    isFoulFinish(play, field.rules, field.reversed);
  return (
    <>
      <p className="prompt" data-warn={foul || refused !== null}>
        {foul
          ? "反則上がりで最下位になるよ!"
          : (refused ??
            (stuck ? "出せるカードがない…" : field.top ? "あなたの番!" : "あなたの番! 好きなカードを出そう"))}
      </p>
      <div className="buttons">
        <button
          type="button"
          className="btn btn-pass"
          data-stuck={stuck}
          disabled={!field.top}
          onClick={() => onSubmit({ t: "pass" })}
        >
          パス
        </button>
        <button
          type="button"
          className="btn btn-go"
          disabled={play === null || typeof play === "string"}
          onClick={() => onSubmit({ t: "play", cards: chosen })}
        >
          出す!
        </button>
      </div>
    </>
  );
}

/** Burns down to the turn limit. */
function Fuse({ ms }: { ms: number }) {
  const [length] = useState(Math.max(0, ms));
  const [urgent, setUrgent] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setUrgent(true), Math.max(0, length - 6000));
    return () => clearTimeout(timer);
  }, [length]);
  return (
    <div className="fuse" data-urgent={urgent} style={{ "--ms": `${length}ms` } as CSSProperties} />
  );
}
