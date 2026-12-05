import { useState } from "react";
import { Badge, Empty, Field, Modal, SearchBox } from "../components/common";
import { Pagination, useTablePage } from "../components/pagination";
import { Button } from "../components/ui/button";
import { PlayerSelector } from "../components/player-selector";
import { resourceTitle } from "../../../../packages/shared/src/game-resources";

export function SetupPlayers({
  players,
  ids,
  onChange,
  excluded,
  onExclude,
  lockedExcluded,
  onClose,
}: {
  players: any[];
  ids: string[];
  onChange: (ids: string[]) => void;
  excluded: string[];
  onExclude: (ids: string[]) => void;
  lockedExcluded: string[];
  onClose: () => void;
}) {
  return (
    <Modal
      title="Choose participants"
      onClose={onClose}
      wide
      className="setup-picker-modal"
      footer={
        <div className="setup-dialog-footer">
          <span>
            {ids.filter((id) => !excluded.includes(id)).length} included
          </span>
          <Button onClick={onClose}>Done</Button>
        </div>
      }
    >
      <p className="setup-dialog-hint">
        Check players to include them. Exclude keeps a selected player in this
        game's history while they sit out.
      </p>
      <PlayerSelector
        players={players}
        value={ids}
        onChange={onChange}
        excluded={excluded}
        onExclude={onExclude}
        lockedExcluded={lockedExcluded}
      />
    </Modal>
  );
}
export function SetupQuestions({
  questions,
  ids,
  onChange,
  isReady,
  onClose,
}: {
  questions: any[];
  ids: string[];
  onChange: (ids: string[]) => void;
  isReady: (question: any) => boolean;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const visible = questions.filter((q) =>
    `${resourceTitle(q)} ${q.text}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const paging = useTablePage<any>(visible, search);
  return (
    <Modal
      title="Choose questions"
      onClose={onClose}
      wide
      className="setup-question-modal"
      footer={
        <>
          <Pagination {...paging} label="Setup questions" />
          <div className="setup-dialog-footer">
            <span>{ids.length} / 100 selected</span>
            <Button onClick={onClose}>Done</Button>
          </div>
        </>
      }
    >
      <div className="toolbar">
        <SearchBox
          value={search}
          onChange={setSearch}
          placeholder="Search setup questions"
        />
        <Button
          variant="ghost"
          size="sm"
          onClick={() =>
            onChange(
              questions
                .filter(isReady)
                .slice(0, 100)
                .map((q) => q.id),
            )
          }
        >
          Select ready
        </Button>
        <Button variant="ghost" size="sm" onClick={() => onChange([])}>
          Clear
        </Button>
      </div>
      <div className="question-selection setup-question-list">
        {paging.items.map((q) => (
          <label key={q.id}>
            <input
              type="checkbox"
              aria-label={resourceTitle(q)}
              checked={ids.includes(q.id)}
              disabled={!ids.includes(q.id) && ids.length >= 100}
              onChange={(e) =>
                onChange(
                  e.target.checked
                    ? [...ids, q.id]
                    : ids.filter((id) => id !== q.id),
                )
              }
            />
            <span>{resourceTitle(q)}</span>
            <Badge tone={isReady(q) ? "mint" : "amber"}>
              {isReady(q) ? "Ready" : "Not ready"}
            </Badge>
          </label>
        ))}
        {!visible.length && (
          <Empty
            title="No matching questions"
            text="Try another search or add questions in Game Resources."
          />
        )}
      </div>
    </Modal>
  );
}
export function SetupTeams({
  teams,
  setTeams,
  players,
  eligibleIds,
  templates,
  onClose,
}: {
  teams: any[];
  setTeams: (teams: any[]) => void;
  players: any[];
  eligibleIds: string[];
  templates: any[];
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const selected = players.filter((p) => eligibleIds.includes(p.id));
  const assigned = eligibleIds.filter((id) =>
    teams.some((t) => t.playerIds.includes(id)),
  ).length;
  return (
    <Modal
      title="Assign players to teams"
      onClose={onClose}
      wide
      className="setup-teams-modal"
      footer={
        <div className="setup-dialog-footer">
          <span>
            {assigned} / {eligibleIds.length} assigned
          </span>
          <Button onClick={onClose}>Done</Button>
        </div>
      }
    >
      <p className="setup-dialog-hint">
        Load a saved team into each slot, then adjust the players below. Only
        included players are assigned. If teams share a player, they move to the
        team you load last.
      </p>
      <div className="setup-saved-teams">
        {teams.map((team, index) => (
          <Field
            key={team.id}
            label={`Saved team for Team ${index + 1}`}
            hint={`${team.playerIds.filter((id: string) => eligibleIds.includes(id)).length} ${team.playerIds.filter((id: string) => eligibleIds.includes(id)).length === 1 ? "player" : "players"} assigned to ${team.name}`}
          >
            <select
              defaultValue=""
              onChange={(e) => {
                const chosen = templates.find((t) => t.id === e.target.value);
                if (!chosen) return;
                const members = chosen.members
                  .map((m: any) => m.playerId)
                  .filter((id: string) => eligibleIds.includes(id));
                setTeams(
                  teams.map((t, i) =>
                    i === index
                      ? {
                          ...t,
                          name: chosen.name,
                          color: chosen.color,
                          playerIds: members,
                        }
                      : {
                          ...t,
                          playerIds: t.playerIds.filter(
                            (id: string) => !members.includes(id),
                          ),
                        },
                  ),
                );
              }}
            >
              <option value="">Choose a saved team for Team {index + 1}</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
        ))}
      </div>
      <SearchBox
        value={search}
        onChange={setSearch}
        placeholder="Search team assignments"
      />
      <div className="setup-team-assignments">
        {selected
          .filter((p) =>
            p.displayName.toLowerCase().includes(search.toLowerCase()),
          )
          .map((p) => (
            <Field label={p.displayName} key={p.id}>
              <select
                value={teams.find((t) => t.playerIds.includes(p.id))?.id ?? ""}
                onChange={(e) =>
                  setTeams(
                    teams.map((t) => ({
                      ...t,
                      playerIds: [
                        ...t.playerIds.filter((id: string) => id !== p.id),
                        ...(t.id === e.target.value ? [p.id] : []),
                      ],
                    })),
                  )
                }
              >
                <option value="">Choose team</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </Field>
          ))}
      </div>
    </Modal>
  );
}
