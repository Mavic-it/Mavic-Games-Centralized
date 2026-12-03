import { promises as fs } from "node:fs";
import path from "node:path";
import { db } from "../packages/database/src";
import type { SessionState } from "../packages/shared/src";
const questions = await db.question.findMany({
  where: { text: "E2E public mystery prompt" },
});
const ids = new Set(questions.map((q) => q.id));
const sessions = await db.gameSession.findMany({
  select: { id: true, state: true },
});
for (const session of sessions) {
  const state = session.state as unknown as SessionState;
  if (
    state.log.length &&
    state.log.every((action) => action.includes(" ? picker"))
  ) {
    await db.gameSession.update({
      where: { id: session.id },
      data: { purpose: "picker" },
    });
  }
}
const testSessions = sessions.filter((s) => {
  const questions = (s.state as unknown as SessionState).questions;
  return questions.length > 0 && questions.every((q) => ids.has(q.id));
});
await db.$transaction(async (tx) => {
  await tx.gameSession.deleteMany({
    where: { id: { in: testSessions.map((s) => s.id) } },
  });
  await tx.question.deleteMany({ where: { id: { in: [...ids] } } });
  await tx.player.deleteMany({
    where: {
      displayName: { in: ["E2E Participant", "E2E Updated"] },
      firstName: "Test",
      lastName: "Participant",
      sessionPlayers: { none: {} },
    },
  });
});
const assets = await db.mediaAsset.findMany({
  where: { name: "test-original-chime.wav", questions: { none: {} } },
});
const remaining = await db.gameSession.findMany({ select: { state: true } });
for (const asset of assets) {
  if (remaining.some((s) => JSON.stringify(s.state).includes(asset.id)))
    continue;
  const root = path.resolve(process.env.STORAGE_PATH ?? "storage", "media");
  const file = path.resolve(root, asset.filename);
  if (!file.startsWith(root + path.sep)) throw Error("Unsafe media path");
  await fs.unlink(file).catch(() => {});
  await db.mediaAsset.delete({ where: { id: asset.id } });
}
console.log(
  `Removed ${testSessions.length} automated-test sessions and ${ids.size} automated-test questions. Demonstration and user records preserved.`,
);
await db.$disconnect();
