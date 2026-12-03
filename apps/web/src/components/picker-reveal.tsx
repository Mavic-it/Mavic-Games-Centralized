import { useEffect, useState } from "react";
export function PickerReveal({
  selected,
  revealAt,
  projection = false,
}: {
  selected: { id: string; name: string }[];
  revealAt: number;
  projection?: boolean;
}) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    setNow(Date.now());
    const interval = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(interval);
  }, [revealAt]);
  const seconds = Math.max(0, Math.ceil((revealAt - now) / 1000));
  return seconds > 0 ? (
    <div className="draw-countdown">
      <div className="spin-wheel">
        <span>✦</span>
      </div>
      <strong>{seconds}</strong>
      <p>Who will it be?</p>
    </div>
  ) : (
    <>
      {selected.map((p) =>
        projection ? (
          <h1 key={p.id}>{p.name}</h1>
        ) : (
          <div className="picked-name" key={p.id}>
            {p.name}
          </div>
        ),
      )}
    </>
  );
}
