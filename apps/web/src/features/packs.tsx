import { FolderOpen, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { CheckList } from "../components/check-list";
import { Badge, ErrorBox, Field, Modal, PageTitle } from "../components/common";
import { Button } from "../components/ui/button";
import { act, send, useData } from "../lib";
export function Packs() {
  const { data: packs, error } = useData("/question-packs");
  const { data: questions } = useData("/questions");
  const [edit, setEdit] = useState<any>(undefined);
  return (
    <>
      <PageTitle
        title="Question packs"
        description="Curate your next round. Questions can belong to more than one pack."
      >
        <Button onClick={() => setEdit(null)}>
          <Plus size={16} /> Create pack
        </Button>
      </PageTitle>
      {error ? (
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
      {edit !== undefined && (
        <PackEditor
          pack={edit}
          questions={questions ?? []}
          onClose={() => setEdit(undefined)}
        />
      )}
    </>
  );
}

function PackEditor({
  pack,
  questions,
  onClose,
}: {
  pack: any;
  questions: any[];
  onClose: () => void;
}) {
  const [name, setName] = useState(pack?.name ?? "");
  const [description, setDescription] = useState(pack?.description ?? "");
  const [ids, setIds] = useState<string[]>(
    pack?.items.map((i: any) => i.questionId) ?? [],
  );
  return (
    <Modal title="Build a question pack" onClose={onClose} wide>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await act(() =>
              send(
                pack ? `/question-packs/${pack.id}` : "/question-packs",
                { name, description, questionIds: ids },
                pack ? "PUT" : "POST",
              ),
            )
          )
            onClose();
        }}
      >
        <Field label="Pack name">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field label="Description">
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
        <CheckList
          items={questions}
          value={ids}
          onChange={setIds}
          labelKey="text"
        />
        <h3>Question order</h3>
        {ids.map((id, i) => (
          <div className="list-row" key={id}>
            <span>
              {i + 1}. {questions.find((q) => q.id === id)?.text}
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={i === 0}
              onClick={() => {
                const next = [...ids];
                [next[i - 1], next[i]] = [next[i], next[i - 1]];
                setIds(next);
              }}
            >
              Move up
            </Button>
          </div>
        ))}
        <div className="modal-footer">
          <Button>Save pack</Button>
        </div>
      </form>
    </Modal>
  );
}
