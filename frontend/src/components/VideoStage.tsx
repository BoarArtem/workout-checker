import type { RefObject } from "react";
import { Video } from "lucide-react";
import { getVideoStreamUrl } from "../api/workoutApi";
import type { RuntimeMode } from "../hooks/useWorkoutSession";
import type { ExerciseInfo, SessionStatus } from "../types/workout";

interface VideoStageProps {
  mode: RuntimeMode;
  running: boolean;
  status: SessionStatus;
  streamKey: number;
  exercise: ExerciseInfo | null;
  busy: boolean;
  videoRef: RefObject<HTMLVideoElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  onStartCamera: () => void;
}

export function VideoStage({
  mode,
  running,
  status,
  streamKey,
  exercise,
  busy,
  videoRef,
  canvasRef,
  onStartCamera,
}: VideoStageProps) {
  const cueText = exercise ? exercise.cues[status] : "";
  const showOverlayCue =
    running && cueText && (status === "no_person" || status === "down" || status === "loading");

  return (
    <section className="relative flex min-h-[460px] items-center justify-center overflow-hidden rounded-[22px] border border-hairline bg-surface shadow-[0_2px_12px_rgba(28,27,24,0.04)]">
      {/* Hidden video element driving browser-side MediaPipe pose tracking */}
      <video ref={videoRef} playsInline muted className="hidden" />

      {/* Browser-mode live canvas (always mounted so ref is available immediately) */}
      <canvas
        ref={canvasRef}
        className={
          running && mode === "browser"
            ? "block h-full max-h-[600px] w-full bg-[#141413] object-contain"
            : "hidden"
        }
      />

      {/* Server-mode MJPEG stream */}
      {running && mode === "server" && (
        <img
          key={streamKey}
          src={getVideoStreamUrl(streamKey)}
          alt="Live workout camera feed"
          className="h-full max-h-[600px] w-full bg-[#141413] object-contain"
        />
      )}

      {!running && (
        <div className="max-w-[340px] px-7 py-10 text-center">
          <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-sand text-ink">
            <Video className="h-6 w-6 stroke-[1.75]" />
          </div>
          <h2 className="mb-2 text-[19px] font-semibold tracking-tight text-ink">
            Ready for a set?
          </h2>
          <p className="mb-6 text-sm leading-relaxed text-stone">
            {exercise?.setup_tip ??
              "Step back a couple of paces so your full movement is visible in the frame."}
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={onStartCamera}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-[14px] bg-forest px-6 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-forest-dark disabled:cursor-not-allowed disabled:opacity-50"
          >
            Enable camera
          </button>
        </div>
      )}

      {showOverlayCue && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink/80 px-4 py-2 text-sm font-medium text-white backdrop-blur-md">
          {cueText}
        </div>
      )}
    </section>
  );
}
