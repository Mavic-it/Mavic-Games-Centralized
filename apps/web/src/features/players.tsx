import { ImageSelect } from "../components/image-select";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Archive,
  Download,
  Pencil,
  Plus,
  RotateCcw,
  Upload,
} from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { playerSchema } from "../../../../packages/shared/src";
import {
  Badge,
  Empty,
  ErrorBox,
  Field,
  Loading,
  Modal,
  PageTitle,
  SearchBox,
} from "../components/common";
import { Button } from "../components/ui/button";
import { act, csv, date, download, send, useData } from "../lib";
export function Players() {
  const [search, setSearch] = useState("");
  const [archived, setArchived] = useState(false);
  const [department, setDepartment] = useState("");
  const { data, error, isLoading } = useData(
    `/players?limit=1000&archived=${archived}&search=${encodeURIComponent(search)}${department ? "&departmentId=" + department : ""}`,
  );
  const { data: departments } = useData("/departments");
  const [edit, setEdit] = useState<any>(undefined);
  const [history, setHistory] = useState<any>(null);
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <>
      <PageTitle
        eyebrow="YOUR PEOPLE"
        title="Player masterlist"
        description="Register once. Bring the same familiar faces to every event."
      >
        <label className="button outline">
          <Upload size={16} /> Import CSV / Excel
          <input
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
                        r.displayName ??
                          `${r.firstName ?? ""} ${r.lastName ?? ""}`,
                      ),
                      notes: String(r.notes ?? ""),
                    })),
                  );
                }, "Players imported");
              e.target.value = "";
            }}
          />
        </label>
        <Button
          variant="outline"
          onClick={() =>
            download("players.csv", csv(data?.items ?? []), "text/csv")
          }
        >
          <Download size={16} /> Export
        </Button>
        <Button onClick={() => setEdit(null)}>
          <Plus size={16} /> Add player
        </Button>
      </PageTitle>
      <div className="toolbar">
        <SearchBox
          value={search}
          onChange={setSearch}
          placeholder="Search players…"
        />
        <select
          aria-label="Department"
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
        >
          <option value="">All departments</option>
          {departments?.map((d: any) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <label className="inline-check">
          <input
            type="checkbox"
            checked={archived}
            onChange={(e) => setArchived(e.target.checked)}
          />{" "}
          Archived players
        </label>
        <span className="push muted">
          {data?.total ?? 0} players · {selected.length} selected
        </span>
      </div>
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : (
        <div className="panel table-wrap">
          <table>
            <thead>
              <tr>
                <th>
                  <input
                    aria-label="Select all players"
                    type="checkbox"
                    checked={
                      !!data?.items.length &&
                      selected.length === data.items.length
                    }
                    onChange={(e) =>
                      setSelected(
                        e.target.checked
                          ? data.items.map((p: any) => p.id)
                          : [],
                      )
                    }
                  />
                </th>
                <th>Player</th>
                <th>Department</th>
                <th>Notes</th>
                <th>Registered</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data?.items.map((p: any) => (
                <tr key={p.id}>
                  <td>
                    <input
                      aria-label={`Select ${p.displayName}`}
                      type="checkbox"
                      checked={selected.includes(p.id)}
                      onChange={(e) =>
                        setSelected(
                          e.target.checked
                            ? [...selected, p.id]
                            : selected.filter((id) => id !== p.id),
                        )
                      }
                    />
                  </td>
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
                        <small>
                          {p.firstName} {p.lastName}
                        </small>
                      </span>
                    </div>
                  </td>
                  <td>{p.department?.name ?? "—"}</td>
                  <td className="truncate">{p.notes || "—"}</td>
                  <td>{date(p.createdAt)}</td>
                  <td>
                    <div className="actions">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setHistory(p)}
                      >
                        History
                      </Button>
                      <Button
                        aria-label={`Edit ${p.displayName}`}
                        variant="ghost"
                        size="icon"
                        onClick={() => setEdit(p)}
                      >
                        <Pencil size={16} />
                      </Button>
                      <Button
                        aria-label={
                          archived ? "Restore player" : "Archive player"
                        }
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          act(() =>
                            send(
                              `/players/${p.id}`,
                              { archived: !p.archived },
                              "PUT",
                            ),
                          )
                        }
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
          {!data?.items.length && <Empty title="No matching players" />}
        </div>
      )}
      {edit !== undefined && (
        <PlayerEditor
          player={edit}
          departments={departments ?? []}
          onClose={() => setEdit(undefined)}
        />
      )}
      {history && (
        <PlayerHistory player={history} onClose={() => setHistory(null)} />
      )}
    </>
  );
}

function PlayerEditor({
  player,
  departments,
  onClose,
}: {
  player: any;
  departments: any[];
  onClose: () => void;
}) {
  const {
    register,
    watch,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(playerSchema),
    defaultValues: {
      firstName: player?.firstName ?? "",
      lastName: player?.lastName ?? "",
      displayName: player?.displayName ?? "",
      departmentId: player?.departmentId ?? null,
      notes: player?.notes ?? "",
      pictureId: player?.pictureId ?? null,
      archived: player?.archived ?? false,
    },
  });
  return (
    <Modal
      title={player ? "Edit player" : "Welcome a new player"}
      onClose={onClose}
    >
      <form
        onSubmit={handleSubmit(async (values) => {
          if (
            await act(() =>
              send(
                player ? `/players/${player.id}` : "/players",
                values,
                player ? "PUT" : "POST",
              ),
            )
          )
            onClose();
        })}
      >
        <div className="form-grid">
          <Field label="First name">
            <input autoFocus {...register("firstName")} />
          </Field>
          <Field label="Last name">
            <input {...register("lastName")} />
          </Field>
        </div>
        <Field label="Display name">
          <input {...register("displayName")} />
        </Field>
        <Field label="Department">
          <select
            {...register("departmentId", { setValueAs: (v) => v || null })}
          >
            <option value="">No department</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </Field>
        <ImageSelect
          value={watch("pictureId")}
          onChange={(id) => setValue("pictureId", id)}
        />
        <Field label="Notes">
          <textarea {...register("notes")} />
        </Field>
        {Object.values(errors).map((e, i) => (
          <p className="error-text" key={i}>
            {String(e?.message)}
          </p>
        ))}
        <div className="modal-footer">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={isSubmitting}>Save player</Button>
        </div>
      </form>
    </Modal>
  );
}

function PlayerHistory({
  player,
  onClose,
}: {
  player: any;
  onClose: () => void;
}) {
  const { data } = useData(`/players/${player.id}/history`);
  return (
    <Modal title={`${player.displayName} · Participation`} onClose={onClose}>
      {data?.length ? (
        data.map((r: any) => (
          <Link
            className="list-row"
            key={r.sessionId}
            to={`/play/${r.sessionId}`}
          >
            <span>
              {r.session.game.title}
              <small>{date(r.session.createdAt)}</small>
            </span>
            <Badge>{r.excluded ? "Declined" : r.session.status}</Badge>
          </Link>
        ))
      ) : (
        <Empty
          title="No games yet"
          text="Participation will appear after this player joins a session."
        />
      )}
    </Modal>
  );
}
