from typing import Literal

from pydantic import BaseModel, Field

SourceMode = Literal["camera", "demo"]
SessionStatus = Literal["idle", "loading", "no_person", "up", "down"]


class ExerciseCues(BaseModel):
    idle: str
    loading: str
    no_person: str
    up: str
    down: str


class ExerciseInfo(BaseModel):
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
    available: bool = True
    has_demo: bool = False
    cues: ExerciseCues


class StartSessionRequest(BaseModel):
    exercise: str = Field(default="squats", description="Exercise identifier")
    source: SourceMode = Field(default="camera", description="Video source: camera or demo")


class SetRecord(BaseModel):
    exercise: str
    exercise_title: str
    reps: int
    duration_sec: int


class SessionState(BaseModel):
    running: bool
    exercise: str
    source: SourceMode
    reps: int
    in_bottom: bool
    angle: float | None
    down_angle: float
    up_angle: float
    status: SessionStatus
    fps: float
    elapsed_sec: int
    error: str | None = None
    history: list[SetRecord] = Field(default_factory=list)


class ActionResponse(BaseModel):
    ok: bool
    error: str | None = None
