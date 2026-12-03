import { useQuery, QueryClient } from "@tanstack/react-query";
import { create } from "zustand";
export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});
export async function api<T = any>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const res = await fetch(`/api${url}`, {
    ...options,
    headers: {
      ...(options.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...options.headers,
    },
  });
  const body = await res.json();
  if (!res.ok) throw Error(body.error ?? "Request failed");
  return body;
}
export const send = (url: string, body: unknown, method = "POST") =>
  api(url, { method, body: JSON.stringify(body) });
export function useData<T = any>(url: string) {
  return useQuery<T>({ queryKey: [url], queryFn: () => api<T>(url) });
}
export const useUI = create<{
  toast: string;
  notify: (s: string) => void;
  dark: boolean;
  toggle: () => void;
}>((set) => ({
  toast: "",
  notify: (toast) => {
    set({ toast });
    setTimeout(() => set({ toast: "" }), 5000);
  },
  dark: localStorage.getItem("gamehub-theme") !== "light",
  toggle: () =>
    set((s) => {
      localStorage.setItem("gamehub-theme", s.dark ? "light" : "dark");
      return { dark: !s.dark };
    }),
}));
export async function act(
  fn: () => Promise<unknown>,
  message = "Saved successfully",
) {
  try {
    await fn();
    await queryClient.invalidateQueries();
    useUI.getState().notify(message);
    return true;
  } catch (e) {
    useUI.getState().notify((e as Error).message);
    return false;
  }
}
export function download(
  name: string,
  text: string,
  type = "application/json",
) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function csv(rows: Record<string, unknown>[]) {
  const keys = Object.keys(rows[0] ?? {});
  return [keys, ...rows.map((r) => keys.map((k) => r[k] ?? ""))]
    .map((row) =>
      row.map((c) => '"' + String(c).replaceAll('"', '""') + '"').join(","),
    )
    .join("\r\n");
}
export const date = (d: string) =>
  new Date(d).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
export const bytes = (n: number) =>
  n > 1024 * 1024 * 1024
    ? `${(n / 1024 ** 3).toFixed(1)} GB`
    : n > 1024 * 1024
      ? `${(n / 1024 ** 2).toFixed(1)} MB`
      : `${(n / 1024).toFixed(0)} KB`;
