import { Clock3, Gamepad2, Pencil, Repeat2, Trophy } from "lucide-react";
import { useId, useState } from "react";
import {
  configSchema,
  registry,
  type GameId,
} from "../../../../packages/shared/src";
import { gameOptionFields } from "../../../../packages/shared/src/game-options";
import {
  Empty,
  ErrorBox,
  Field,
  Loading,
  Modal,
  ModalActions,
  SearchBox,
} from "../components/common";
import { Button } from "../components/ui/button";
import { act, send, useData } from "../lib";
import { GameAudioFields } from "./game-audio-fields";

export function GameDefaultSettings() {
  const { data: games, error, isLoading } = useData("/games");
  const [search, setSearch] = useState(""),
    [editGame, setEditGame] = useState<any>(null);
  const filtered =
    games?.filter((g: any) =>
      g.title.toLowerCase().includes(search.toLowerCase().trim()),
    ) ?? [];
  return (
    <>
      <div className="settings-section-intro">
        <div>
          <h2>Game defaults</h2>
          <p>
            Choose starting options for each game. You can adjust them during
            game setup.
          </p>
        </div>
        <SearchBox
          value={search}
          onChange={setSearch}
          placeholder="Search game defaults"
        />
      </div>
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : !filtered.length ? (
        <Empty title="No matching games" text="Try another game name." />
      ) : (
        <div className="settings-games-grid">
          {filtered.map((g: any) => {
            const v = configSchema.parse(g.settings);
            const points =
              g.id === "family-feud"
                ? `${v.multiplier}×`
                : g.id === "sing-it-guess-it"
                  ? v.lyricsPoints
                  : v.points;
            return (
              <section className="panel settings-game-card" key={g.id}>
                <div className="settings-game-heading">
                  <span style={{ color: registry[g.id as GameId].color }}>
                    <Gamepad2 size={22} />
                  </span>
                  <div>
                    <h3>{g.title}</h3>
                    <p>{v.mode.replaceAll("-", " ")}</p>
                  </div>
                </div>
                <div className="settings-game-metrics">
                  <div>
                    <Clock3 size={14} />
                    <strong>{v.timer ? `${v.timer}s` : "Off"}</strong>
                    <small>Timer</small>
                  </div>
                  <div>
                    <Repeat2 size={14} />
                    <strong>{v.rounds}</strong>
                    <small>
                      {g.id === "flip-card-challenge" ? "Cards" : "Rounds"}
                    </small>
                  </div>
                  <div>
                    <Trophy size={14} />
                    <strong>{points}</strong>
                    <small>
                      {g.id === "family-feud"
                        ? "Multiplier"
                        : g.id === "sing-it-guess-it"
                          ? "Lyrics points"
                          : "Points"}
                    </small>
                  </div>
                </div>
                <Button variant="outline" onClick={() => setEditGame(g)}>
                  <Pencil size={14} /> Edit defaults
                </Button>
              </section>
            );
          })}
        </div>
      )}
      {editGame && (
        <GameDefaults game={editGame} onClose={() => setEditGame(null)} />
      )}
    </>
  );
}
function GameDefaults({ game, onClose }: { game: any; onClose: () => void }) {
  const formId = useId();
  const { data: media } = useData("/media");
  const [busy, setBusy] = useState(false),
    [v, setV] = useState(configSchema.parse(game.settings));
  return (
    <Modal
      title={`${game.title} · Defaults`}
      onClose={() => {
        if (!busy) onClose();
      }}
      className="game-defaults-modal"
      footer={
        <ModalActions
          onCancel={onClose}
          form={formId}
          submitLabel="Save defaults"
          busy={busy}
        />
      }
    >
      <div className="settings-default-intro">
        <span style={{ color: registry[game.id as GameId].color }}>
          <Gamepad2 size={24} />
        </span>
        <p>These options are used when setting up a new game.</p>
      </div>
      <form
        id={formId}
        className="settings-default-form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          if (
            await act(
              () => send(`/games/${game.id}`, v, "PUT"),
              "Game defaults saved",
            )
          )
            onClose();
          setBusy(false);
        }}
      >
        <Field label="Game mode">
          <select
            value={v.mode}
            onChange={(e) => setV({ ...v, mode: e.target.value })}
          >
            {[...new Set([v.mode, ...registry[game.id as GameId].modes])].map(
              (mode) => (
                <option key={mode} value={mode}>
                  {mode.replaceAll("-", " ")}
                </option>
              ),
            )}
          </select>
        </Field>
        {[
          {
            key: "timer",
            label: "Timer (seconds, 0 = off)",
            min: 0,
            max: 7200,
          },
          {
            key: "rounds",
            label: game.id === "flip-card-challenge" ? "Cards" : "Rounds",
            min: 1,
            max: 100,
          },
          ...gameOptionFields[game.id as GameId],
        ].map(({ key, label, min, max }) => (
          <Field label={label} key={key}>
            <input
              required
              type="number"
              min={min}
              max={max}
              step="1"
              value={v[key as keyof typeof v] as number}
              onChange={(e) => setV({ ...v, [key]: Number(e.target.value) })}
            />
          </Field>
        ))}
        <GameAudioFields
          config={v}
          assets={media ?? []}
          change={(key, value) => setV({ ...v, [key]: value })}
        />
      </form>
    </Modal>
  );
}
