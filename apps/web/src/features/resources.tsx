import { useSearchParams } from "react-router-dom";
import { PageTitle } from "../components/common";
import { SectionTabs } from "../components/section-tabs";
import { Questions } from "./questions";
import { Packs } from "./packs";
import { Media } from "./media";

export function Resources() {
  const [params] = useSearchParams();
  return (
    <>
      <PageTitle title="Game Resources" />
      <SectionTabs
        label="Resource sections"
        defaultTab="questions"
        items={[
          { id: "questions", label: "Questions" },
          { id: "packs", label: "Question Packs" },
          { id: "media", label: "Media" },
        ]}
      />
      {params.get("tab") === "packs" ? (
        <Packs />
      ) : params.get("tab") === "media" ? (
        <Media />
      ) : (
        <Questions />
      )}
    </>
  );
}
