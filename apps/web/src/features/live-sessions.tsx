import { Link } from "react-router-dom";
import { Badge, Empty, ErrorBox, PageTitle } from "../components/common";
import { useData } from "../lib";
export function LiveSessions() {
  const { data, error } = useData("/sessions");
  return (
    <>
      <PageTitle
        title="Live controller"
        description="Pick up where you left off. Sessions recover safely after refresh or restart."
      />
      {error ? (
        <ErrorBox error={error} />
      ) : (
        <div className="panel">
          {data
            ?.filter((s: any) => s.status !== "completed")
            .map((s: any) => (
              <Link key={s.id} className="list-row" to={`/play/${s.id}`}>
                <span>
                  <strong>{s.game.title}</strong>
                  <small>
                    {new Date(s.createdAt).toLocaleString()} ·{" "}
                    {s.event?.name ?? "Quick play"}
                  </small>
                </span>
                <Badge tone="purple">{s.status}</Badge>
              </Link>
            ))}
          {!data?.some((s: any) => s.status !== "completed") && (
            <Empty
              title="The stage is yours"
              text="Launch a game from the library to open its live controller."
            />
          )}
        </div>
      )}
    </>
  );
}
