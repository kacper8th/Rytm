-- Training plan: the owner's own sets of exercises.
-- Exercises of a set are JSON (the same shape as the app type); their array order is the order in the set.
-- List order of the sets = insert order (rowid).
-- See documentation: Modules/Training/Training plan.
CREATE TABLE training_sets (
  id TEXT PRIMARY KEY,                                   -- UUID
  name TEXT NOT NULL,                                    -- 1–100 characters
  exercises TEXT NOT NULL,                               -- JSON array of SetExercise (1–30)
  updated_at TEXT NOT NULL                               -- ISO timestamp
);
