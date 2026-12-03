import { HardDrive, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { useParams } from "react-router-dom";
import { Empty, Field, Modal, PageTitle } from "../components/common";
import { Button } from "../components/ui/button";
import { act, date, send, useData } from "../lib";
export function SettingsPage() {
  const { section } = useParams();
  const { data: settings } = useData("/settings");
  const { data: games } = useData("/games");
  const { data: backups } = useData("/backups");
  const [editGame, setEditGame] = useState<any>(null);
  return (
    <>
      <PageTitle
        title={
          {
            games: "Game settings",
            display: "Display settings",
            sound: "Sound settings",
            backup: "Backup & restore",
            system: "System settings",
          }[section ?? "system"] ?? "Settings"
        }
        description="Set the stage for smooth, reliable events."
      />
      {section === "games" ? (
        <div className="team-grid">
          {games?.map((g: any) => (
            <div className="panel" key={g.id}>
              <h2>{g.title}</h2>
              <p>
                {g.settings.timer}s timer · {g.settings.rounds} rounds ·{" "}
                {g.settings.points} points
              </p>
              <Button variant="outline" onClick={() => setEditGame(g)}>
                <Pencil size={15} /> Edit defaults
              </Button>
            </div>
          ))}
        </div>
      ) : section === "backup" ? (
        <>
          <div className="info-strip">
            <HardDrive size={26} />
            <div>
              <h3>Your records and media, together.</h3>
              <p>
                Backups include a PostgreSQL dump, all local media and
                configuration. A recovery backup is created before every
                restore.
              </p>
            </div>
            <Button
              onClick={() => act(() => send("/backups", {}), "Backup created")}
            >
              <Plus size={16} /> Create backup
            </Button>
          </div>
          <div className="panel">
            {backups?.length ? (
              backups.map((b: any) => (
                <div className="list-row" key={b.name}>
                  <div>
                    <strong>{date(b.createdAt)}</strong>
                    <small>
                      {b.name} · {b.mediaCount} media files
                    </small>
                  </div>
                  <div className="actions">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        act(
                          () => send(`/backups/${b.name}/validate`, {}),
                          "Backup is valid",
                        )
                      }
                    >
                      Validate
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => {
                        const confirmation = prompt(
                          "This replaces current GameHub records with this backup. Type RESTORE GAMEHUB to confirm.",
                        );
                        if (confirmation === "RESTORE GAMEHUB")
                          act(
                            () =>
                              send(`/backups/${b.name}/restore`, {
                                confirmation,
                              }),
                            "Backup restored",
                          );
                      }}
                    >
                      Restore
                    </Button>
                  </div>
                </div>
              ))
            ) : (
              <Empty title="No backups yet" />
            )}
          </div>
        </>
      ) : (
        <SettingsForm
          key={`${section}-${!!settings}`}
          section={section ?? "system"}
          values={settings?.[section ?? "system"] ?? {}}
        />
      )}
      {editGame && (
        <GameDefaults game={editGame} onClose={() => setEditGame(null)} />
      )}
    </>
  );
}

function GameDefaults({ game, onClose }: { game: any; onClose: () => void }) {
  const [v, setV] = useState(game.settings);
  return (
    <Modal title={`${game.title} · Defaults`} onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (await act(() => send(`/games/${game.id}`, v, "PUT"))) onClose();
        }}
      >
        {[
          "timer",
          "rounds",
          "points",
          "penalty",
          "multiplier",
          "maxStrikes",
          "clipDuration",
          "volume",
          "columns",
        ]
          .filter((k) => k !== "maxStrikes" || game.id === "family-feud")
          .map((k) => (
            <Field label={k} key={k}>
              <input
                type="number"
                step={k === "volume" ? ".1" : "1"}
                value={v[k]}
                onChange={(e) => setV({ ...v, [k]: Number(e.target.value) })}
              />
            </Field>
          ))}
        <div className="modal-footer">
          <Button>Save defaults</Button>
        </div>
      </form>
    </Modal>
  );
}

function SettingsForm({ section, values }: { section: string; values: any }) {
  const defaults: Record<string, any> = {
    system: {
      applicationName: "GameHub",
      language: "English / Filipino",
      timerShortcut: "Space",
      revealShortcut: "r",
      correctShortcut: "c",
      nextShortcut: "n",
      pauseShortcut: "Escape",
    },
    display: { theme: "classic", reducedMotion: false, showTeamMembers: true },
    sound: { volume: 0.8, soundEffects: true },
  };
  const [v, setV] = useState({ ...defaults[section], ...values });
  return (
    <form
      className="panel settings-form"
      onSubmit={async (e) => {
        e.preventDefault();
        await act(() => send(`/settings/${section}`, v, "PUT"));
      }}
    >
      {Object.entries(v).map(([key, value]) =>
        typeof value === "boolean" ? (
          <label className="toggle-row" key={key}>
            <span>{key.replace(/([A-Z])/g, " $1")}</span>
            <input
              type="checkbox"
              checked={value}
              onChange={(e) => setV({ ...v, [key]: e.target.checked })}
            />
          </label>
        ) : (
          <Field key={key} label={key.replace(/([A-Z])/g, " $1")}>
            {key === "theme" ? (
              <select
                value={String(value)}
                onChange={(e) => setV({ ...v, [key]: e.target.value })}
              >
                <option value="classic">Game signature</option>
                <option value="christmas">Christmas</option>
              </select>
            ) : (
              <input
                type={typeof value === "number" ? "number" : "text"}
                step="any"
                value={String(value)}
                onChange={(e) =>
                  setV({
                    ...v,
                    [key]:
                      typeof value === "number"
                        ? +e.target.value
                        : e.target.value,
                  })
                }
              />
            )}
          </Field>
        ),
      )}
      {section === "system" && (
        <div className="note">
          <p>
            Storage path and upload limits are configured in the server’s .env
            file. Restart the server after changing them.
          </p>
          <p>
            Projector setup: press Win + P, choose Extend, open projection, move
            it to the external display and enable fullscreen.
          </p>
        </div>
      )}
      <Button>Save settings</Button>
    </form>
  );
}
