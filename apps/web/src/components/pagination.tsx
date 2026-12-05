import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "./ui/button";
import { useState } from "react";
export function useTablePage<T>(rows: T[], filterKey = "", initialSize = 10) {
  const [state, setState] = useState({
    key: filterKey,
    page: 1,
    size: initialSize,
  });
  const pageSize = state.size;
  const page = Math.min(
    state.key === filterKey ? state.page : 1,
    Math.max(1, Math.ceil(rows.length / pageSize)),
  );
  return {
    page,
    pageSize,
    total: rows.length,
    items: rows.slice((page - 1) * pageSize, page * pageSize),
    onPage: (next: number) =>
      setState({ key: filterKey, page: next, size: pageSize }),
    onPageSize: (size: number) => setState({ key: filterKey, page: 1, size }),
  };
}
export function Pagination({
  page,
  pageSize,
  total,
  onPage,
  onPageSize,
  label = "Results",
  busy = false,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
  onPageSize?: (size: number) => void;
  label?: string;
  busy?: boolean;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, pages);
  return (
    <nav aria-label={`${label} pagination`} className="pagination">
      <span className="muted">
        {total
          ? `${(current - 1) * pageSize + 1}–${Math.min(current * pageSize, total)} of ${total}`
          : "0 results"}
      </span>
      {onPageSize && (
        <label>
          Rows per page
          <select
            aria-label="Rows per page"
            value={pageSize}
            onChange={(e) => onPageSize(+e.target.value)}
          >
            {[10, 25, 50].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="pagination-controls">
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="Previous page"
          disabled={busy || current <= 1}
          onClick={() => onPage(current - 1)}
        >
          <ChevronLeft size={16} />
          Previous
        </Button>
        <span>
          Page {current} of {pages}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="Next page"
          disabled={busy || current >= pages}
          onClick={() => onPage(current + 1)}
        >
          Next
          <ChevronRight size={16} />
        </Button>
      </div>
    </nav>
  );
}
