import { Check, MonitorUp, Shuffle } from "lucide-react";
import { useState, useEffect } from "react";
import { useSession } from "./session-hooks";
import { CheckList } from "../components/check-list";
import { ErrorBox, Field, Loading, PageTitle } from "../components/common";
import { PickerReveal } from "../components/picker-reveal";
import { Button } from "../components/ui/button";
import { act, api, send, useData } from "../lib";
export function Picker({ initialIds = [] }: { initialIds?: string[] }) {
  const { data: players, error, isLoading } = useData("/players?limit=1000");
  const [ids, setIds] = useState<string[]>(initialIds);
  const [count, setCount] = useState(1);
  const [pickTeams, setPickTeams] = useState(false);
  const [preventRepeat, setPreventRepeat] = useState(true);
  const [session, setSession] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const { data: liveSession } = useSession(session?.id, "host");
  useEffect(() => {
    if (liveSession?.id === session?.id)
      setSession((current: any) =>
        !current || liveSession.version > current.version
          ? liveSession
          : current,
      );
  }, [liveSession, session?.id]);
  useEffect(() => {
    let alive = true;
    const id = localStorage.getItem("gamehub-picker");
    if (id)
      api("/sessions/" + id)
        .then((s) => {
          if (!alive || s.purpose !== "picker") return;
          setSession(s);
          setIds(
            s.players
              .filter((p: any) => !p.excluded)
              .map((p: any) => p.playerId),
          );
          setCount(s.state.picker.selected.length || 1);
          setPickTeams(s.state.config.title === "Random team picker");
          setPreventRepeat(s.state.config.preventRepeat !== false);
        })
        .catch(() => localStorage.removeItem("gamehub-picker"));
    return () => {
      alive = false;
    };
  }, []);

  const pick = async () => {
    setBusy(true);
    await act(async () => {
      let s = session;
      if (!s) {
        const game = await api("/games");
        s = await send("/sessions", {
          gameId: "flip-card-challenge",
          purpose: "picker",
          config: {
            ...game.find((g: any) => g.id === "flip-card-challenge").settings,
            title: pickTeams ? "Random team picker" : "Random player picker",
            preventRepeat,
          },
          playerIds: ids,
          randomTeams: pickTeams ? 2 : 0,
          questionIds: [],
        });
      }
      s = await send(`/sessions/${s.id}/commands`, {
        id: crypto.randomUUID(),
        version: s.version,
        type: pickTeams ? "picker-team" : "picker",
        value: count,
      });
      setSession(s);
      localStorage.setItem("gamehub-picker", s.id);
    }, "Selection ready for your review");
    setBusy(false);
  };
  return (
    <>
      <PageTitle
        level={2}
        title="Random selection"
        description={
          session
            ? "Review the saved draw or start a new one to change participants."
            : "Choose participants and draw a name."
        }
      >
        {session && (
          <Button variant="outline" asChild>
            <a href={`/display/${session.id}`} target="gamehub-projection">
              <MonitorUp size={16} /> Open projection
            </a>
          </Button>
        )}
      </PageTitle>
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : (
        <div className="picker-layout">
          <section className="panel">
            <div className="section-heading">
              <h2>Eligible participants</h2>
              <Button
                size="sm"
                variant="outline"
                disabled={!!session}
                onClick={() =>
                  setIds(players?.items.map((p: any) => p.id) ?? [])
                }
              >
                Select all
              </Button>
            </div>
            <p className="muted">
              {ids.length} participants in{" "}
              {session ? "this saved draw" : "the draw"}.
            </p>
            <CheckList
              items={players?.items ?? []}
              value={ids}
              onChange={setIds}
              disabled={!!session}
              searchable
            />
            <label className="toggle-row">
              <span>Pick a balanced team</span>
              <input
                type="checkbox"
                checked={pickTeams}
                disabled={!!session}
                onChange={(e) => setPickTeams(e.target.checked)}
              />
            </label>
            <label className="toggle-row">
              <span>Prevent repeat winners</span>
              <input
                type="checkbox"
                checked={preventRepeat}
                disabled={!!session}
                onChange={(e) => setPreventRepeat(e.target.checked)}
              />
            </label>
            <Field label="Number to pick">
              <input
                type="number"
                min="1"
                max="100"
                value={count}
                onChange={(e) => setCount(+e.target.value)}
              />
            </Field>
            <Button disabled={!ids.length || busy} onClick={pick}>
              <Shuffle size={16} />
              {busy ? "Choosing…" : "Pick players"}
            </Button>
            {session && (
              <p className="muted">
                The active draw uses its saved participant pool. Start a new
                draw to change participants.
              </p>
            )}
          </section>
          <section className="panel picker-stage">
            <Shuffle size={48} className={busy ? "spin" : ""} />
            <h2>
              {busy
                ? "Choosing a participant…"
                : session
                  ? "Selection result"
                  : "Ready to draw"}
            </h2>
            {session && (
              <PickerReveal
                selected={session.state.picker.selected}
                revealAt={session.state.picker.revealAt ?? 0}
              />
            )}
            {session && (
              <div className="actions">
                <Button
                  onClick={() =>
                    act(async () => {
                      setSession(
                        await send(`/sessions/${session.id}/commands`, {
                          id: crypto.randomUUID(),
                          version: session.version,
                          type: "picker-accept",
                        }),
                      );
                    }, "Winners accepted")
                  }
                >
                  <Check size={16} />
                  Accept
                </Button>
                <Button variant="outline" onClick={pick}>
                  Redraw
                </Button>
                <Button
                  variant="ghost"
                  onClick={() =>
                    act(
                      async () =>
                        setSession(
                          await send(`/sessions/${session.id}/commands`, {
                            id: crypto.randomUUID(),
                            version: session.version,
                            type: "picker-reset",
                          }),
                        ),
                      "Winner history reset",
                    )
                  }
                >
                  Reset history
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    localStorage.removeItem("gamehub-picker");
                    setSession(null);
                  }}
                >
                  New draw
                </Button>
              </div>
            )}
          </section>
        </div>
      )}
    </>
  );
}
