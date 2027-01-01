import type { ExerciseInfo } from "../types/workout";
import { formatDuration } from "../utils/format";

interface HeaderProps {
  exercises: ExerciseInfo[];
  selectedExerciseId: string;
  running: boolean;
  elapsedSec: number;
  onSelectExercise: (id: string) => void;
}

export function Header({
  exercises,
  selectedExerciseId,
  running,
  elapsedSec,
  onSelectExercise,
}: HeaderProps) {
  return (
    <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="text-[22px] font-semibold tracking-tight text-ink">Workout</h1>

        <nav
          aria-label="Exercises"
          className="inline-flex items-center gap-0.5 rounded-full bg-sand p-1"
        >
          {exercises.map((ex) => {
            const active = ex.id === selectedExerciseId;
            return (
              <button
                key={ex.id}
                type="button"
                disabled={!ex.available}
                title={ex.available ? ex.title : "Coming soon"}
                onClick={() => onSelectExercise(ex.id)}
                className={[
                  "rounded-full px-4 py-2 text-sm font-medium transition-all",
                  active
                    ? "bg-surface text-ink shadow-xs"
                    : "text-stone hover:text-ink",
                  !ex.available ? "cursor-default opacity-45 hover:text-stone" : "cursor-pointer",
                ].join(" ")}
              >
                {ex.title}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="flex items-center gap-2.5 text-sm text-stone tabular-nums">
        <span
          className={[
            "h-2 w-2 rounded-full transition-colors",
            running ? "bg-forest" : "bg-hairline",
          ].join(" ")}
        />
        <span>{formatDuration(elapsedSec)}</span>
      </div>
    </header>
  );
}
