import { CheckCircle2 } from "lucide-react";
import type { ExerciseInfo, SetRecord } from "../types/workout";
import { formatDuration, pluralize } from "../utils/format";

interface SetHistoryProps {
  history: SetRecord[];
  exercises: ExerciseInfo[];
}

export function SetHistory({ history, exercises }: SetHistoryProps) {
  if (history.length === 0) return null;

  const wordsByExercise = new Map(exercises.map((ex) => [ex.id, ex.words]));

  return (
    <section className="mt-6 rounded-[20px] border border-hairline bg-surface px-6 py-4 shadow-[0_2px_12px_rgba(28,27,24,0.03)]">
      <h2 className="mb-3 text-sm font-medium text-stone">Completed sets</h2>
      <div className="flex flex-wrap gap-2.5">
        {history.map((item, idx) => {
          const words: [string, string] = wordsByExercise.get(item.exercise) ?? ["rep", "reps"];
          return (
            <div
              key={`${item.exercise}-${idx}`}
              className="inline-flex items-center gap-2 rounded-full border border-hairline bg-paper px-3.5 py-1.5 text-sm"
            >
              <CheckCircle2 className="h-4 w-4 text-forest" />
              <span className="font-medium text-ink">{item.exercise_title}:</span>
              <span className="font-semibold text-forest tabular-nums">
                {item.reps} {pluralize(item.reps, words)}
              </span>
              <span className="text-xs text-stone tabular-nums">
                · {formatDuration(item.duration_sec)}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
