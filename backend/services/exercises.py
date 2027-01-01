from dataclasses import dataclass
from typing import Callable

import numpy as np

from backend.config import resolve_demo_video
from backend.schemas.workout import ExerciseCues, ExerciseInfo, SessionStatus
from backend.services.pose import get_main_person_keypoints
from core.inference_modules import push_ups, squat


@dataclass
class TrackerState:
    reps: int = 0
    in_bottom: bool = False
    angle: float | None = None
    status: SessionStatus = "idle"


@dataclass(frozen=True)
class ExerciseDefinition:
    id: str
    title: str
    words: tuple[str, str]
    setup_tip: str
    depth_label: str
    scale_start: str
    scale_end: str
    down_angle: float
    up_angle: float
    top_ref: float
    bottom_ref: float
    min_conf: float
    angle_fn: Callable[[np.ndarray, float], float | None] | None
    cues: ExerciseCues
    available: bool = True

    def to_schema(self) -> ExerciseInfo:
        return ExerciseInfo(
            id=self.id,
            title=self.title,
            words=self.words,
            setup_tip=self.setup_tip,
            depth_label=self.depth_label,
            scale_start=self.scale_start,
            scale_end=self.scale_end,
            down_angle=self.down_angle,
            up_angle=self.up_angle,
            top_ref=self.top_ref,
            bottom_ref=self.bottom_ref,
            available=self.available,
            has_demo=resolve_demo_video(self.id) is not None,
            cues=self.cues,
        )


EXERCISES: dict[str, ExerciseDefinition] = {
    "squats": ExerciseDefinition(
        id="squats",
        title="Squats",
        words=("squat", "squats"),
        setup_tip="Step back a couple of paces and angle yourself slightly to the side so your hips and knees stay visible.",
        depth_label="Squat depth",
        scale_start="Standing",
        scale_end="Bottom",
        down_angle=squat.SQUAT_DOWN_ANGLE,
        up_angle=squat.SQUAT_UP_ANGLE,
        top_ref=85.0,
        bottom_ref=40.0,
        min_conf=squat.MIN_CONF,
        angle_fn=squat.get_thigh_angle,
        cues=ExerciseCues(
            idle="Press Start when you're ready",
            loading="Preparing camera…",
            no_person="Step into frame so your legs are visible",
            up="Lower down smoothly",
            down="Good depth — drive back up",
        ),
    ),
    "push_ups": ExerciseDefinition(
        id="push_ups",
        title="Push-ups",
        words=("push-up", "push-ups"),
        setup_tip="Place the camera to the side near floor level so your shoulders and elbows stay in view.",
        depth_label="Push-up depth",
        scale_start="Top",
        scale_end="Bottom",
        down_angle=push_ups.SQUAT_DOWN_ANGLE,
        up_angle=push_ups.SQUAT_UP_ANGLE,
        top_ref=75.0,
        bottom_ref=10.0,
        min_conf=push_ups.MIN_CONF,
        angle_fn=push_ups.get_thigh_angle,
        cues=ExerciseCues(
            idle="Press Start when you're ready",
            loading="Preparing camera…",
            no_person="Get into plank position with your arms in view",
            up="Lower your chest toward the floor",
            down="Great depth — press back up",
        ),
    ),
    "lunges": ExerciseDefinition(
        id="lunges",
        title="Lunges",
        words=("lunge", "lunges"),
        setup_tip="Coming soon.",
        depth_label="Lunge depth",
        scale_start="Standing",
        scale_end="Bottom",
        down_angle=45.0,
        up_angle=70.0,
        top_ref=85.0,
        bottom_ref=40.0,
        min_conf=0.5,
        angle_fn=None,
        available=False,
        cues=ExerciseCues(
            idle="Coming soon",
            loading="",
            no_person="",
            up="",
            down="",
        ),
    ),
}


class AngleExerciseTracker:
    def __init__(self, definition: ExerciseDefinition):
        self.definition = definition
        self.state = TrackerState()

    def reset(self):
        self.state = TrackerState()

    def update(self, result) -> TrackerState:
        if self.definition.angle_fn is None:
            return self.state

        person = get_main_person_keypoints(result)
        angle = (
            self.definition.angle_fn(person, self.definition.min_conf)
            if person is not None
            else None
        )

        if angle is None:
            self.state.angle = None
            self.state.status = "no_person"
            return self.state

        self.state.angle = round(angle, 1)

        if not self.state.in_bottom and angle <= self.definition.down_angle:
            self.state.in_bottom = True
            self.state.status = "down"
        elif self.state.in_bottom and angle >= self.definition.up_angle:
            self.state.reps += 1
            self.state.in_bottom = False
            self.state.status = "up"
        else:
            self.state.status = "down" if self.state.in_bottom else "up"

        return self.state


def list_exercises() -> list[ExerciseInfo]:
    return [ex.to_schema() for ex in EXERCISES.values()]


def get_exercise(exercise_id: str) -> ExerciseDefinition | None:
    ex = EXERCISES.get(exercise_id)
    if ex is None or not ex.available:
        return None
    return ex
