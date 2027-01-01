import threading
import time

import cv2
from ultralytics import YOLO

from backend.config import DEFAULT_MODEL, JPEG_QUALITY, resolve_demo_video
from backend.schemas.workout import SessionState, SessionStatus, SetRecord, SourceMode
from backend.services.exercises import AngleExerciseTracker, EXERCISES, get_exercise
from backend.services.pose import get_device, resolve_model_path


class WorkoutSession:
    def __init__(self, model_path: str = DEFAULT_MODEL):
        self.model_path = resolve_model_path(model_path)
        self.device = get_device()
        self._model: YOLO | None = None

        self._lock = threading.Lock()
        self._frame_cond = threading.Condition(self._lock)
        self._latest_jpeg: bytes | None = None
        self._frame_id: int = 0
        self._state_version: int = 0

        self._exercise_id: str = "squats"
        self._source_mode: SourceMode = "camera"
        self._tracker = AngleExerciseTracker(EXERCISES["squats"])
        self._running: bool = False
        self._status: SessionStatus = "idle"
        self._fps: float = 0.0
        self._started_at: float | None = None
        self._error: str | None = None
        self._history: list[SetRecord] = []

        self._stop_event = threading.Event()
        self._thread: threading.Thread | None = None

    def _ensure_model(self) -> YOLO:
        if self._model is None:
            self._model = YOLO(self.model_path)
        return self._model

    def start(self, exercise_id: str = "squats", source_mode: SourceMode = "camera") -> tuple[bool, str | None]:
        definition = get_exercise(exercise_id)
        if definition is None:
            return False, f"Exercise '{exercise_id}' is not available."

        if source_mode == "demo":
            demo = resolve_demo_video(exercise_id)
            if demo is None:
                return False, "No demo video found for this exercise."
            source: int | str = str(demo)
        else:
            source = 0

        self.stop()

        with self._lock:
            self._exercise_id = exercise_id
            self._source_mode = source_mode
            self._tracker = AngleExerciseTracker(definition)
            self._latest_jpeg = None
            self._frame_id = 0
            self._error = None
            self._fps = 0.0
            self._started_at = time.monotonic()
            self._status = "loading"
            self._running = True
            self._state_version += 1
            self._stop_event.clear()
            self._frame_cond.notify_all()

        self._thread = threading.Thread(
            target=self._run_loop,
            args=(source,),
            daemon=True,
        )
        self._thread.start()
        return True, None

    def stop(self):
        self._stop_event.set()
        if self._thread is not None and self._thread.is_alive():
            self._thread.join(timeout=3.0)
        self._thread = None

        with self._lock:
            if self._tracker.state.reps > 0 and self._started_at is not None:
                duration = max(1, int(time.monotonic() - self._started_at))
                self._history.insert(
                    0,
                    SetRecord(
                        exercise=self._exercise_id,
                        exercise_title=self._tracker.definition.title,
                        reps=self._tracker.state.reps,
                        duration_sec=duration,
                    ),
                )
                self._history = self._history[:8]

            self._running = False
            self._status = "idle"
            self._fps = 0.0
            self._started_at = None
            self._state_version += 1
            self._frame_cond.notify_all()

    def reset(self):
        with self._lock:
            self._tracker.reset()
            if self._running:
                self._started_at = time.monotonic()
            self._state_version += 1
            self._frame_cond.notify_all()

    def get_state(self) -> SessionState:
        with self._lock:
            st = self._tracker.state
            elapsed = (
                int(time.monotonic() - self._started_at)
                if self._running and self._started_at is not None
                else 0
            )
            status: SessionStatus = (
                self._status if self._status in {"idle", "loading"} else st.status
            )
            return SessionState(
                running=self._running,
                exercise=self._exercise_id,
                source=self._source_mode,
                reps=st.reps,
                in_bottom=st.in_bottom,
                angle=st.angle,
                down_angle=self._tracker.definition.down_angle,
                up_angle=self._tracker.definition.up_angle,
                status=status,
                fps=round(self._fps, 1),
                elapsed_sec=elapsed,
                error=self._error,
                history=list(self._history),
            )

    def wait_next_frame(self, last_frame_id: int, timeout: float = 0.5) -> tuple[bytes | None, int, bool]:
        deadline = time.monotonic() + timeout
        with self._frame_cond:
            while self._running and self._frame_id == last_frame_id:
                remaining = deadline - time.monotonic()
                if remaining <= 0:
                    break
                self._frame_cond.wait(timeout=remaining)
            return self._latest_jpeg, self._frame_id, self._running

    def _run_loop(self, source: int | str):
        cap = None
        try:
            model = self._ensure_model()
            cap = cv2.VideoCapture(source)
            if not cap.isOpened():
                with self._lock:
                    self._error = (
                        "Could not open the camera. Check camera permissions in macOS System Settings."
                        if source == 0
                        else "Could not open the demo video file."
                    )
                    self._running = False
                    self._status = "idle"
                    self._started_at = None
                    self._state_version += 1
                    self._frame_cond.notify_all()
                return

            with self._lock:
                self._status = "no_person"
                self._state_version += 1
                self._frame_cond.notify_all()

            prev_time = time.perf_counter()

            while not self._stop_event.is_set():
                ret, frame = cap.read()
                if not ret:
                    if source != 0:
                        cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                        continue
                    break

                if source == 0:
                    frame = cv2.flip(frame, 1)

                res = model(frame, device=self.device, verbose=False)[0]
                annotated = res.plot(boxes=False, labels=False)

                now = time.perf_counter()
                dt = max(now - prev_time, 1e-6)
                prev_time = now
                inst_fps = 1.0 / dt

                ok, buf = cv2.imencode(
                    ".jpg",
                    annotated,
                    [int(cv2.IMWRITE_JPEG_QUALITY), JPEG_QUALITY],
                )
                with self._lock:
                    self._tracker.update(res)
                    self._status = self._tracker.state.status
                    self._fps = inst_fps if self._fps == 0.0 else (0.8 * self._fps + 0.2 * inst_fps)
                    self._state_version += 1
                    if ok:
                        self._latest_jpeg = buf.tobytes()
                        self._frame_id += 1
                        self._frame_cond.notify_all()
        except Exception as exc:
            with self._lock:
                self._error = f"Inference error: {exc}"
        finally:
            if cap is not None:
                cap.release()
            with self._lock:
                self._running = False
                self._status = "idle"
                self._started_at = None
                self._state_version += 1
                self._frame_cond.notify_all()


workout_session = WorkoutSession()
