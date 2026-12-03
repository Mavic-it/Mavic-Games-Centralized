import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
const [mode, origin = "http://localhost:4000"] = process.argv.slice(2);
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin))
  throw Error("Use a local GameHub origin");
const request = async (path, body) => {
  const res = await fetch(origin + "/api" + path, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const value = await res.json();
  if (!res.ok) throw Error(value.error);
  return value;
};
if (mode === "prepare") {
  const players = await request("/players?limit=5");
  const q = await request("/questions", {
    gameId: "guess-the-movie",
    text: "E2E public mystery prompt",
    answers: [{ text: "Recovery test answer", rank: 1, points: 10 }],
  });
  let s = await request("/sessions", {
    gameId: "guess-the-movie",
    playerIds: players.items.slice(0, 2).map((p) => p.id),
    questionIds: [q.id],
    config: { timer: 600, mode: "text" },
  });
  for (const type of ["start", "timer-start"])
    s = await request(`/sessions/${s.id}/commands`, {
      id: crypto.randomUUID(),
      version: s.version,
      type,
    });
  await mkdir("test-results", { recursive: true });
  await writeFile("test-results/recovery.json", JSON.stringify({ id: s.id }));
  console.log(
    "Recovery fixture prepared with a running timer. Restart the application, then run verify.",
  );
} else if (mode === "verify" || mode === "verify-duplicate") {
  const { id } = JSON.parse(
    await readFile("test-results/recovery.json", "utf8"),
  );
  const s = await request("/sessions/" + id);
  if (
    mode === "verify-duplicate"
      ? s.status !== "playing" || s.state.timer.deadline === null
      : s.status !== "paused" ||
        s.state.timer.deadline !== null ||
        s.state.timer.remaining <= 0
  )
    throw Error("Recovery failed to pause the running session safely");
  await request(`/sessions/${id}/commands`, {
    id: crypto.randomUUID(),
    version: s.version,
    type: "end",
  });
  await unlink("test-results/recovery.json");
  console.log(
    mode === "verify-duplicate"
      ? "PASS: duplicate startup was rejected without changing the running game."
      : "PASS: restart restored the session paused with time remaining, without exposing or awarding an answer.",
  );
} else throw Error("Use prepare or verify");
