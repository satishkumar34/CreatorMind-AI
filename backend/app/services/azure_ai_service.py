"""Ollama-backed local AI service. Keeps the service interface used by the app."""
import json
import logging
from typing import TypeVar

from openai import OpenAI
from pydantic import BaseModel, ValidationError

from app.core.config import Settings, get_settings
from app.core.errors import AppError

log = logging.getLogger("creatormind.ai")
T = TypeVar("T", bound=BaseModel)


class OllamaAIService:
    def __init__(self, settings: Settings, client=None):
        self.settings = settings
        self._client = client

    @property
    def configured(self) -> bool:
        return bool(self.settings.ollama_model and self.settings.ollama_base_url)

    @property
    def client(self):
        if not self.configured:
            raise AppError("Ollama is not configured. Set OLLAMA_BASE_URL and OLLAMA_MODEL in .env.", 503,
                           "ai_not_configured")
        if self._client is None:
            self._client = OpenAI(base_url=self.settings.ollama_base_url.rstrip("/") + "/v1",
                                  api_key="ollama", timeout=self.settings.ollama_timeout_seconds,
                                  max_retries=1)
        return self._client

    def _chat(self, messages: list[dict], tools: list[dict] | None = None, response_format=None):
        try:
            args = {"model": self.settings.ollama_model, "messages": messages,
                    "temperature": self.settings.ollama_temperature}
            if tools:
                args["tools"] = tools
            if response_format:
                args["response_format"] = response_format
            return self.client.chat.completions.create(**args)
        except Exception as exc:
            log.exception("Ollama request failed")
            if exc.__class__.__name__ in ("APIConnectionError", "ConnectError"):
                raise AppError("Cannot connect to Ollama. Make sure Ollama is running on this computer.",
                               502, "ai_unreachable") from exc
            if exc.__class__.__name__ == "APITimeoutError":
                raise AppError("Ollama took too long to respond. Try a smaller prompt or model.",
                               504, "ai_timeout") from exc
            raise AppError("Ollama could not complete the request. Check the model name and Ollama server.",
                           502, "ai_error") from exc

    def complete(self, *, instructions: str, messages: list[dict], tools: list[dict] | None = None):
        conversation = [{"role": "system", "content": instructions}, *messages]
        return self._chat(conversation, tools=tools)

    def structured(self, instructions: str, prompt: str, model: type[T]) -> T:
        schema = model.model_json_schema()
        messages = [
            {"role": "system", "content": instructions + "\nReturn only valid JSON matching the requested schema. Do not use markdown fences."},
            {"role": "user", "content": prompt + "\n\nOutput JSON schema:\n" + json.dumps(schema, ensure_ascii=False)},
        ]
        for attempt in range(2):
            response = self._chat(messages, response_format={"type": "json_object"})
            text = (response.choices[0].message.content or "").strip()
            try:
                return model.model_validate(json.loads(text))
            except (json.JSONDecodeError, ValidationError) as exc:
                log.warning("Invalid Ollama JSON output on attempt %s: %s", attempt + 1, type(exc).__name__)
                messages.append({"role": "assistant", "content": text})
                messages.append({"role": "user", "content": "Return corrected JSON only. Follow the schema exactly."})
        raise AppError("The local model returned invalid structured output twice. Try again or use a larger model.",
                       502, "ai_invalid_output")


_service: OllamaAIService | None = None

def get_ai_service() -> OllamaAIService:
    global _service
    if _service is None:
        _service = OllamaAIService(get_settings())
    return _service
