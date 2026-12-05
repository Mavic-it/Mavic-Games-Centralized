import {
  Archive,
  Download,
  Pencil,
  Plus,
  RotateCcw,
  Shuffle,
  Upload,
  UsersRound,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Badge,
  Empty,
  ErrorBox,
  Loading,
  Modal,
  PageTitle,
  SearchBox,
} from "../components/common";
import { ConfirmationDialog } from "../components/confirmation-dialog";
import { Pagination } from "../components/pagination";
import { Button } from "../components/ui/button";
import { act, api, csv, date, download, send, useData } from "../lib";
import { Teams } from "./teams";
import { Picker } from "./picker";
import { PlayerEditor } from "./player-editor";
import { PlayerHistory } from "./player-history";

export function Players() {
  const { data: departments } = useData("/departments");
  const { data: branches } = useData("/branches");
  const [edit, setEdit] = useState<any>(undefined),
    [history, setHistory] = useState<any>(null),
    [pending, setPending] = useState<any>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [params, setParams] = useSearchParams();
  const importFile = useRef<HTMLInputElement>(null);
  const tool = params.get("tool");
  return (
    <>
      <PageTitle title="Players">
        <Button variant="outline" onClick={() => importFile.current?.click()}>
          <Upload size={16} />
          Import CSV / Excel
        </Button>
        <Button onClick={() => setEdit(null)}>
          <Plus size={16} />
          Add player
        </Button>
      </PageTitle>
      <input
        ref={importFile}
        type="file"
        accept=".csv,.xlsx,.xls"
        hidden
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (file)
            await act(async () => {
              const XLSX = await import("xlsx");
              const book = XLSX.read(await file.arrayBuffer());
              const rows = XLSX.utils.sheet_to_json<any>(
                book.Sheets[book.SheetNames[0]],
              );
              await send(
                "/players/import",
                rows.map((r) => ({
                  firstName: String(r.firstName ?? ""),
                  lastName: String(r.lastName ?? ""),
                  displayName: String(
                    r.displayName ?? `${r.firstName ?? ""} ${r.lastName ?? ""}`,
                  ),
                  notes: String(r.notes ?? ""),
                  department: String(r.department ?? ""),
                  branch: String(r.branch ?? ""),
                })),
              );
            }, "Players imported");
          if (importFile.current) importFile.current.value = "";
        }}
      />
      <div className="toolbar player-tools">
        <Button variant="outline" onClick={() => setParams({ tool: "teams" })}>
          <UsersRound size={16} />
          Teams
        </Button>
        <Button variant="outline" onClick={() => setParams({ tool: "picker" })}>
          <Shuffle size={16} />
          Pick players
        </Button>
        <Button variant="ghost" onClick={() => setParams({ tool: "archived" })}>
          <Archive size={16} />
          Archived players
        </Button>
        {!!selected.length && (
          <>
            <Badge tone="purple">{selected.length} selected</Badge>
            <Button variant="ghost" onClick={() => setSelected([])}>
              Clear selection
            </Button>
          </>
        )}
      </div>
      <PlayerRoster
        departments={departments ?? []}
        branches={branches ?? []}
        selected={selected}
        onSelect={setSelected}
        onEdit={setEdit}
        onHistory={setHistory}
        onArchive={setPending}
      />
      {tool === "teams" && (
        <Modal
          title="Teams"
          wide
          className="teams-modal"
          onClose={() => setParams({})}
        >
          <Teams initialIds={selected} />
        </Modal>
      )}
      {tool === "picker" && (
        <Modal
          title="Pick players"
          wide
          className="picker-modal"
          onClose={() => setParams({})}
        >
          <Picker initialIds={selected} />
        </Modal>
      )}
      {tool === "archived" && (
        <Modal
          title="Archived players"
          wide
          className="archived-players-modal"
          onClose={() => setParams({})}
        >
          <p className="muted archive-intro">
            Restore a player to include them in future games. Their past games
            and scores are kept.
          </p>
          <PlayerRoster
            archived
            departments={departments ?? []}
            branches={branches ?? []}
            selected={[]}
            onSelect={() => {}}
            onEdit={setEdit}
            onHistory={setHistory}
            onArchive={setPending}
          />
        </Modal>
      )}
      {edit !== undefined && (
        <PlayerEditor
          player={edit}
          departments={departments ?? []}
          branches={branches ?? []}
          onClose={() => setEdit(undefined)}
        />
      )}
      {history && (
        <PlayerHistory player={history} onClose={() => setHistory(null)} />
      )}
      {pending && (
        <ConfirmationDialog
          title={pending.archived ? "Restore player?" : "Archive player?"}
          description={
            pending.archived
              ? `${pending.displayName} will return to the active player list.`
              : `Archive ${pending.displayName}? They will be excluded from new games. Their past games, scores and team records will be kept.`
          }
          confirmLabel={pending.archived ? "Restore player" : "Archive player"}
          onClose={() => setPending(null)}
          onConfirm={async () => {
            const saved = await act(
              () =>
                send(
                  `/players/${pending.id}`,
                  { archived: !pending.archived },
                  "PUT",
                ),
              pending.archived ? "Player restored" : "Player archived",
            );
            if (saved && !pending.archived)
              setSelected((ids) => ids.filter((id) => id !== pending.id));
            return saved;
          }}
        />
      )}
    </>
  );
}

