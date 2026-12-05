import { Link, useSearchParams } from "react-router-dom";

export function SectionTabs({
  label,
  items,
  defaultTab,
}: {
  label: string;
  items: { id: string; label: string }[];
  defaultTab: string;
}) {
  const [params] = useSearchParams();
  const tab = items.some((i) => i.id === params.get("tab"))
    ? params.get("tab")
    : defaultTab;
  return (
    <nav className="tabs section-tabs" aria-label={label}>
      {items.map((i) => {
        const next = new URLSearchParams(params);
        next.set("tab", i.id);
        return (
          <Link
            key={i.id}
            to={`?${next}`}
            className={i.id === tab ? "active" : ""}
            aria-current={i.id === tab ? "page" : undefined}
          >
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
