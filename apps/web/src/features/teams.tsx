import { ImageSelect } from "../components/image-select";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { CheckList } from "../components/check-list";
import { ErrorBox, Field, Modal, PageTitle } from "../components/common";
import { Button } from "../components/ui/button";
import { act, api, send, useData } from "../lib";
export function Teams() {
  const { data: teams, error } = useData("/teams");
  const { data: players } = useData("/players?limit=1000");
  const [edit, setEdit] = useState<any>(undefined);
  return (
    <>
      <PageTitle
        eyebrow="BETTER TOGETHER"
        title="Team management"
        description="Build reusable teams. Every game keeps its own historical snapshot."
      >
        <Button onClick={() => setEdit(null)}>
          <Plus size={16} /> Create team
        </Button>
      </PageTitle>
      {error ? (
        <ErrorBox error={error} />
      ) : (
        <div className="team-grid">
          {teams?.map((t: any) => (
            <div
              className="panel team-card"
              key={t.id}
              style={{ borderTopColor: t.color }}
            >
              <div className="section-heading">
                {t.logoId ? (
                  <img
                    className="team-emblem"
                    src={`/api/media/${t.logoId}/file`}
                    alt=""
                  />
                ) : (
                  <span className="team-emblem" style={{ color: t.color }}>
                    {t.name.charAt(0)}
                  </span>
                )}
                <div className="actions">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Edit team"
                    onClick={() => setEdit(t)}
                  >
                    <Pencil size={17} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Delete team"
                    onClick={() => {
                      if (
                        confirm(
                          "Delete this team template? Historical sessions are preserved.",
                        )
                      )
                        act(() => api(`/teams/${t.id}`, { method: "DELETE" }));
                    }}
                  >
                    <Trash2 size={17} />
                  </Button>
                </div>
              </div>
              <h2>{t.name}</h2>
              <p>{t.members.length} team members</p>
              <div className="member-list">
                {t.members.map((m: any) => (
                  <span key={m.playerId}>{m.player.displayName}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
      {edit !== undefined && (
        <TeamEditor
          team={edit}
          players={players?.items ?? []}
          onClose={() => setEdit(undefined)}
        />
      )}
    </>
  );
}

function TeamEditor({
  team,
  players,
  onClose,
}: {
  team: any;
  players: any[];
  onClose: () => void;
}) {
  const [name, setName] = useState(team?.name ?? "");
  const [color, setColor] = useState(team?.color ?? "#a78bfa");
  const [logoId, setLogoId] = useState(team?.logoId ?? null);
  const [ids, setIds] = useState<string[]>(
    team?.members.map((m: any) => m.playerId) ?? [],
  );
  return (
    <Modal title={team ? "Edit team" : "Create team"} onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await act(() =>
              send(
                team ? `/teams/${team.id}` : "/teams",
                { name, color, logoId, playerIds: ids },
                team ? "PUT" : "POST",
              ),
            )
          )
            onClose();
        }}
      >
        <div className="form-grid">
          <Field label="Team name">
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field label="Team color">
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
            />
          </Field>
        </div>
        <ImageSelect
          label="Team logo (optional)"
          value={logoId}
          onChange={setLogoId}
        />
        <Field label="Team members">
          <CheckList items={players} value={ids} onChange={setIds} />
        </Field>
        <div className="modal-footer">
          <Button>Save team</Button>
        </div>
      </form>
    </Modal>
  );
}
