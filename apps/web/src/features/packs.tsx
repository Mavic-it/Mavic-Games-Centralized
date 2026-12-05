import { FolderOpen, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import {
  Badge,
  Empty,
  ErrorBox,
  Loading,
  PageTitle,
} from "../components/common";
import { Button } from "../components/ui/button";
import { useData } from "../lib";
import { PackEditor } from "./pack-editor";
export function Packs() {
  const { data: packs, error, isLoading } = useData("/question-packs");
  const [edit, setEdit] = useState<any>(undefined);
  return (
    <>
      <PageTitle level={2} title="Question Packs">
        <Button onClick={() => setEdit(null)}>
          <Plus size={16} /> Create pack
        </Button>
      </PageTitle>
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : (
        <div className="team-grid">
          {packs?.map((p: any) => (
            <div className="panel" key={p.id}>
              <div className="section-heading">
                <FolderOpen className="purple-text" size={26} />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Edit pack"
                  onClick={() => setEdit(p)}
                >
                  <Pencil size={17} />
                </Button>
              </div>
              <h2>{p.name}</h2>
              <p>{p.description}</p>
              <Badge>{p.items.length} questions</Badge>
            </div>
          ))}
        </div>
      )}
      {!isLoading && !error && !packs?.length && (
        <Empty
          title="No question packs yet"
          text="Create a pack from your existing questions."
        />
      )}
      {edit !== undefined && (
        <PackEditor pack={edit} onClose={() => setEdit(undefined)} />
      )}
    </>
  );
}
