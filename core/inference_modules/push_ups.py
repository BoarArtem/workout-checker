from pathlib import Path
from ultralytics import YOLO
import cv2
from ..angles import get_line_angle
import torch
import numpy as np

CORE_DIR = Path(__file__).resolve().parent
BASE_DIR = Path(__file__).resolve().parents[2]

video_path = BASE_DIR / "img" / "4964650-hd_1920_1080_25fps.mp4"

MIN_CONF = 0.5
SQUAT_DOWN_ANGLE = 10.0
SQUAT_UP_ANGLE = 60.0


def get_device() -> str:
    if torch.cuda.is_available():
        return '0'
    if torch.backends.mps.is_available():
        return 'mps'
    return 'cpu'

def resolve_model_path(model_path: str | Path) -> str:
    path = Path(model_path)
    if path.exists():
        return str(path)
    local_path = CORE_DIR / path
    if local_path.exists():
        return str(local_path)
    return str(model_path)


def is_valid_point(point: np.ndarray, min_conf: float = MIN_CONF) -> bool:
    x, y, conf = point
    return conf >= min_conf and not (x == 0.0 and y == 0.0)


def get_main_person_keypoints(result) -> np.ndarray | None:
    boxes = result.boxes
    kp = result.keypoints
    if boxes is None or len(boxes) == 0 or kp is None or kp.data.shape[1] != 17:
        return None

    xywh = boxes.xywh.cpu().numpy()
    main_idx = int(np.argmax(xywh[:, 2] * xywh[:, 3]))
    return kp.data[main_idx].cpu().numpy()

def get_thigh_angle(person: np.ndarray, min_conf: float = MIN_CONF) -> float | None:
    angles = []
    for shoulder_idx, elbow_idx in ((5, 7), (6, 8)):
        shoulder, elbow = person[shoulder_idx], person[elbow_idx]
        if is_valid_point(shoulder, min_conf) and is_valid_point(elbow, min_conf):
            angle = get_line_angle(shoulder, elbow)
            if angle is not None:
                angles.append(angle)

    if not angles:
        return None
    return float(sum(angles) / len(angles))

def video_inference(model_path: str | Path, source: int | str = 0):
    model = YOLO(resolve_model_path(model_path))
    device = get_device()
    cap = cv2.VideoCapture(source)

    push_ups = 0
    in_push_up = False

    while cap.isOpened():
        ret, frame = cap.read()
        if not ret:
            break

        outputs = model(frame, device=device, verbose=False)
        res = outputs[0]
        annotated = res.plot(boxes=False, labels=False)

        person = get_main_person_keypoints(res)
        thigh_angle = get_thigh_angle(person) if person is not None else None

        if thigh_angle is not None:
            if not in_push_up and thigh_angle <= SQUAT_DOWN_ANGLE:
                in_push_up = True
            elif in_push_up and thigh_angle >= SQUAT_UP_ANGLE:
                push_ups += 1
                in_push_up = False

        angle_text = f"{thigh_angle:.0f} deg" if thigh_angle is not None else "--"
        cv2.putText(
            annotated,
            f"Push ups: {push_ups} | Thigh: {angle_text}",
            (20, 40),
            cv2.FONT_HERSHEY_SIMPLEX,
            1.0,
            (0, 255, 0),
            2,
        )

        cv2.imshow("Video inference", annotated)

        if cv2.waitKey(1) & 0xFF == ord("q"):
            break

    cap.release()
    cv2.destroyAllWindows()


def realtime_inference(model_path: str | Path):
    video_inference(model_path, source=0)


if __name__ == "__main__":
    # realtime_inference("yolov8m-pose.pt")
    video_inference("yolov8m-pose.pt", video_path)
