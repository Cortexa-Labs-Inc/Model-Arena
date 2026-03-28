"""
Redis pub/sub broadcaster.
Celery workers publish events → FastAPI WS manager subscribes and fans out to all clients.
"""
import asyncio
import json
import logging
from typing import Any

import redis.asyncio as aioredis

from app.config import settings

logger = logging.getLogger(__name__)

CHANNEL = "arena:events"


class ConnectionManager:
    """Manages all active WebSocket connections."""

    def __init__(self) -> None:
        self._connections: set = set()
        self._lock = asyncio.Lock()

    async def connect(self, ws) -> None:
        await ws.accept()
        async with self._lock:
            self._connections.add(ws)

    async def disconnect(self, ws) -> None:
        async with self._lock:
            self._connections.discard(ws)

    async def broadcast(self, event: dict) -> None:
        payload = json.dumps(event)
        dead = set()
        async with self._lock:
            connections = set(self._connections)
        for ws in connections:
            try:
                await ws.send_text(payload)
            except Exception:
                dead.add(ws)
        if dead:
            async with self._lock:
                self._connections -= dead

    @property
    def connection_count(self) -> int:
        return len(self._connections)


manager = ConnectionManager()


async def redis_listener() -> None:
    """
    Background coroutine: subscribe to Redis channel and fan out to WS clients.
    Start this in FastAPI lifespan.
    """
    r = aioredis.from_url(settings.redis_url, decode_responses=True)
    pubsub = r.pubsub()
    await pubsub.subscribe(CHANNEL)
    logger.info("Redis broadcaster subscribed to %s", CHANNEL)
    try:
        async for message in pubsub.listen():
            if message["type"] == "message":
                try:
                    event = json.loads(message["data"])
                    await manager.broadcast(event)
                except Exception as exc:
                    logger.warning("Broadcast error: %s", exc)
    finally:
        await pubsub.unsubscribe(CHANNEL)
        await r.aclose()


def publish_event(event: dict[str, Any]) -> None:
    """
    Synchronous publish — called from Celery workers.
    Uses a sync Redis client.
    """
    import redis as sync_redis
    r = sync_redis.from_url(settings.redis_url, decode_responses=True)
    try:
        r.publish(CHANNEL, json.dumps(event))
    finally:
        r.close()
