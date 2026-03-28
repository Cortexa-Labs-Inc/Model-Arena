"""
WebSocket endpoint for real-time evaluation & leaderboard events.
All connected clients worldwide receive push updates instantly.
"""
from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.utils.broadcaster import manager

router = APIRouter(tags=["realtime"])


@router.websocket("/ws/events")
async def events(ws: WebSocket) -> None:
    """
    Connect to receive live events:
      - evaluation_started
      - evaluation_completed
      - evaluation_failed
      - leaderboard_updated
      - autoresearch_discovery
    """
    await manager.connect(ws)
    try:
        # Send welcome + current connection count
        await ws.send_json({
            "type": "connected",
            "data": {"active_connections": manager.connection_count},
        })
        # Keep alive — client can also send pings
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        await manager.disconnect(ws)
