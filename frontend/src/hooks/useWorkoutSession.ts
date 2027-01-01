import { useCallback, useEffect, useRef, useState } from "react";
import {
  fetchSessionState,
  getStateWebSocketUrl,
  probeServerExercises,
  resetWorkout,
  startWorkout,
  stopWorkout,
} from "../api/workoutApi";
import { drawPoseFrame, getPoseLandmarker } from "../pose/browserPose";
import { computeExerciseAngle, DEFAULT_EXERCISES } from "../pose/exercises";
import type {
  ExerciseInfo,
  SessionState,
  SessionStatus,
  SetRecord,
  SourceMode,
} from "../types/workout";

export type RuntimeMode = "browser" | "server";

const INITIAL_STATE: SessionState = {
  running: false,
  exercise: "squats",
  source: "camera",
  reps: 0,
  in_bottom: false,
  angle: null,
  down_angle: 45,
  up_angle: 70,
  status: "idle",
  fps: 0,
  elapsed_sec: 0,
  error: null,
  history: [],
};

interface BrowserTrackerRef {
  exerciseId: string;
  downAngle: number;
  upAngle: number;
  reps: number;
  inBottom: boolean;
  status: SessionStatus;
  angle: number | null;
  startedAt: number | null;
  mirrored: boolean;
  source: SourceMode;
}

