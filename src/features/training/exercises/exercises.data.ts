/** Fixed lists, edited by hand; exercises live in D1. See documentation: Modules/Training/Exercises. */

/** `name` is the text shown in the interface (Polish). */
export const MUSCLE_GROUPS = [
  { id: "chest", name: "klatka piersiowa" },
  { id: "shoulders", name: "barki" },
  { id: "back", name: "plecy" },
  { id: "lower-back", name: "dolny grzbiet" },
  { id: "biceps", name: "biceps" },
  { id: "triceps", name: "triceps" },
  { id: "forearms", name: "przedramiona" },
  { id: "abs", name: "brzuch" },
  { id: "glutes", name: "pośladki" },
  { id: "quads", name: "czworogłowe uda" },
  { id: "hamstrings", name: "dwugłowe uda" },
  { id: "calves", name: "łydki" },
] as const;

/** `name` is the text shown in the interface (Polish). */
export const EQUIPMENT = [
  { id: "bodyweight", name: "bez sprzętu" },
  { id: "pull-up-bar", name: "drążek" },
  { id: "kettlebell", name: "kettlebell" },
  { id: "dumbbells", name: "hantle" },
  { id: "barbell", name: "sztanga" },
  { id: "bench", name: "ławka" },
  { id: "bands", name: "gumy" },
] as const;

/** `name` is the text shown in the interface (Polish). */
export const EXERCISE_TYPES = [
  { id: "strength", name: "siłowe" },
  { id: "skill", name: "skill" },
] as const;
