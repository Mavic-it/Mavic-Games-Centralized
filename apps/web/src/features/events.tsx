import { Pencil, Play, Plus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Badge,
  Empty,
  ErrorBox,
  Loading,
  PageTitle,
} from "../components/common";
import { Button } from "../components/ui/button";
import { date, useData } from "../lib";
import { EventEditor } from "./event-editor";
export function Events() {
  const { data: events, error, isLoading } = useData("/events");
  const { data: players } = useData("/players?limit=1000");
  const [edit, setEdit] = useState<any>(undefined);
  return (
    <>
      <PageTitle
        title="Events"
        description="Group games and participants for an event. Quick games can start from Games."
      >
        <Button onClick={() => setEdit(null)} disabled={!players}>
          <Plus size={16} /> Create event
        </Button>
      </PageTitle>
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : (
        <div className="events-grid">
          {events?.map((e: any) => (
            <article className="panel event-card" key={e.id}>
              <div className="section-heading">
                <Badge tone="mint">{e.status}</Badge>
                <Button variant="ghost" size="sm" onClick={() => setEdit(e)}>
                  <Pencil size={14} /> Edit event
                </Button>
              </div>
              <h2>{e.name}</h2>
              <p>{e.description}</p>
              <p>
                {date(e.date)} · {e.venue || "Venue to be confirmed"}
              </p>
              <div className="game-details">
                <span>
                  {e.players.filter((p: any) => !p.excluded).length} included
                </span>
                <span>
                  {e.players.filter((p: any) => p.excluded).length} excluded
                </span>
                <span>{e.lineup.length} games</span>
              </div>
              <div className="event-lineup">
                {e.lineup.map((l: any, i: number) => (
                  <div key={l.id}>
                    <span className="lineup-number">{i + 1}</span>
                    <strong>{l.game.title}</strong>
                    <Button asChild size="sm" variant="outline">
                      <Link to={`/games/${l.gameId}/setup?event=${e.id}`}>
                        <Play size={13} /> Play
                      </Link>
                    </Button>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}
      {!isLoading && !error && !events?.length && (
        <Empty
          title="No events yet"
          text="Create an event to organize several games, or start a quick game from Games."
        />
      )}
      {edit !== undefined && (
        <EventEditor
          event={edit}
          players={players?.items ?? []}
          onClose={() => setEdit(undefined)}
        />
      )}
    </>
  );
}
