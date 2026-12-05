import { FolderOpen, Plus } from "lucide-react";
import { useState } from "react";
import { Empty, ErrorBox } from "../components/common";
import { Button } from "../components/ui/button";
import { act, send, useData } from "../lib";
export function Categories() {
  const { data, error } = useData("/categories");
  const [name, setName] = useState("");
  return (
    <>
      <form
        className="toolbar"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await act(() => send("/categories", { name }))) setName("");
        }}
      >
        <input
          aria-label="Category name"
          placeholder="New category name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <Button>
          <Plus size={16} /> Add category
        </Button>
      </form>
      {error ? (
        <ErrorBox error={error} />
      ) : (
        <div className="category-grid">
          {data?.map((c: any) => (
            <div key={c.id} className="panel">
              <FolderOpen size={22} />
              <strong>{c.name}</strong>
            </div>
          ))}
        </div>
      )}
      {!error && !data?.length && (
        <Empty
          title="No categories yet"
          text="Add a category to organize questions."
        />
      )}
    </>
  );
}
