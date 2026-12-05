import { ImageSelect } from "../components/image-select";
import { Pencil, Plus, Shuffle, Trash2, Users } from "lucide-react";
import { useId, useState } from "react";
import { CheckList } from "../components/check-list";
import {
  Empty,
  ErrorBox,
  Field,
  Loading,
  Modal,
  ModalActions,
  PageTitle,
  SearchBox,
} from "../components/common";
import { ConfirmationDialog } from "../components/confirmation-dialog";
import { Pagination } from "../components/pagination";
import { Button } from "../components/ui/button";
import { act, api, send, useData } from "../lib";
export function Teams({ initialIds = [] }: { initialIds?: string[] }) {
  const { data: teams, error, isLoading } = useData("/teams");
  const { data: players, error: playersError } = useData("/players?limit=1000");
  const [edit, setEdit] = useState<any>(undefined),
    [pending, setPending] = useState<any>(null);
  const [count, setCount] = useState(2),
    [ids, setIds] = useState<string[]>(initialIds);
  const [busy, setBusy] = useState(false),
    [search, setSearch] = useState(""),
    [page, setPage] = useState(1);
  const filtered =
    teams?.filter((t: any) =>
      `${t.name} ${t.members.map((m: any) => m.player.displayName).join(" ")}`
        .toLowerCase()
        .includes(search.toLowerCase()),
    ) ?? [];
  const currentPage = Math.min(
    page,
    Math.max(1, Math.ceil(filtered.length / 5)),
  );
  return (
    <div className="team-workspace">
      <PageTitle
        level={2}
        title="Saved teams"
        description="Reuse a team or create one from selected players."
      >
        <Button onClick={() => setEdit(null)} disabled={!players}>
          <Plus size={16} />
          Create team
        </Button>
      </PageTitle>
      <details className="team-generator" open={initialIds.length > 0}>
        <summary>
          <Shuffle size={16} />
          Random team assignment<span>{ids.length} selected</span>
        </summary>
        <div className="team-generator-content">
          <div className="section-heading">
            <p>Select the players to divide into teams.</p>
            <div className="actions">
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  setIds(players?.items.map((p: any) => p.id) ?? [])
                }
              >
                Select all
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setIds([])}>
                Clear
              </Button>
            </div>
          </div>
          {playersError ? (
            <ErrorBox error={playersError} />
          ) : (
            <CheckList
              items={players?.items ?? []}
              value={ids}
              onChange={setIds}
              searchable
            />
          )}
          <div className="team-generate-actions">
            <Field label="Number of teams">
              <input
                aria-label="Number of random teams"
                type="number"
                min="2"
                max="20"
                value={count}
                onChange={(e) => setCount(+e.target.value)}
              />
            </Field>
            <Button
              disabled={
                busy ||
                ids.length < count ||
                !Number.isInteger(count) ||
                count < 2 ||
                count > 20
              }
              onClick={async () => {
                setBusy(true);
                if (
                  await act(
                    () => send("/teams/random", { playerIds: ids, count }),
                    "Teams created",
                  )
                ) {
                  setSearch("");
                  setPage(1);
                }
                setBusy(false);
              }}
            >
              <Shuffle size={16} />
              Generate random teams
            </Button>
          </div>
        </div>
      </details>
      <div className="toolbar">
        <SearchBox
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search teams or members"
        />
        <span className="push muted">{filtered.length} teams</span>
      </div>
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : !filtered.length ? (
        <Empty
          title={search ? "No matching teams" : "No saved teams"}
          text={
            search
              ? "Try another team or player name."
              : "Create a team or use random assignment above."
          }
        />
      ) : (
        <div className="team-list">
          {filtered
            .slice((currentPage - 1) * 5, currentPage * 5)
            .map((t: any) => (
              <article className="team-row" key={t.id}>
                <header>
                  <div className="team-row-title">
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
                    <div>
                      <h2>{t.name}</h2>
                      <p>
                        <Users size={14} />
                        {t.members.length} members
                      </p>
                    </div>
                  </div>
                  <div className="actions">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Edit ${t.name}`}
                      onClick={() => setEdit(t)}
                    >
                      <Pencil size={17} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${t.name}`}
                      onClick={() => setPending(t)}
                    >
                      <Trash2 size={17} />
                    </Button>
                  </div>
                </header>
                <details className="team-roster">
                  <summary>View members</summary>
                  <div>
                    {t.members.map((m: any) => (
                      <span
                        key={m.playerId}
                        className={m.player.archived ? "muted" : ""}
                      >
                        {m.player.displayName}
                        {m.player.archived && <small>Archived</small>}
                      </span>
                    ))}
                  </div>
                </details>
              </article>
            ))}
        </div>
      )}
      {!isLoading && !error && (
        <Pagination
          page={currentPage}
          pageSize={5}
          total={filtered.length}
          onPage={setPage}
          label="Teams"
        />
      )}
      {edit !== undefined && (
        <TeamEditor
          team={edit}
          players={players?.items ?? []}
          initialIds={ids}
          onClose={() => setEdit(undefined)}
        />
      )}
      {pending && (
        <ConfirmationDialog
          title="Delete team?"
          description={`Delete ${pending.name} from saved teams? Past sessions and scores will be kept.`}
          confirmLabel="Delete team"
          destructive
          onClose={() => setPending(null)}
          onConfirm={() =>
            act(
              () => api(`/teams/${pending.id}`, { method: "DELETE" }),
              "Team deleted",
            )
          }
        />
      )}
    </div>
  );
}
function TeamEditor({
  team,
  players,
  onClose,
  initialIds,
}: {
  team: any;
  players: any[];
  onClose: () => void;
  initialIds: string[];
}) {
  const formId = useId();
  const [name, setName] = useState(team?.name ?? ""),
    [color, setColor] = useState(team?.color ?? "#a78bfa");
  const [logoId, setLogoId] = useState(team?.logoId ?? null),
    [busy, setBusy] = useState(false);
  const [ids, setIds] = useState<string[]>(
    team?.members.map((m: any) => m.playerId) ?? initialIds,
  );
  const choices = [
    ...players,
    ...(team?.members
      .filter((m: any) => !players.some((p) => p.id === m.playerId))
      .map((m: any) => m.player) ?? []),
  ];
  return (
    <Modal
      title={team ? "Edit team" : "Create team"}
      onClose={onClose}
      className="team-editor-modal"
      footer={
        <ModalActions
          onCancel={onClose}
          form={formId}
          submitLabel="Save team"
          busy={busy}
        />
      }
    >
      <form
        id={formId}
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          if (
            await act(
              () =>
                send(
                  team ? `/teams/${team.id}` : "/teams",
                  { name, color, logoId, playerIds: ids },
                  team ? "PUT" : "POST",
                ),
              "Team saved",
            )
          )
            onClose();
          setBusy(false);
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
        <div className="section-heading">
          <h3>
            Team members <span className="muted">({ids.length})</span>
          </h3>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setIds([])}
          >
            Clear selection
          </Button>
        </div>
        <CheckList items={choices} value={ids} onChange={setIds} searchable />
        <details className="setup-details">
          <summary>Team logo (optional)</summary>
          <ImageSelect label="Team logo" value={logoId} onChange={setLogoId} />
        </details>
      </form>
    </Modal>
  );
}
