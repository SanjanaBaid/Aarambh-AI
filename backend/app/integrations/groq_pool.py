import threading
import time

from groq import (
    APIConnectionError,
    APIStatusError,
    AuthenticationError,
    Groq,
    InternalServerError,
    RateLimitError,
)

from app.core.config import settings


class AllKeysFailedError(Exception):
    """Raised when no Groq key could serve the request."""


class GroqKeyPool:
    """Round-robin over several Groq keys; a failing key is benched and the next one takes over."""

    def __init__(
        self,
        keys: list[str],
        default_model: str,
        rate_limit_cooldown: int = 60,
        error_cooldown: int = 15,
        auth_cooldown: int = 3600,
    ):
        self._keys = list(keys)
        self._model = default_model
        self._blocked_until = {k: 0.0 for k in self._keys}
        self._next = 0
        self._lock = threading.Lock()
        self._rate_limit_cooldown = rate_limit_cooldown
        self._error_cooldown = error_cooldown
        self._auth_cooldown = auth_cooldown

    def _candidates(self) -> list[str]:
        """Keys in round-robin order, skipping ones that are cooling down."""
        with self._lock:
            n = len(self._keys)
            if n == 0:
                return []
            order = [self._keys[(self._next + i) % n] for i in range(n)]
            self._next = (self._next + 1) % n
            now = time.time()
            return [k for k in order if self._blocked_until[k] <= now]

    def _block(self, key: str, seconds: int) -> None:
        with self._lock:
            self._blocked_until[key] = time.time() + seconds

    def chat(self, messages: list[dict], model: str | None = None, **kwargs) -> str:
        if not self._keys:
            raise AllKeysFailedError("No Groq API keys configured. Set GROQ_API_KEYS in .env")

        candidates = self._candidates()
        if not candidates:
            raise AllKeysFailedError("All Groq keys are cooling down. Try again shortly.")

        last_error: Exception | None = None
        for key in candidates:
            try:
                client = Groq(api_key=key, max_retries=0, timeout=30)
                resp = client.chat.completions.create(
                    model=model or self._model, messages=messages, **kwargs
                )
                return resp.choices[0].message.content or ""
            except RateLimitError as e:
                self._block(key, self._rate_limit_cooldown)
                last_error = e
            except AuthenticationError as e:
                self._block(key, self._auth_cooldown)
                last_error = e
            except (APIConnectionError, InternalServerError) as e:
                self._block(key, self._error_cooldown)
                last_error = e
            except APIStatusError:
                # e.g. bad request or unknown model: the key is not the problem
                raise

        raise AllKeysFailedError(f"All Groq keys failed. Last error: {last_error}")

    def status(self) -> list[dict]:
        now = time.time()
        out = []
        with self._lock:
            for k in self._keys:
                masked = f"{k[:4]}...{k[-4:]}" if len(k) > 8 else "****"
                wait = max(0, int(self._blocked_until[k] - now))
                out.append(
                    {
                        "key": masked,
                        "state": "ready" if wait == 0 else "cooling_down",
                        "retry_in_seconds": wait,
                    }
                )
        return out


groq_pool = GroqKeyPool(settings.groq_key_list, settings.groq_model)