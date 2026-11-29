import { json, type Env } from "../../_lib/http";
import { rowToRun, RUN_COLUMNS, type RunRow } from "../../_lib/habits";

/** GET /api/habits/runs — all runs of all counters, by counter, each counter's newest first (the current run has no end date). */
export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const { results } = await env.DB.prepare(
    `SELECT ${RUN_COLUMNS} FROM counter_runs ORDER BY habit_id, start_date DESC, end_date IS NULL DESC`,
  ).all<RunRow>();
  return json(results.map(rowToRun));
};
