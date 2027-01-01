from pathlib import Path
import torch
from ultralytics import YOLO

CORE_DIR = Path(__file__).resolve().parent
PROJECT_DIR = CORE_DIR.parent


def get_device() -> str:
    if torch.cuda.is_available():
        return "0"
    if torch.backends.mps.is_available():
        return "mps"
    return "cpu"


def train_model():
    model = YOLO(CORE_DIR / "yolov8m-pose.pt")
    return model.train(
        data=str(PROJECT_DIR / "data/human_keypoint/data.yaml"),
        project=str(PROJECT_DIR / "runs/pose"),
        name="train",
        imgsz=640,
        epochs=150,
        patience=30,
        optimizer="auto",
        device=get_device(),
    )


if __name__ == "__main__":
    train_model()
