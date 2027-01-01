import asyncio

from fastapi import APIRouter, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.responses import StreamingResponse

from backend.schemas.workout import (
    ActionResponse,
    ExerciseInfo,
    SessionState,
    StartSessionRequest,
)
from backend.services.exercises import list_exercises
from backend.services.session import workout_session

router = APIRouter()


@router.get("/api/exercises", response_model=list[ExerciseInfo])
async def get_exercises() -> list[ExerciseInfo]:
    return list_exercises()


@router.get("/api/session/state", response_model=SessionState)
async def get_session_state() -> SessionState:
    return workout_session.get_state()


@router.post("/api/session/start", response_model=ActionResponse)
async def start_session(payload: StartSessionRequest) -> ActionResponse:
    ok, error = await asyncio.to_thread(
        workout_session.start,
        payload.exercise,
        payload.source,
    )
    if not ok:
        raise HTTPException(status_code=400, detail=error or "Failed to start workout session.")
    return ActionResponse(ok=True)


@router.post("/api/session/stop", response_model=ActionResponse)
async def stop_session() -> ActionResponse:
    await asyncio.to_thread(workout_session.stop)
    return ActionResponse(ok=True)


@router.post("/api/session/reset", response_model=ActionResponse)
async def reset_session() -> ActionResponse:
    workout_session.reset()
    return ActionResponse(ok=True)


@router.get("/api/video/stream")
async def video_stream() -> StreamingResponse:
    async def frame_generator():
        last_id = -1
        try:
            while True:
                frame, frame_id, running = await asyncio.to_thread(
                    workout_session.wait_next_frame,
                    last_id,
                    0.5,
                )
                if not running:
                    break
                if frame is None or frame_id == last_id:
                    continue
                last_id = frame_id
                yield (
                    b"--frame\r\n"
                    b"Content-Type: image/jpeg\r\n"
                    + f"Content-Length: {len(frame)}\r\n\r\n".encode("ascii")
                    + frame
                    + b"\r\n"
                )
        except asyncio.CancelledError:
            return

    return StreamingResponse(
        frame_generator(),
        media_type="multipart/x-mixed-replace; boundary=frame",
        headers={
            "Cache-Control": "no-cache, private",
            "Pragma": "no-cache",
        },
    )


@router.websocket("/ws/state")
async def state_websocket(websocket: WebSocket):
    await websocket.accept()
    last_payload: str | None = None
    try:
        while True:
            payload = workout_session.get_state().model_dump_json()
            if payload != last_payload:
                await websocket.send_text(payload)
                last_payload = payload
            await asyncio.sleep(0.1)
    except (WebSocketDisconnect, RuntimeError):
        return
