export type SourceMode = "camera" | "demo";
export type SessionStatus = "idle" | "loading" | "no_person" | "up" | "down";

export interface ExerciseCues {
  idle: string;
  loading: string;
  no_person: string;
  up: string;
  down: string;
}

export interface ExerciseInfo {
  id: string;
  title: string;
  words: [string, string];
  setup_tip: string;
  depth_label: string;
  scale_start: string;
  scale_end: string;
  down_angle: number;
  up_angle: number;
  top_ref: number;
  bottom_ref: number;
  available: boolean;
  has_demo: boolean;
  cues: ExerciseCues;
}

export interface SetRecord {
  exercise: string;
  exercise_title: string;
  reps: number;
  duration_sec: number;
}

export interface SessionState {
  running: boolean;
  exercise: string;
  source: SourceMode;
  reps: number;
  in_bottom: boolean;
  angle: number | null;
  down_angle: number;
  up_angle: number;
  status: SessionStatus;
  fps: number;
  elapsed_sec: number;
  error: string | null;
  history: SetRecord[];
}
