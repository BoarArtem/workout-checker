from pathlib import Path

PROJECT_DIR = Path(__file__).resolve().parent.parent
CORE_DIR = PROJECT_DIR / "core"
MODELS_DIR = CORE_DIR / "inference_modules"
IMG_DIR = PROJECT_DIR / "img"
FRONTEND_DIST_DIR = PROJECT_DIR / "frontend" / "dist"

DEFAULT_MODEL = "yolov8m-pose.pt"
JPEG_QUALITY = 80

CORS_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:8000",
    "http://127.0.0.1:8000",
]

DEMO_VIDEOS: dict[str, list[Path]] = {
    "squats": [
        IMG_DIR / "4921641-hd_1066_1920_25fps.mp4",
        IMG_DIR / "16668315_1080_1920_30fps.mp4",
    ],
    "push_ups": [
        IMG_DIR / "4964650-hd_1920_1080_25fps.mp4",
    ],
}


def resolve_demo_video(exercise_id: str) -> Path | None:
    for candidate in DEMO_VIDEOS.get(exercise_id, []):
        if candidate.exists():
            return candidate
    return None
