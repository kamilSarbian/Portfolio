from __future__ import annotations

from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from .errors import ApiError, ErrorCode

# Room for multipart boundaries and form fields on top of the file itself.
MULTIPART_OVERHEAD_BYTES = 64 * 1024
_TOO_LARGE_DETAIL = "File too large."


async def _discard_body(receive: Receive) -> None:
    while True:
        message = await receive()
        if message["type"] != "http.request" or not message.get("more_body", False):
            return


def _content_length(scope: Scope) -> int | None:
    for name, value in scope.get("headers", []):
        if name == b"content-length":
            try:
                return int(value)
            except ValueError:
                return None
    return None


class UploadSizeLimitMiddleware:
    """Reject oversized upload bodies before multipart parsing stores them.

    Starlette parses the whole multipart body into temporary files before an
    endpoint runs, so a size check inside the endpoint comes too late. This
    middleware rejects a declared ``Content-Length`` above the limit before any
    parsing and stops a streamed body as soon as it crosses the limit.

    A body only slightly over the limit is read and discarded (never stored or
    parsed) before the 413 is sent. Browsers that are still uploading often
    report a closed connection as a network error, so draining lets them show
    the "file too large" message. Larger declared bodies are rejected at once.
    """

    def __init__(
        self,
        app: ASGIApp,
        *,
        max_body_bytes: int,
        path_prefixes: tuple[str, ...],
        max_drain_bytes: int | None = None,
    ):
        self.app = app
        self.max_body_bytes = max_body_bytes
        self.path_prefixes = path_prefixes
        self.max_drain_bytes = 2 * max_body_bytes if max_drain_bytes is None else max_drain_bytes

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if (
            scope["type"] != "http"
            or scope.get("method") != "POST"
            or not scope["path"].startswith(self.path_prefixes)
        ):
            await self.app(scope, receive, send)
            return

        declared = _content_length(scope)
        if declared is not None and declared > self.max_body_bytes:
            if declared <= self.max_drain_bytes:
                await _discard_body(receive)
            response = JSONResponse(
                status_code=413,
                content={"error_code": ErrorCode.FILE_TOO_LARGE.value, "detail": _TOO_LARGE_DETAIL},
            )
            await response(scope, receive, send)
            return

        received = 0

        async def limited_receive() -> Message:
            nonlocal received
            message = await receive()
            if message["type"] == "http.request":
                received += len(message.get("body", b""))
                if received > self.max_body_bytes:
                    # FastAPI re-raises HTTPException subclasses raised while reading
                    # the body, so the standard error handler formats this response.
                    raise ApiError(
                        status_code=413,
                        error_code=ErrorCode.FILE_TOO_LARGE,
                        detail=_TOO_LARGE_DETAIL,
                    )
            return message

        await self.app(scope, limited_receive, send)
