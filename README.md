# Workout Checker

Real-time workout rep counter using **YOLO Pose** / **MediaPipe Pose**, **FastAPI**, and **React + TypeScript + Tailwind CSS**.

**Live Demo:** https://workout-checker-brown.vercel.app/

## Screenshots

### Squats Tracking
![Squats live tracking](docs/screenshots/squats.png)

### Push-ups Tracking & Completed Sets
![Push-ups live tracking](docs/screenshots/pushups.png)

### Workout Setup View
![Workout Checker home screen](docs/screenshots/home.png)

## Tech Stack

- **Backend (local YOLO mode):** FastAPI, Uvicorn, Pydantic v2, WebSockets, OpenCV, Ultralytics YOLO Pose
- **Frontend (standalone on Vercel):** React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide Icons, MediaPipe Pose Landmarker (`@mediapipe/tasks-vision`)

## Project Structure

```text
workout-checker/
├── backend/                     # FastAPI server (REST API, WebSocket, MJPEG stream)
│   ├── main.py                  # FastAPI entrypoint, CORS, static SPA serving
│   ├── config.py                # Paths, model settings, demo videos
│   ├── api/
│   │   └── routes.py            # REST endpoints, /api/video/stream, /ws/state
│   ├── schemas/
│   │   └── workout.py           # Pydantic v2 request/response schemas
│   └── services/
│       ├── pose.py              # Device selection (MPS/CUDA/CPU) and keypoint helpers
│       ├── exercises.py         # Exercise registry (squats, push-ups) and tracker
│       └── session.py           # Thread-safe camera/video inference session
├── frontend/                    # React + TypeScript + Tailwind CSS
│   └── src/
│       ├── api/workoutApi.ts    # REST API and WebSocket client
│       ├── pose/                # Browser-side MediaPipe pose engine and angle math
│       ├── hooks/               # useWorkoutSession (browser MediaPipe + FastAPI dual mode)
│       ├── components/          # Header, VideoStage, WorkoutPanel, DepthMeter, SetHistory
│       ├── types/workout.ts     # TypeScript types
│       └── utils/format.ts      # Pluralization and timer formatting
├── core/                        # YOLO training and standalone angle modules
│   ├── angles.py
│   ├── train.py
│   └── inference_modules/
│       ├── squat.py
│       └── push_ups.py
├── docs/
│   └── screenshots/             # README screenshots
├── img/                         # Sample images and test videos
├── data/                        # Training dataset
└── requirements.txt
```

## Running Locally

### Development Mode (Hot Reload)

1. Start the FastAPI backend:
   ```bash
   .venv/bin/uvicorn backend.main:app --reload --port 8000
   ```
2. In another terminal, start the Vite frontend:
   ```bash
   cd frontend && npm run dev
   ```
3. Open **http://localhost:5173** (Swagger API docs: **http://127.0.0.1:8000/docs**).

### Single-Command Mode (Production Build)

```bash
cd frontend && npm run build && cd ..
.venv/bin/uvicorn backend.main:app --port 8000
```
Open **http://127.0.0.1:8000** — FastAPI serves both the built React app and the API from a single port.
