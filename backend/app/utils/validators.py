"""
Input validation utilities — SSRF protection, file type checks.
"""
import ipaddress
import socket
import urllib.parse
from pathlib import Path

from fastapi import HTTPException

# ── SSRF protection ─────────────────────────────────────────────────────────

_PRIVATE_NETWORKS = [
    ipaddress.ip_network("127.0.0.0/8"),      # loopback
    ipaddress.ip_network("10.0.0.0/8"),        # private
    ipaddress.ip_network("172.16.0.0/12"),     # private
    ipaddress.ip_network("192.168.0.0/16"),    # private
    ipaddress.ip_network("169.254.0.0/16"),    # link-local / AWS metadata
    ipaddress.ip_network("100.64.0.0/10"),     # shared address space
    ipaddress.ip_network("0.0.0.0/8"),         # this network
    ipaddress.ip_network("::1/128"),            # IPv6 loopback
    ipaddress.ip_network("fc00::/7"),           # IPv6 ULA
    ipaddress.ip_network("fe80::/10"),          # IPv6 link-local
]

_BLOCKED_HOSTNAMES = {
    "localhost", "localhost.localdomain",
    "metadata.google.internal",               # GCP metadata
    "instance-data",                          # EC2 alternate
}


def validate_external_url(url: str, field: str = "url") -> str:
    """
    Ensure a URL is safe to send HTTP requests to.
    Raises HTTPException 422 if the URL would allow SSRF.
    Returns the validated URL string.
    """
    try:
        parsed = urllib.parse.urlparse(url)
    except Exception:
        raise HTTPException(status_code=422, detail=f"{field}: malformed URL")

    if parsed.scheme not in ("http", "https"):
        raise HTTPException(
            status_code=422,
            detail=f"{field}: only http/https URLs are allowed (got '{parsed.scheme}')",
        )

    hostname = parsed.hostname
    if not hostname:
        raise HTTPException(status_code=422, detail=f"{field}: URL must include a hostname")

    if hostname.lower() in _BLOCKED_HOSTNAMES:
        raise HTTPException(status_code=422, detail=f"{field}: URL points to a blocked host")

    # Resolve hostname → check all returned IPs
    try:
        infos = socket.getaddrinfo(hostname, None)
    except socket.gaierror:
        raise HTTPException(status_code=422, detail=f"{field}: cannot resolve hostname '{hostname}'")

    for info in infos:
        raw_ip = info[4][0]
        try:
            addr = ipaddress.ip_address(raw_ip)
        except ValueError:
            continue
        for network in _PRIVATE_NETWORKS:
            if addr in network:
                raise HTTPException(
                    status_code=422,
                    detail=f"{field}: URL resolves to a private/reserved IP address — not allowed",
                )

    return url


# ── File type validation ─────────────────────────────────────────────────────

# Magic bytes for allowed model formats
_MAGIC = {
    b"PK\x03\x04":     "zip-based",   # .pt, .pth (PyTorch saves as zip)
    b"PK\x05\x06":     "zip-based",
    b"\x80\x02":       "pickle-v2",   # .pkl, .joblib (pickle protocol 2)
    b"\x80\x03":       "pickle-v3",
    b"\x80\x04":       "pickle-v4",
    b"\x80\x05":       "pickle-v5",
    b"\x89HDF":        "hdf5",        # .h5
    b"\x08":           "protobuf",    # .onnx (protocol buffer)
}

ALLOWED_MODEL_EXTENSIONS = {".pt", ".pth", ".pkl", ".h5", ".onnx", ".joblib"}


def validate_model_file(filename: str, data: bytes) -> None:
    """
    Validate uploaded model file by extension AND magic bytes.
    Raises HTTPException 400 if the file looks wrong.
    """
    suffix = Path(filename).suffix.lower()
    if suffix not in ALLOWED_MODEL_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"File type '{suffix}' not allowed. Accepted: {', '.join(sorted(ALLOWED_MODEL_EXTENSIONS))}",
        )

    if not data:
        raise HTTPException(status_code=400, detail="Uploaded file is empty")

    # Check magic bytes match a known model format
    matched = any(data[:len(magic)] == magic for magic in _MAGIC)
    if not matched:
        raise HTTPException(
            status_code=400,
            detail="File header does not match any supported model format. "
                   "Ensure you are uploading a real model file.",
        )


ALLOWED_DATASET_EXTENSIONS = {".csv", ".json", ".jsonl", ".npz", ".zip"}


def validate_dataset_file(filename: str, data: bytes) -> None:
    """Validate uploaded dataset file by extension."""
    suffix = Path(filename).suffix.lower()
    if suffix not in ALLOWED_DATASET_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Dataset type '{suffix}' not allowed. Accepted: {', '.join(sorted(ALLOWED_DATASET_EXTENSIONS))}",
        )
    if not data:
        raise HTTPException(status_code=400, detail="Uploaded dataset is empty")
