import type { NormalizedLandmark } from "@mediapipe/tasks-vision";
import type { ExerciseInfo } from "../types/workout";

export const DEFAULT_EXERCISES: ExerciseInfo[] = [
  {
    id: "squats",
    title: "Squats",
    words: ["squat", "squats"],
    setup_tip:
      "Step back a couple of paces and angle yourself slightly to the side so your hips and knees stay visible.",
    depth_label: "Squat depth",
    scale_start: "Standing",
    scale_end: "Bottom",
    down_angle: 45,
    up_angle: 70,
    top_ref: 85,
    bottom_ref: 40,
    available: true,
    has_demo: false,
    cues: {
      idle: "Press Start when you're ready",
      loading: "Preparing camera…",
      no_person: "Step into frame so your legs are visible",
      up: "Lower down smoothly",
      down: "Good depth — drive back up",
    },
  },
  {
    id: "push_ups",
    title: "Push-ups",
    words: ["push-up", "push-ups"],
    setup_tip:
      "Place the camera to the side near floor level so your shoulders and elbows stay in view.",
    depth_label: "Push-up depth",
    scale_start: "Top",
    scale_end: "Bottom",
    down_angle: 10,
    up_angle: 60,
    top_ref: 75,
    bottom_ref: 10,
    available: true,
    has_demo: false,
    cues: {
      idle: "Press Start when you're ready",
      loading: "Preparing camera…",
      no_person: "Get into plank position with your arms in view",
      up: "Lower your chest toward the floor",
      down: "Great depth — press back up",
    },
  },
  {
    id: "lunges",
    title: "Lunges",
    words: ["lunge", "lunges"],
    setup_tip: "Coming soon.",
    depth_label: "Lunge depth",
    scale_start: "Standing",
    scale_end: "Bottom",
    down_angle: 45,
    up_angle: 70,
    top_ref: 85,
    bottom_ref: 40,
    available: false,
    has_demo: false,
    cues: {
      idle: "Coming soon",
      loading: "",
      no_person: "",
      up: "",
      down: "",
    },
  },
];

// MediaPipe BlazePose 33-landmark indices:
// Shoulders: 11 (L), 12 (R) | Elbows: 13 (L), 14 (R)
// Hips: 23 (L), 24 (R)      | Knees: 25 (L), 26 (R)
const EXERCISE_SEGMENTS: Record<string, Array<[number, number]>> = {
  squats: [
    [23, 25],
    [24, 26],
  ],
  push_ups: [
    [11, 13],
    [12, 14],
  ],
};

function isVisible(lm: NormalizedLandmark | undefined, minVisibility: number): lm is NormalizedLandmark {
  if (!lm) return false;
  return (lm.visibility ?? 1) >= minVisibility;
}

/**
 * Computes segment angle relative to horizontal in pixel space [-90, 90]:
 * ~85-90 deg = vertical (standing / top), 0 deg = horizontal, <0 deg = below parallel.
 */
export function computeExerciseAngle(
  landmarks: NormalizedLandmark[],
  exerciseId: string,
  frameWidth: number,
  frameHeight: number,
  minVisibility = 0.5
): number | null {
  const pairs = EXERCISE_SEGMENTS[exerciseId];
  if (!pairs || frameWidth <= 0 || frameHeight <= 0) return null;

  const angles: number[] = [];
  for (const [idxA, idxB] of pairs) {
    const a = landmarks[idxA];
    const b = landmarks[idxB];
    if (!isVisible(a, minVisibility) || !isVisible(b, minVisibility)) continue;

    const dx = Math.abs((b.x - a.x) * frameWidth);
    const dy = (b.y - a.y) * frameHeight;
    if (dx === 0 && dy === 0) continue;

    angles.push((Math.atan2(dy, dx) * 180) / Math.PI);
  }

  if (angles.length === 0) return null;
  const avg = angles.reduce((sum, v) => sum + v, 0) / angles.length;
  return Math.round(avg * 10) / 10;
}
