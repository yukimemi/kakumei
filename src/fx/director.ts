import { SUIT_MARKS } from "../game/cards.ts";
import type { GameEvent } from "../game/engine.ts";
import type { PlayerView, RoomView } from "../game/protocol.ts";
import { particles } from "./particles.ts";

export interface Banner {
  key: number;
  text: string;
  sub?: string;
  tone: "crimson" | "gold" | "cyan" | "violet" | "steel";
  /** `slam` owns the screen; `strip` is a passing remark. */
  size: "slam" | "strip";
  ms: number;
}

const GOLD = ["#ffd75e", "#fff3c4", "#ff9f1c"];
const CRIMSON = ["#ff2e55", "#ff7b3d", "#ffd1a8"];
const CYAN = ["#38e8ff", "#c9fbff", "#5a8bff"];
const PARTY = ["#ff2e55", "#ffd75e", "#38e8ff", "#7dff9b", "#c78bff", "#ffffff"];

const calm = matchMedia("(prefers-reduced-motion: reduce)");

function shake(power: number, ms: number) {
  if (calm.matches) return;
  const stage = document.getElementById("stage");
  const frames = Array.from({ length: 9 }, (_, i) => {
    const left = 1 - i / 8;
    const x = (Math.random() * 2 - 1) * power * left;
    const y = (Math.random() * 2 - 1) * power * left;
    return { transform: `translate(${x}px, ${y}px) rotate(${x * 0.04}deg)` };
  });
  stage?.animate(frames, { duration: ms, easing: "linear" });
}

function flash(color: string, peak: number, ms: number) {
  if (calm.matches) return;
  document
    .getElementById("flash")
    ?.animate(
      [
        { background: color, opacity: peak },
        { background: color, opacity: 0 },
      ],
      { duration: ms, easing: "ease-out" },
    );
}

function buzz(pattern: number[]) {
  navigator.vibrate?.(pattern);
}

/** Middle of a seat on screen, or of the table when it has none. */
function seatCenter(id?: string) {
  const rect = id && document.querySelector(`[data-seat="${id}"]`)?.getBoundingClientRect();
  if (rect) return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  const table = document.getElementById("pile")?.getBoundingClientRect();
  if (table) return { x: table.x + table.width / 2, y: table.y + table.height / 2 };
  return { x: innerWidth / 2, y: innerHeight * 0.42 };
}

let nextKey = 1;

function banner(
  size: Banner["size"],
  tone: Banner["tone"],
  text: string,
  sub?: string,
  ms = size === "slam" ? 1300 : 800,
): Banner {
  return { key: nextKey++, size, tone, text, sub, ms };
}

