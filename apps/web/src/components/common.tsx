import {
  cloneElement,
  isValidElement,
  useEffect,
  useId,
  useRef,
  type ReactNode,
} from "react";
import { X, Search, AlertCircle, LoaderCircle } from "lucide-react";
import { Button } from "./ui/button";
export function PageTitle({
  eyebrow,
  title,
  description,
  children,
  level = 1,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  children?: ReactNode;
  level?: 1 | 2;
}) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        {level === 1 ? <h1>{title}</h1> : <h2>{title}</h2>}
        {description && <p>{description}</p>}
      </div>
      <div className="actions">{children}</div>
    </div>
  );
}
export function Loading() {
  return (
    <div className="loading">
      <LoaderCircle className="spin" /> Getting things ready…
    </div>
  );
}
export function ErrorBox({ error }: { error: unknown }) {
  return (
    <div role="alert" className="error-box">
      <AlertCircle size={20} />
      <div>
        <strong>We couldn’t load this data.</strong>
        <p>
          {(error as Error)?.message}. Check the local server and PostgreSQL
          connection.
        </p>
      </div>
    </div>
  );
}
export function Empty({
  title = "Nothing here yet",
  text = "Create your first entry to get started.",
}: {
  title?: string;
  text?: string;
}) {
  return (
    <div className="empty">
      <span>✦</span>
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}
export function SearchBox({
  value,
  onChange,
  placeholder = "Search…",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="search-box">
      <Search size={18} />
      <input
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
export function Modal({
  title,
  children,
  onClose,
  wide = false,
  className = "",
  footer,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
  className?: string;
  footer?: ReactNode;
}) {
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    const background: {
      element: HTMLElement;
      inert: boolean;
      ariaHidden: string | null;
    }[] = [];
    let current = panel.current?.parentElement;
    while (current && current !== document.body) {
      for (const sibling of current.parentElement?.children ?? []) {
        if (sibling !== current && sibling instanceof HTMLElement) {
          background.push({
            element: sibling,
            inert: sibling.inert,
            ariaHidden: sibling.getAttribute("aria-hidden"),
          });
          sibling.inert = true;
          sibling.setAttribute("aria-hidden", "true");
        }
      }
      current = current.parentElement;
    }
    (
      panel.current?.querySelector<HTMLElement>(
        "[autofocus],input,select,textarea,button",
      ) ?? panel.current
    )?.focus();
    return () => {
      document.body.style.overflow = oldOverflow;
      for (const { element, inert, ariaHidden } of background) {
        element.inert = inert;
        if (ariaHidden === null) element.removeAttribute("aria-hidden");
        else element.setAttribute("aria-hidden", ariaHidden);
      }
      previous?.focus();
    };
  }, []);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`modal ${wide ? "wide" : ""} ${className}`}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            onClose();
          }
          if (e.key === "Tab") {
            const items = Array.from(
              panel.current?.querySelectorAll<HTMLElement>(
                'button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]',
              ) ?? [],
            ).filter((el) => el.getClientRects().length);
            const first = items[0],
              last = items[items.length - 1];
            if (e.shiftKey && document.activeElement === first) {
              e.preventDefault();
              last?.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
              e.preventDefault();
              first?.focus();
            }
          }
        }}
      >
        <header>
          <h2>{title}</h2>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close dialog"
            onClick={onClose}
          >
            <X size={20} />
          </Button>
        </header>
        <div className="modal-content">{children}</div>
        {footer !== null && (
          <footer className="modal-fixed-footer">
            {footer ?? <ModalActions onCancel={onClose} cancelLabel="Close" />}
          </footer>
        )}
      </section>
    </div>
  );
}
export function ModalActions({
  onCancel,
  form,
  submitLabel,
  busy = false,
  disabled = false,
  cancelLabel = "Cancel",
}: {
  onCancel: () => void;
  form?: string;
  submitLabel?: string;
  busy?: boolean;
  disabled?: boolean;
  cancelLabel?: string;
}) {
  return (
    <div className="modal-actions">
      <Button
        type="button"
        variant="outline"
        disabled={busy}
        onClick={onCancel}
      >
        {cancelLabel}
      </Button>
      {submitLabel && (
        <Button type="submit" form={form} disabled={busy || disabled}>
          {busy ? "Saving…" : submitLabel}
        </Button>
      )}
    </div>
  );
}
export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  const generatedId = useId();
  const control =
    isValidElement<{ id?: string; "aria-describedby"?: string }>(children) &&
    typeof children.type === "string" &&
    ["input", "select", "textarea"].includes(children.type)
      ? children
      : null;
  const controlId = control?.props.id ?? generatedId;
  return (
    <div className="field">
      {control ? (
        <label htmlFor={controlId}>{label}</label>
      ) : (
        <span>{label}</span>
      )}
      {control
        ? cloneElement(control, {
            id: controlId,
            "aria-describedby": hint
              ? `${generatedId}-hint`
              : control.props["aria-describedby"],
          })
        : children}
      {hint && <small id={`${generatedId}-hint`}>{hint}</small>}
    </div>
  );
}
export function Badge({
  children,
  tone = "",
}: {
  children: ReactNode;
  tone?: string;
}) {
  return <span className={`badge ${tone}`}>{children}</span>;
}
