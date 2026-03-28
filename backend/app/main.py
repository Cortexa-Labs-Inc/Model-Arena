import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
from starlette.middleware.base import BaseHTTPMiddleware

from app.config import settings
from app.database import engine
from app.models import *  # noqa: F401,F403
from app.routers import auth, attacks, evaluations, leaderboard, models
from app.routers import ws as ws_router
from app.utils.broadcaster import redis_listener

logger = logging.getLogger(__name__)


# ── Rate limiter (shared across routers via app.state) ───────────────────────

limiter = Limiter(key_func=get_remote_address, default_limits=["200/minute"])


# ── Security headers middleware ───────────────────────────────────────────────

class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"]  = "nosniff"
        response.headers["X-Frame-Options"]          = "DENY"
        response.headers["X-XSS-Protection"]         = "1; mode=block"
        response.headers["Referrer-Policy"]           = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"]        = "geolocation=(), microphone=(), camera=()"
        # Only send HSTS in production (when behind HTTPS)
        if request.url.scheme == "https":
            response.headers["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains"
        return response


# ── App lifecycle ─────────────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Warn loudly if running with the default dev secret key
    if settings.secret_key == "dev-secret-key-change-in-production":
        logger.warning(
            "⚠️  SECRET_KEY is set to the default dev value. "
            "Set a strong random SECRET_KEY in production."
        )
    task = asyncio.create_task(redis_listener())
    yield
    task.cancel()
    await engine.dispose()


# ── App ───────────────────────────────────────────────────────────────────────

app = FastAPI(
    title="Model Arena API",
    description="Adversarial robustness benchmarking platform",
    version="0.2.0",
    lifespan=lifespan,
    # Hide docs in production — set DOCS_URL=None via env if desired
)

# Rate limiter
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# Security headers
app.add_middleware(SecurityHeadersMiddleware)

# CORS — only allow configured origins, specific methods/headers
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)

# Routers
PREFIX = "/api/v1"
app.include_router(auth.router,        prefix=PREFIX)
app.include_router(models.router,      prefix=PREFIX)
app.include_router(attacks.router,     prefix=PREFIX)
app.include_router(evaluations.router, prefix=PREFIX)
app.include_router(leaderboard.router, prefix=PREFIX)
app.include_router(ws_router.router)   # WebSocket at /ws/events


@app.get("/health")
async def health():
    from app.utils.broadcaster import manager
    return {"status": "ok", "connections": manager.connection_count}
