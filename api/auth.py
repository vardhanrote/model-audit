"""
Optional password protection for the API.

When MODELAUDIT_PASSWORD is set, the browser signs in once with
POST /api/auth/login and gets a session token. Every other /api route
then needs that token, sent as "Authorization: Bearer <token>".
Links opened in a new tab (the HTML report) cannot send headers, so
GET requests may pass it as ?token=<token> instead.

Tokens are signed with a key derived from the password, so changing
the password signs everyone out. Nothing is stored on the server.

When MODELAUDIT_PASSWORD is not set, every route stays open.
"""

import base64
import hashlib
import hmac
import threading
import time

from api import config


# Routes that never need a token.
PUBLIC_PATHS = {
    "/api/health",
    "/api/auth/status",
    "/api/auth/login",
}

# Failed logins allowed per client before it has to wait.
MAX_FAILED_LOGINS = 5
FAILED_LOGIN_WINDOW_SECONDS = 300


def _signing_key(password):

    return hashlib.sha256(
        b"modelaudit-session|" + password.encode("utf-8")
    ).digest()


def _signature(password, expires):

    digest = hmac.new(
        _signing_key(password),
        str(expires).encode("ascii"),
        hashlib.sha256,
    ).digest()

    return base64.urlsafe_b64encode(digest).decode("ascii").rstrip("=")


def check_password(candidate):
    """Constant-time comparison with the configured password."""

    password = config.app_password()

    if not password or not isinstance(candidate, str):
        return False

    return hmac.compare_digest(
        hashlib.sha256(candidate.encode("utf-8")).digest(),
        hashlib.sha256(password.encode("utf-8")).digest(),
    )


def create_token(now=None):
    """Returns (token, expires_at_unix_seconds)."""

    password = config.app_password()

    if not password:
        raise RuntimeError("No password is configured.")

    now = time.time() if now is None else now
    expires = int(now + config.session_hours() * 3600)

    return f"{expires}.{_signature(password, expires)}", expires


def verify_token(token, now=None):

    password = config.app_password()

    if not password or not token or "." not in token:
        return False

    expires_text, signature = token.split(".", 1)

    if not expires_text.isdigit():
        return False

    expires = int(expires_text)
    now = time.time() if now is None else now

    if expires <= now:
        return False

    return hmac.compare_digest(signature, _signature(password, expires))


def token_from_request(request):

    header = request.headers.get("authorization", "")

    if header.lower().startswith("bearer "):
        return header[7:].strip()

    if request.method == "GET":
        return request.query_params.get("token", "")

    return ""


def requires_token(request):
    """True when this request must carry a valid token."""

    if not config.auth_enabled():
        return False

    # CORS preflight requests never carry credentials.
    if request.method == "OPTIONS":
        return False

    path = request.url.path.rstrip("/") or "/"

    if not path.startswith("/api"):
        return False

    return path not in PUBLIC_PATHS


class LoginThrottle:
    """
    Counts failed logins per client address. After MAX_FAILED_LOGINS
    failures within the window, further attempts are refused until
    the oldest failure falls out of the window.
    """

    def __init__(
        self,
        limit=MAX_FAILED_LOGINS,
        window_seconds=FAILED_LOGIN_WINDOW_SECONDS,
    ):

        self.limit = limit
        self.window = window_seconds
        self.failures = {}
        self.lock = threading.Lock()

    def _recent(self, client, now):

        recent = [
            stamp
            for stamp in self.failures.get(client, [])
            if now - stamp < self.window
        ]

        if recent:
            self.failures[client] = recent
        else:
            self.failures.pop(client, None)

        return recent

    def retry_after(self, client, now=None):
        """Seconds the client must wait, or 0 when it may try."""

        now = time.time() if now is None else now

        with self.lock:

            recent = self._recent(client, now)

            if len(recent) < self.limit:
                return 0

            return max(1, int(self.window - (now - recent[0])) + 1)

    def record_failure(self, client, now=None):

        now = time.time() if now is None else now

        with self.lock:
            self._recent(client, now)
            self.failures.setdefault(client, []).append(now)

    def reset(self, client=None):

        with self.lock:
            if client is None:
                self.failures.clear()
            else:
                self.failures.pop(client, None)


login_throttle = LoginThrottle()
