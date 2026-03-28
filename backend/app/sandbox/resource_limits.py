"""
Apply resource limits to the current process (call in subprocess preexec_fn).
Uses the `resource` module — available on POSIX systems (Linux, macOS).
"""
import platform
import resource

from app.config import settings


def apply_limits() -> None:
    """Call this inside a subprocess before running untrusted code."""
    memory_bytes = settings.evaluation_memory_limit_mb * 1024 * 1024
    cpu_seconds = settings.evaluation_timeout_seconds

    try:
        # Virtual memory limit
        resource.setrlimit(resource.RLIMIT_AS, (memory_bytes, memory_bytes))
    except (ValueError, resource.error):
        pass  # May fail on macOS; enforced via wall-clock timeout instead

    try:
        # CPU time limit
        resource.setrlimit(resource.RLIMIT_CPU, (cpu_seconds, cpu_seconds))
    except (ValueError, resource.error):
        pass

    if platform.system() == "Linux":
        try:
            # Prevent forking new processes
            resource.setrlimit(resource.RLIMIT_NPROC, (0, 0))
        except (ValueError, resource.error):
            pass
