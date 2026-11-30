import { badRequest, json, notFound, type Env } from "../../_lib/http";
import { parseSetBody, referencesError, type TrainingSet } from "../../_lib/training-sets";
import { isId } from "../../_lib/validation";

/** PUT /api/training-sets/:id — body { name, exercises }: replaces the name and all exercises. Returns the set. */
export const onRequestPut: PagesFunction<Env, "id"> = async ({ env, params, request }) => {
  const id = params.id;
  if (!isId(id)) return badRequest("Unknown set id.");
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Body must be JSON.");
  }
  const parsed = parseSetBody(body);
  if (typeof parsed === "string") return badRequest(parsed);
  const refError = await referencesError(env.DB, parsed.exercises);
  if (refError) return badRequest(refError);

  const result = await env.DB.prepare("UPDATE training_sets SET name = ?, exercises = ?, updated_at = ? WHERE id = ?")
    .bind(parsed.name, JSON.stringify(parsed.exercises), new Date().toISOString(), id)
    .run();
  if (result.meta.changes === 0) return notFound("Set not found.");
  const set: TrainingSet = { id, ...parsed };
  return json(set);
};

/** DELETE /api/training-sets/:id — removes the set. */
export const onRequestDelete: PagesFunction<Env, "id"> = async ({ env, params }) => {
  if (!isId(params.id)) return badRequest("Unknown set id.");
  await env.DB.prepare("DELETE FROM training_sets WHERE id = ?").bind(params.id).run();
  return new Response(null, { status: 204 });
};