function PlayerRoster({
  archived = false,
  departments,
  branches,
  selected,
  onSelect,
  onEdit,
  onHistory,
  onArchive,
}: {
  archived?: boolean;
  departments: any[];
  branches: any[];
  selected: string[];
  onSelect: (ids: string[]) => void;
  onEdit: (p: any) => void;
  onHistory: (p: any) => void;
  onArchive: (p: any) => void;
}) {
  const [search, setSearch] = useState(""),
    [department, setDepartment] = useState(""),
    [branch, setBranch] = useState("");
  const [page, setPage] = useState(1),
    [pageSize, setPageSize] = useState(10),
    [exporting, setExporting] = useState(false);
  const filters = new URLSearchParams({
    archived: String(archived),
    search,
    ...(department ? { departmentId: department } : {}),
    ...(branch ? { branchId: branch } : {}),
  });
  const { data, error, isLoading } = useData(
    `/players?${filters}&page=${page}&limit=${pageSize}`,
  );
  useEffect(() => {
    if (data) {
      const last = Math.max(1, Math.ceil(data.total / pageSize));
      if (page > last) setPage(last);
    }
  }, [data, pageSize, page]);
  const exportPlayers = async () => {
    setExporting(true);
    await act(async () => {
      const rows: any[] = [];
      let exportPage = 1,
        total = 0;
      do {
        const batch = await api(
          `/players?${filters}&page=${exportPage++}&limit=1000`,
        );
        rows.push(...batch.items);
        total = batch.total;
        if (!batch.items.length) break;
      } while (rows.length < total);
      download(
        "players.csv",
        csv(
          rows.map((p) => ({
            firstName: p.firstName,
            lastName: p.lastName,
            displayName: p.displayName,
            department: p.department?.name ?? "",
            branch: p.branch?.name ?? "",
            notes: p.notes,
            archived: p.archived,
            registered: p.createdAt,
          })),
        ),
        "text/csv",
      );
    }, "Players exported");
    setExporting(false);
  };
  return (
    <div className="player-roster">
      <div className="toolbar player-filters">
        <SearchBox
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder={archived ? "Search archived players" : "Search players…"}
        />
        <select
          aria-label="Department"
          value={department}
          onChange={(e) => {
            setDepartment(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Branch"
          value={branch}
          onChange={(e) => {
            setBranch(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All branches</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        <Button
          variant="ghost"
          disabled={exporting || !data?.total}
          onClick={exportPlayers}
        >
          <Download size={16} />
          {exporting ? "Exporting…" : "Export"}
        </Button>
        <span className="push muted">
          {data?.total ?? 0} {archived ? "archived " : ""}players
        </span>
      </div>
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : (
        <div className="panel player-table-panel">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {!archived && (
                    <th>
                      <input
                        type="checkbox"
                        aria-label="Select all players"
                        title="Select players on this page"
                        checked={
                          !!data?.items.length &&
                          data.items.every((p: any) => selected.includes(p.id))
                        }
                        onChange={(e) =>
                          onSelect(
                            e.target.checked
                              ? ([
                                  ...new Set([
                                    ...selected,
                                    ...data.items.map((p: any) => p.id),
                                  ]),
                                ] as string[])
                              : selected.filter(
                                  (id) =>
                                    !data.items.some((p: any) => p.id === id),
                                ),
                          )
                        }
                      />
                    </th>
                  )}
                  <th>Player</th>
                  <th>Department</th>
                  <th>Branch</th>
                  <th>Notes</th>
                  <th>Registered</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data?.items.map((p: any) => (
                  <tr key={p.id}>
                    {!archived && (
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`Select ${p.displayName}`}
                          checked={selected.includes(p.id)}
                          onChange={(e) =>
                            onSelect(
                              e.target.checked
                                ? [...selected, p.id]
                                : selected.filter((id) => id !== p.id),
                            )
                          }
                        />
                      </td>
                    )}
                    <td>
                      <div className="person">
                        {p.pictureId ? (
                          <img
                            className="avatar"
                            src={`/api/media/${p.pictureId}/file`}
                            alt=""
                          />
                        ) : (
                          <span className="avatar">
                            {p.firstName[0]}
                            {p.lastName[0]}
                          </span>
                        )}
                        <span>
                          <strong>{p.displayName}</strong>
                          {p.displayName !== `${p.firstName} ${p.lastName}` && (
                            <small>
                              {p.firstName} {p.lastName}
                            </small>
                          )}
                        </span>
                      </div>
                    </td>
                    <td>{p.department?.name ?? "—"}</td>
                    <td>{p.branch?.name ?? "—"}</td>
                    <td className="truncate" title={p.notes}>
                      {p.notes || "—"}
                    </td>
                    <td>{date(p.createdAt)}</td>
                    <td>
                      <div className="actions">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => onHistory(p)}
                        >
                          History
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Edit ${p.displayName}`}
                          onClick={() => onEdit(p)}
                        >
                          <Pencil size={16} />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={
                            archived ? "Restore player" : "Archive player"
                          }
                          onClick={() => onArchive(p)}
                        >
                          {archived ? (
                            <RotateCcw size={16} />
                          ) : (
                            <Archive size={16} />
                          )}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!data?.items.length && (
              <Empty
                title={archived ? "No archived players" : "No matching players"}
                text={
                  search || department || branch
                    ? "Try a different search or filter."
                    : archived
                      ? "Players you archive will appear here."
                      : "Add a player to get started."
                }
              />
            )}
          </div>
          <Pagination
            page={page}
            pageSize={pageSize}
            total={data?.total ?? 0}
            onPage={setPage}
            onPageSize={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            label={archived ? "Archived players" : "Players"}
          />
        </div>
      )}
    </div>
  );
}
