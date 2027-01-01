import { useEffect, useRef, useState } from "react";
import { AlertCircle, Film, Play, RotateCcw, Square } from "lucide-react";
import type { RuntimeMode } from "../hooks/useWorkoutSession";
import type { ExerciseInfo, SessionState, SessionStatus } from "../types/workout";
import { pluralize } from "../utils/format";
import { DepthMeter } from "./DepthMeter";

interface WorkoutPanelProps {
  mode: RuntimeMode;
  exercise: ExerciseInfo | null;
  session: SessionState;
  busy: boolean;
  error: string | null;
  onStartCamera: () => void;
  onStartDemo: () => void;
  onStartVideoFile: (file: File) => void;
  onStop: () => void;
  onReset: () => void;
}

const CUE_STYLES: Record<SessionStatus, string> = {
  idle: "bg-sand text-stone",
  loading: "bg-sand text-stone",
  no_person: "bg-crimson-soft text-crimson",
  up: "bg-forest-soft text-forest",
  down: "bg-terracotta-soft text-terracotta",
};

export function WorkoutPanel({
  mode,
  exercise,
  session,
  busy,
  error,
  onStartCamera,
  onStartDemo,
  onStartVideoFile,
  onStop,
  onReset,
}: WorkoutPanelProps) {
  const [bump, setBump] = useState(false);
  const prevReps = useRef(session.reps);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (session.reps > prevReps.current) {
      setBump(true);
      const timer = window.setTimeout(() => setBump(false), 200);
      prevReps.current = session.reps;
      return () => window.clearTimeout(timer);
    }
    prevReps.current = session.reps;
  }, [session.reps]);

  const title = exercise?.title ?? "Exercise";
  const words: [string, string] = exercise?.words ?? ["rep", "reps"];
  const cueText = exercise ? exercise.cues[session.status] : "Loading…";
  const canTestVideo = mode === "browser" || Boolean(exercise?.has_demo);

  const handleVideoButton = () => {
    if (mode === "browser") {
      fileInputRef.current?.click();
    } else {
      onStartDemo();
    }
  };

  return (
    <aside className="flex flex-col justify-between gap-6 rounded-[22px] border border-hairline bg-surface p-6 shadow-[0_2px_12px_rgba(28,27,24,0.04)]">
      <div className="pt-2 text-center">
        <div className="mb-2.5 text-sm font-medium text-stone">{title}</div>
        <div
          className={[
            "text-[84px] leading-none font-bold tracking-[-0.04em] tabular-nums transition-all duration-150",
            bump ? "scale-105 text-forest" : "text-ink",
          ].join(" ")}
        >
          {session.reps}
        </div>
        <div className="mt-1.5 text-[15px] text-stone">{pluralize(session.reps, words)}</div>

        <div
          className={[
            "mt-5 rounded-[14px] px-3.5 py-2.5 text-sm font-medium transition-colors",
            CUE_STYLES[session.status],
          ].join(" ")}
        >
          {cueText}
        </div>
      </div>

      <DepthMeter
        label={exercise?.depth_label ?? "Depth"}
        scaleStart={exercise?.scale_start ?? "Top"}
        scaleEnd={exercise?.scale_end ?? "Bottom"}
        angle={session.angle}
        topRef={exercise?.top_ref ?? 85}
        bottomRef={exercise?.bottom_ref ?? 40}
        inBottom={session.in_bottom}
      />

      {error && (
        <div className="flex items-start gap-2.5 rounded-[14px] bg-crimson-soft px-3.5 py-3 text-[13px] leading-snug text-crimson">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex flex-col gap-2.5">
        {session.running ? (
          <button
            type="button"
            disabled={busy}
            onClick={onStop}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] bg-ink px-4 py-3.5 text-[15px] font-semibold text-white transition-colors hover:bg-[#31302b] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Square className="h-4 w-4 fill-current" />
            Finish set
          </button>
        ) : (
          <button
            type="button"
            disabled={busy || !exercise?.available}
            onClick={onStartCamera}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] bg-forest px-4 py-3.5 text-[15px] font-semibold text-white transition-colors hover:bg-forest-dark disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Play className="h-4 w-4 fill-current" />
            Start workout
          </button>
        )}

        <div className="flex items-center justify-between pt-0.5">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex cursor-pointer items-center gap-1.5 py-1.5 text-[13px] font-medium text-stone transition-colors hover:text-ink"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset count
          </button>

          {canTestVideo && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="video/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onStartVideoFile(file);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                disabled={busy}
                onClick={handleVideoButton}
                className="inline-flex cursor-pointer items-center gap-1.5 py-1.5 text-[13px] font-medium text-stone transition-colors hover:text-ink disabled:opacity-45"
              >
                <Film className="h-3.5 w-3.5" />
                Test on video
              </button>
            </>
          )}
        </div>
      </div>
    </aside>
  );
}
