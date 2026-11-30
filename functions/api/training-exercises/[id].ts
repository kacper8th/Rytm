import { badRequest, json, notFound, type Env } from "../../_lib/http";
import { usedInSets } from "../../_lib/training-exercises";
import { isId } from "../../_lib/validation";

/** DELETE /api/training-exercises/:id — deletes the exercise; not when a training set uses it (error 400). Returns { id }. */
export const onRequestDelete: PagesFunction<Env, "id"> = async ({ env, params }) => {
  const id = params.id;
  if (!isId(id)) return badRequest("Unknown exercise id.");

  const usedError = await usedInSets(env.DB, new Map([[id, undefined]]));
  if (usedError) return badRequest(usedError);

  const result = await env.DB.prepare("DELETE FROM training_exercises WHERE id = ?").bind(id).run();
  if (!result.meta.changes) return notFound("Exercise not found.");
  return json({ id });
};