/** Fires the visuals of one event and returns what to shout about it. */
export function stageEvent(event: GameEvent, view: RoomView): Banner | null {
  const who = (id: string) => view.players.find((p): p is PlayerView => p.id === id)?.name ?? "";
  const mine = "by" in event && event.by === view.you;
  const center = seatCenter();

  switch (event.type) {
    case "deal":
      return banner("slam", "gold", `第${view.round}戦`, "いざ、勝負", 1500);

    case "play": {
      const n = event.cards.length;
      const strong = event.ranks.some((r) => r >= 14);
      // Land with the card, not when it leaves the hand.
      setTimeout(() => {
        particles.burst({
          ...center,
          count: 8 + n * 7 + (strong ? 18 : 0),
          colors: strong ? GOLD : CYAN,
          speed: 260 + n * 90,
        });
        if (strong || n >= 2) particles.ring(center.x, center.y, 70 + n * 30, strong ? GOLD[0] : CYAN[0], 6, 0.45);
        shake(2 + n * 2 + (strong ? 3 : 0), 180);
      }, 130);
      if (mine) buzz([18]);
      return null;
    }

    case "stairs":
      for (let i = 0; i < event.count; i++)
        setTimeout(
          () =>
            particles.burst({
              x: innerWidth * ((i + 1) / (event.count + 1)),
              y: center.y + 60 - i * 26,
              count: 22,
              colors: CYAN,
              speed: 420,
              spread: 0.6,
            }),
          i * 80,
        );
      return banner("strip", "cyan", "階段", `${event.count}連`);

    case "revolution":
      setTimeout(() => {
        flash(event.on ? "#ff1744" : "#fff1c2", 0.85, 700);
        shake(22, 700);
        buzz([80, 40, 160]);
        const colors = event.on ? CRIMSON : GOLD;
        for (let i = 0; i < 3; i++)
          particles.ring(center.x, center.y, innerHeight * (0.45 + i * 0.25), colors[i], 26, 0.8 + i * 0.2);
        particles.burst({ ...center, count: 190, colors, speed: 1300, gravity: 260, life: 1.7, size: 4 });
        particles.burst({ x: center.x, y: innerHeight, count: 90, colors, speed: 1100, gravity: -120, life: 2, size: 5, shape: "ember", spread: 0.9 });
      }, 420);
      return event.on
        ? banner("slam", "crimson", "革命", `${who(event.by)} が強さをひっくり返した!`, 2300)
        : banner("slam", "gold", "革命返し", `${who(event.by)} が世界を元に戻した!`, 2300);

    case "elevenBack":
      flash("#7a5cff", 0.4, 400);
      particles.ring(center.x, center.y, 320, "#a48bff", 14);
      shake(6, 260);
      return banner("slam", "violet", "11バック", event.on ? "流れるまで強さ逆転" : "強さが元に戻った", 950);

    case "suitLock":
      particles.ring(center.x, center.y, 200, "#c4d2ff", 12, 0.4);
      shake(7, 220);
      buzz([30, 30, 30]);
      return banner("slam", "steel", "しばり", event.suits.map((s) => SUIT_MARKS[s]).join(" "), 820);

    case "numberLock":
      particles.ring(center.x, center.y, 200, "#c4d2ff", 12, 0.4);
      shake(7, 220);
      return banner("slam", "steel", "数しばり", "連番だけ!", 820);

    case "eightCut":
      particles.cut("#e9ffff", -0.32);
      setTimeout(() => particles.cut("#38e8ff", 0.42), 130);
      setTimeout(() => {
        flash("#d8fbff", 0.45, 300);
        shake(12, 320);
        particles.burst({ ...center, count: 70, colors: CYAN, speed: 950 });
      }, 200);
      if (mine) buzz([25, 30, 50]);
      return banner("slam", "cyan", "8切り", undefined, 950);

    case "spade3":
      particles.cut("#ffffff", -0.5);
      setTimeout(() => {
        flash("#c78bff", 0.5, 400);
        shake(14, 380);
        particles.burst({ ...center, count: 110, colors: ["#c78bff", "#ffffff", "#5a3bff"], speed: 1000 });
      }, 220);
      return banner("slam", "violet", "スペ3返し", `${who(event.by)} がジョーカーを討ち取った!`, 1250);

    case "reverse":
      particles.ring(center.x, center.y, 260, "#7dff9b", 10);
      return banner("strip", "cyan", "9リバース", "逆回り!");

    case "skip":
      return banner("strip", "cyan", "5飛ばし", `${event.count}人飛ばし`);

    case "give":
      return banner("strip", "gold", "7渡し", `${who(event.by)} → ${who(event.to)} に${event.count}枚`);

    case "discard":
      return banner("strip", "steel", "10捨て", `${who(event.by)} が${event.cards.length}枚捨てた`);

    case "exchange":
      return banner("strip", "gold", "カード交換", `${who(event.from)} → ${who(event.to)} に${event.count}枚`, 900);

    case "lastCard":
      particles.ring(seatCenter(event.by).x, seatCenter(event.by).y, 90, "#ff2e55", 8);
      return banner("strip", "crimson", "リーチ!", `${who(event.by)} あと1枚`, 750);

    case "finish": {
      const at = seatCenter(event.by);
      const first = event.place === 1;
      particles.burst({ ...at, count: first ? 140 : 60, colors: first ? GOLD : PARTY, speed: 800, life: 1.4 });
      if (mine) {
        buzz([40, 40, 40, 40, 140]);
        for (const x of [0, innerWidth])
          particles.burst({ x, y: innerHeight * 0.7, count: 90, colors: PARTY, speed: 1500, shape: "paper", size: 5, life: 2.6, spread: 0.7, gravity: 620 });
      }
      if (first) shake(10, 400);
      return banner("slam", first ? "gold" : "cyan", first ? "一抜け!" : `${event.place}位 上がり!`, who(event.by), 1600);
    }

    case "foul":
      flash("#30003a", 0.7, 700);
      shake(16, 500);
      return banner("slam", "violet", "反則上がり", `${who(event.by)} は最下位へ…`, 1600);

    case "fallen":
      setTimeout(() => {
        flash("#000000", 0.75, 900);
        shake(20, 600);
        const at = seatCenter(event.by);
        particles.burst({ ...at, count: 80, colors: ["#8c7a5b", "#ffd75e", "#3a2f22"], speed: 500, gravity: 1200, life: 1.4, size: 5, shape: "ember" });
      }, 800);
      if (mine) buzz([300]);
      return banner("slam", "crimson", "都落ち", `大富豪 ${who(event.by)}、大貧民へ転落!`, 2100);

    case "gekokujo": {
      const at = seatCenter(event.by);
      particles.burst({ x: center.x, y: innerHeight, count: 90, colors: CRIMSON, speed: 1200, gravity: -140, life: 1.8, size: 5, shape: "ember", spread: 0.9 });
      setTimeout(() => {
        flash("#ff1744", 0.8, 600);
        shake(24, 600);
        buzz(mine ? [60, 40, 60, 40, 300] : [80, 40, 160]);
        for (let i = 0; i < 3; i++)
          particles.ring(at.x, at.y, innerHeight * (0.4 + i * 0.25), CRIMSON[i], 24, 0.8 + i * 0.2);
      }, 620);
      setTimeout(() => {
        flash("#ffd75e", 0.7, 700);
        shake(16, 500);
        particles.burst({ ...at, count: 200, colors: GOLD, speed: 1300, gravity: 260, life: 1.8, size: 4 });
      }, 1100);
      return banner("slam", "gold", "下剋上", `${who(event.by)} が天下を取った! 全員の順位が逆転`, 2600);
    }

    case "over":
      return banner("slam", "gold", "決着", undefined, 900);

    case "pass":
    case "clear":
      return null;
  }
}

/** Confetti for the standings screen. */
export function celebrate() {
  for (const [x, delay] of [[0, 0], [innerWidth, 160], [innerWidth / 2, 420]] as const)
    setTimeout(
      () =>
        particles.burst({ x, y: innerHeight * 0.65, count: 80, colors: PARTY, speed: 1500, shape: "paper", size: 5, life: 3, spread: 0.8, gravity: 520 }),
      delay,
    );
}
