import { Header } from "./components/Header";
import { SetHistory } from "./components/SetHistory";
import { VideoStage } from "./components/VideoStage";
import { WorkoutPanel } from "./components/WorkoutPanel";
import { useWorkoutSession } from "./hooks/useWorkoutSession";

export function App() {
  const {
    mode,
    exercises,
    currentExercise,
    selectedExerciseId,
    session,
    streamKey,
    busy,
    error,
    videoRef,
    canvasRef,
    selectExercise,
    start,
    stop,
    reset,
  } = useWorkoutSession();

  return (
    <div className="min-h-screen px-5 py-7 sm:px-6">
      <div className="mx-auto max-w-[1080px]">
        <Header
          exercises={exercises}
          selectedExerciseId={selectedExerciseId}
          running={session.running}
          elapsedSec={session.elapsed_sec}
          onSelectExercise={selectExercise}
        />

        <main className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-[1.55fr_1fr]">
          <VideoStage
            mode={mode}
            running={session.running}
            status={session.status}
            streamKey={streamKey}
            exercise={currentExercise}
            busy={busy}
            videoRef={videoRef}
            canvasRef={canvasRef}
            onStartCamera={() => start("camera")}
          />

          <WorkoutPanel
            mode={mode}
            exercise={currentExercise}
            session={session}
            busy={busy}
            error={error}
            onStartCamera={() => start("camera")}
            onStartDemo={() => start("demo")}
            onStartVideoFile={(file) => start("demo", undefined, file)}
            onStop={stop}
            onReset={reset}
          />
        </main>

        <SetHistory history={session.history} exercises={exercises} />
      </div>
    </div>
  );
}
