import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("ranking diário executa às 03:00 de São Paulo no agendador UTC", () => {
  const sql = readFileSync(
    new URL("../../drizzle/migrations/0035_ranking_daily_sao_paulo.sql", import.meta.url),
    "utf8",
  );
  const match = sql.match(/cron\.schedule\(\s*'module-ranking-daily',\s*'(\d+) (\d+) \* \* \*'/);
  assert.ok(match, "A agenda deve existir e ser diária");
  const minute = Number(match[1]);
  const hour = Number(match[2]);
  for (const month of [0, 6, 11]) {
    const time = new Date(Date.UTC(2026, month, 8, hour, minute));
    const parts = new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Sao_Paulo",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(time);
    assert.equal(parts.find((part) => part.type === "hour")?.value, "03");
    assert.equal(parts.find((part) => part.type === "minute")?.value, "00");
  }
});
