from pathlib import Path

import numpy as np
import torch

from backend.config import CORE_DIR, MODELS_DIR


def get_device() -> str:
    if torch.cuda.is_available():
        return "0"
    if torch.backends.mps.is_available():
        return "mps"
    return "cpu"


def resolve_model_path(model_path: str | Path) -> str:
    path = Path(model_path)
    for candidate in (path, MODELS_DIR / path, CORE_DIR / path):
        if candidate.exists():
            return str(candidate)
    return str(model_path)


def get_main_person_keypoints(result) -> np.ndarray | None:
    boxes = result.boxes
    kp = result.keypoints
    if boxes is None or len(boxes) == 0 or kp is None or kp.data.shape[1] != 17:
        return None

    xywh = boxes.xywh.cpu().numpy()
    main_idx = int(np.argmax(xywh[:, 2] * xywh[:, 3]))
    return kp.data[main_idx].cpu().numpy()