export function useWorkoutSession() {
  const [mode, setMode] = useState<RuntimeMode>("browser");
  const [exercises, setExercises] = useState<ExerciseInfo[]>(DEFAULT_EXERCISES);
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>("squats");
  const [session, setSession] = useState<SessionState>(INITIAL_STATE);
  const [streamKey, setStreamKey] = useState<number>(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const rafRef = useRef<number | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const lastVideoTimeRef = useRef<number>(-1);
  const lastTimestampRef = useRef<number>(0);
  const lastUiSyncRef = useRef<number>(0);
  const historyRef = useRef<SetRecord[]>([]);
  const runningRef = useRef<boolean>(false);
  const sourceRef = useRef<SourceMode>("camera");
  const modeRef = useRef<RuntimeMode>("browser");
  const exercisesRef = useRef<ExerciseInfo[]>(DEFAULT_EXERCISES);

  const trackerRef = useRef<BrowserTrackerRef>({
    exerciseId: "squats",
    downAngle: 45,
    upAngle: 70,
    reps: 0,
    inBottom: false,
    status: "idle",
    angle: null,
    startedAt: null,
    mirrored: true,
    source: "camera",
  });

  runningRef.current = session.running;
  sourceRef.current = session.source;
  modeRef.current = mode;
  exercisesRef.current = exercises;

  // Detect whether local FastAPI backend is available; otherwise stay in standalone browser mode
  useEffect(() => {
    let active = true;

    probeServerExercises().then(async (serverExercises) => {
      if (!active || !serverExercises) return;
      try {
        const currentState = await fetchSessionState();
        if (!active) return;
        setMode("server");
        setExercises(serverExercises);
        setSession(currentState);
        if (currentState.running) {
          setSelectedExerciseId(currentState.exercise);
          setStreamKey((k) => k + 1);
        }
      } catch {
        // Stay in browser mode if backend state isn't reachable
      }
    });

    return () => {
      active = false;
    };
  }, []);

  // Server WebSocket connection (only when FastAPI backend is detected)
  useEffect(() => {
    if (mode !== "server") return;

    let socket: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      socket = new WebSocket(getStateWebSocketUrl());

      socket.onmessage = (event) => {
        try {
          const next: SessionState = JSON.parse(event.data);
          setSession(next);
          if (next.running) {
            setSelectedExerciseId(next.exercise);
          }
        } catch {
          // Ignore malformed payloads
        }
      };

      socket.onclose = () => {
        if (!disposed) {
          reconnectTimer = window.setTimeout(connect, 1500);
        }
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      socket?.close();
    };
  }, [mode]);

  const recordCompletedBrowserSet = useCallback(() => {
    const tr = trackerRef.current;
    if (tr.reps > 0 && tr.startedAt !== null) {
      const ex = exercisesRef.current.find((item) => item.id === tr.exerciseId);
      const duration = Math.max(1, Math.floor((performance.now() - tr.startedAt) / 1000));
      historyRef.current = [
        {
          exercise: tr.exerciseId,
          exercise_title: ex?.title ?? tr.exerciseId,
          reps: tr.reps,
          duration_sec: duration,
        },
        ...historyRef.current,
      ].slice(0, 8);
    }
  }, []);

  const stopBrowserMedia = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    const video = videoRef.current;
    if (video) {
      video.pause();
      video.srcObject = null;
      video.removeAttribute("src");
      video.load();
    }
  }, []);

  // Cleanup browser camera on unmount
  useEffect(() => stopBrowserMedia, [stopBrowserMedia]);

  const currentExercise =
    exercises.find((ex) => ex.id === selectedExerciseId) ?? exercises[0] ?? null;

  useEffect(() => {
    if (currentExercise) {
      document.title = `${currentExercise.title} — Workout Checker`;
    }
  }, [currentExercise]);

  const startBrowserSession = useCallback(
    async (source: SourceMode, exerciseId: string, videoFile?: File) => {
      const ex = exercisesRef.current.find((item) => item.id === exerciseId);
      if (!ex || !ex.available) {
        setActionError("Selected exercise is not available.");
        return;
      }

      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas) {
        setActionError("Video surface is not ready.");
        return;
      }

      recordCompletedBrowserSet();
      stopBrowserMedia();

      setActionError(null);
      setBusy(true);

      trackerRef.current = {
        exerciseId,
        downAngle: ex.down_angle,
        upAngle: ex.up_angle,
        reps: 0,
        inBottom: false,
        status: "loading",
        angle: null,
        startedAt: performance.now(),
        mirrored: source === "camera",
        source,
      };

      setSession({
        running: true,
        exercise: exerciseId,
        source,
        reps: 0,
        in_bottom: false,
        angle: null,
        down_angle: ex.down_angle,
        up_angle: ex.up_angle,
        status: "loading",
        fps: 0,
        elapsed_sec: 0,
        error: null,
        history: historyRef.current,
      });

      try {
        const mediaPromise =
          source === "camera"
            ? (async () => {
                if (!navigator.mediaDevices?.getUserMedia) {
                  throw new Error(
                    "Camera access requires HTTPS or localhost in a modern browser."
                  );
                }
                const stream = await navigator.mediaDevices.getUserMedia({
                  video: {
                    facingMode: "user",
                    width: { ideal: 1280 },
                    height: { ideal: 720 },
                  },
                  audio: false,
                });
                mediaStreamRef.current = stream;
                video.srcObject = stream;
                video.loop = false;
              })()
            : (async () => {
                if (!videoFile) throw new Error("Please select a video file.");
                const url = URL.createObjectURL(videoFile);
                objectUrlRef.current = url;
                video.srcObject = null;
                video.src = url;
                video.loop = true;
              })();

        const [landmarker] = await Promise.all([getPoseLandmarker(), mediaPromise]);

        await video.play();
        if (video.videoWidth === 0 || video.videoHeight === 0) {
          await new Promise<void>((resolve) => {
            video.onloadedmetadata = () => resolve();
          });
        }

        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Could not initialize canvas renderer.");

        lastVideoTimeRef.current = -1;
        lastUiSyncRef.current = 0;
        trackerRef.current.status = "no_person";
        trackerRef.current.startedAt = performance.now();
        setBusy(false);

        const renderLoop = () => {
          if (!videoRef.current || !canvasRef.current) return;
          const v = videoRef.current;
          const c = canvasRef.current;
          const tr = trackerRef.current;

          if (v.readyState >= 2 && v.videoWidth > 0 && v.videoHeight > 0) {
            if (c.width !== v.videoWidth || c.height !== v.videoHeight) {
              c.width = v.videoWidth;
              c.height = v.videoHeight;
            }

            if (v.currentTime !== lastVideoTimeRef.current) {
              lastVideoTimeRef.current = v.currentTime;
              const now = performance.now();
              const ts = Math.max(now, lastTimestampRef.current + 1);
              lastTimestampRef.current = ts;

              const result = landmarker.detectForVideo(v, ts);
              const landmarks = result.landmarks?.[0] ?? null;
              const angle = landmarks
                ? computeExerciseAngle(landmarks, tr.exerciseId, c.width, c.height)
                : null;

              const prevReps = tr.reps;
              const prevStatus = tr.status;
              const prevBottom = tr.inBottom;

              if (angle === null) {
                tr.angle = null;
                tr.status = "no_person";
              } else {
                tr.angle = angle;
                if (!tr.inBottom && angle <= tr.downAngle) {
                  tr.inBottom = true;
                  tr.status = "down";
                } else if (tr.inBottom && angle >= tr.upAngle) {
                  tr.reps += 1;
                  tr.inBottom = false;
                  tr.status = "up";
                } else {
                  tr.status = tr.inBottom ? "down" : "up";
                }
              }

              drawPoseFrame(ctx, v, landmarks, c.width, c.height, tr.mirrored, tr.inBottom);

              const stateChanged =
                tr.reps !== prevReps || tr.status !== prevStatus || tr.inBottom !== prevBottom;

              if (stateChanged || now - lastUiSyncRef.current >= 100) {
                lastUiSyncRef.current = now;
                const elapsed =
                  tr.startedAt !== null ? Math.floor((now - tr.startedAt) / 1000) : 0;
                setSession({
                  running: true,
                  exercise: tr.exerciseId,
                  source: tr.source,
                  reps: tr.reps,
                  in_bottom: tr.inBottom,
                  angle: tr.angle,
                  down_angle: tr.downAngle,
                  up_angle: tr.upAngle,
                  status: tr.status,
                  fps: 0,
                  elapsed_sec: elapsed,
                  error: null,
                  history: historyRef.current,
                });
              }
            }
          }

          rafRef.current = requestAnimationFrame(renderLoop);
        };

        rafRef.current = requestAnimationFrame(renderLoop);
      } catch (err) {
        stopBrowserMedia();
        const message =
          err instanceof DOMException && err.name === "NotAllowedError"
            ? "Camera permission was denied. Please allow camera access in your browser."
            : err instanceof Error
              ? err.message
              : "Could not start camera pose tracking.";
        setActionError(message);
        setSession((prev) => ({
          ...prev,
          running: false,
          status: "idle",
          angle: null,
          elapsed_sec: 0,
          error: message,
        }));
        setBusy(false);
      }
    },
    [recordCompletedBrowserSet, stopBrowserMedia]
  );

  const start = useCallback(
    async (source: SourceMode = "camera", exerciseOverride?: string, videoFile?: File) => {
      const targetExercise = exerciseOverride ?? selectedExerciseId;
      if (modeRef.current === "browser") {
        await startBrowserSession(source, targetExercise, videoFile);
        return;
      }

      setActionError(null);
      setBusy(true);
      try {
        await startWorkout(targetExercise, source);
        setStreamKey((k) => k + 1);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Could not start the camera.");
      } finally {
        setBusy(false);
      }
    },
    [selectedExerciseId, startBrowserSession]
  );

  const stop = useCallback(async () => {
    setActionError(null);
    if (modeRef.current === "browser") {
      recordCompletedBrowserSet();
      stopBrowserMedia();
      trackerRef.current.status = "idle";
      trackerRef.current.reps = 0;
      trackerRef.current.inBottom = false;
      trackerRef.current.angle = null;
      trackerRef.current.startedAt = null;
      setSession((prev) => ({
        ...prev,
        running: false,
        status: "idle",
        reps: 0,
        in_bottom: false,
        angle: null,
        elapsed_sec: 0,
        history: historyRef.current,
      }));
      return;
    }

    setBusy(true);
    try {
      await stopWorkout();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not stop the camera.");
    } finally {
      setBusy(false);
    }
  }, [recordCompletedBrowserSet, stopBrowserMedia]);

  const reset = useCallback(async () => {
    setActionError(null);
    if (modeRef.current === "browser") {
      trackerRef.current.reps = 0;
      trackerRef.current.inBottom = false;
      if (runningRef.current) {
        trackerRef.current.startedAt = performance.now();
      }
      setSession((prev) => ({
        ...prev,
        reps: 0,
        in_bottom: false,
        elapsed_sec: 0,
      }));
      return;
    }

    try {
      await resetWorkout();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not reset the counter.");
    }
  }, []);

  const selectExercise = useCallback(
    async (exerciseId: string) => {
      if (exerciseId === selectedExerciseId) return;
      setSelectedExerciseId(exerciseId);

      if (!runningRef.current) return;

      if (modeRef.current === "browser") {
        const nextEx = exercisesRef.current.find((item) => item.id === exerciseId);
        if (!nextEx || !nextEx.available) return;
        recordCompletedBrowserSet();
        trackerRef.current.exerciseId = exerciseId;
        trackerRef.current.downAngle = nextEx.down_angle;
        trackerRef.current.upAngle = nextEx.up_angle;
        trackerRef.current.reps = 0;
        trackerRef.current.inBottom = false;
        trackerRef.current.angle = null;
        trackerRef.current.startedAt = performance.now();
        setSession((prev) => ({
          ...prev,
          exercise: exerciseId,
          reps: 0,
          in_bottom: false,
          angle: null,
          down_angle: nextEx.down_angle,
          up_angle: nextEx.up_angle,
          elapsed_sec: 0,
          history: historyRef.current,
        }));
        return;
      }

      await start(sourceRef.current, exerciseId);
    },
    [recordCompletedBrowserSet, selectedExerciseId, start]
  );

  return {
    mode,
    exercises,
    currentExercise,
    selectedExerciseId,
    session,
    streamKey,
    busy,
    error: actionError ?? session.error,
    videoRef,
    canvasRef,
    selectExercise,
    start,
    stop,
    reset,
  };
}
