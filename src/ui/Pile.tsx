import { useLayoutEffect, useRef } from "react";
import type { PilePlay } from "../net/roomClient.ts";
import { CardFace } from "./CardFace.tsx";

/** Older plays are buried anyway. */
const VISIBLE = 5;

export function Pile({ plays, sweeping }: { plays: readonly PilePlay[]; sweeping: boolean }) {
  return (
    <div id="pile" className="pile" data-sweeping={sweeping}>
      {plays.length === 0 || sweeping ? <span className="pile-empty">場</span> : null}
      {plays.slice(-VISIBLE).map((play, i, shown) => (
        <Thrown key={play.key} play={play} depth={shown.length - 1 - i} />
      ))}
    </div>
  );
}

function Thrown({ play, depth }: { play: PilePlay; depth: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const { key, by, cards } = play;
  // Any fixed scatter will do, as long as a card keeps its own.
  const tilt = ((key * 47) % 19) - 9;
  const dx = ((key * 31) % 17) - 8;
  const dy = ((key * 23) % 13) - 6;

  useLayoutEffect(() => {
    const el = ref.current;
    const seat = document.querySelector(`[data-seat="${by}"]`)?.getBoundingClientRect();
    if (!el || !seat) return;
    const here = el.getBoundingClientRect();
    const x = seat.x + seat.width / 2 - (here.x + here.width / 2);
    const y = seat.y + seat.height / 2 - (here.y + here.height / 2);
    const flight = el.animate(
      [
        { translate: `${x}px ${y}px`, scale: 0.5, rotate: `${tilt * 9}deg`, opacity: 0.4 },
        { translate: "0 0", scale: 1.32, rotate: "0deg", opacity: 1, offset: 0.62, easing: "cubic-bezier(.6,0,1,.6)" },
        { translate: "0 0", scale: 1, rotate: "0deg", opacity: 1 },
      ],
      { duration: 210, easing: "cubic-bezier(.2,.7,.3,1)" },
    );
    return () => flight.cancel();
  }, [by, tilt]);

  return (
    <div
      ref={ref}
      className="thrown"
      data-depth={Math.min(depth, 2)}
      style={{ transform: `translate(${dx}px, ${dy - depth * 7}px) rotate(${tilt}deg)` }}
    >
      {cards.map((card) => (
        <CardFace key={card} card={card} />
      ))}
    </div>
  );
}
