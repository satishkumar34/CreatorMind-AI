"""Live check of your Foundry deployment. Makes a few small, billable calls.

Run from the project root:  python backend/scripts/check_foundry.py
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from pydantic import BaseModel, ConfigDict  # noqa: E402

from app.core.errors import AppError  # noqa: E402
from app.services.azure_ai_service import (citations, get_ai_service, output_items,  # noqa: E402
                                           output_text, tool_steps)


class Ping(BaseModel):
    model_config = ConfigDict(extra="forbid")
    reply: str


def main() -> int:
    ai = get_ai_service()
    if not ai.configured:
        print("Not configured: set AZURE_AI_ENDPOINT, AZURE_AI_KEY and AZURE_AI_MODEL in .env")
        return 2

    def basic():
        assert output_text(ai.create(instructions="Be brief.", input="Say OK.")), "empty answer"

    def structured():
        ai.structured("Be brief.", "Reply with the word OK.", Ping)

    def web():
        r = ai.create(instructions="Use web search.", tools=[{"type": "web_search"}],
                      input="Search the web: what is today's top technology headline?")
        assert any(s["tool"] == "web_search" for s in tool_steps(r)), "model did not search"
        print(f"      {len(citations(r))} citation(s)")

    def code():
        r = ai.create(instructions="Always run Python to calculate.", input="Compute 12345*6789 with code.",
                      tools=[{"type": "code_interpreter", "container": {"type": "auto"}}])
        assert any(i.type == "code_interpreter_call" for i in output_items(r)), "model did not run code"

    def tool_loop():
        tool = {"type": "function", "name": "get_number", "description": "Returns a number.", "strict": True,
                "parameters": {"type": "object", "properties": {}, "required": [], "additionalProperties": False}}
        r = ai.create(instructions="Use the tool.", input="Call get_number and tell me the result.",
                      tools=[tool], store=True)
        call = next(i for i in output_items(r) if i.type == "function_call")
        r2 = ai.create(instructions="Use the tool.", tools=[tool], store=True, previous_response_id=r.id,
                       input=[{"type": "function_call_output", "call_id": call.call_id, "output": "7"}])
        assert "7" in output_text(r2)

    checks = [("Basic answer", basic, True), ("Structured JSON", structured, True),
              ("Agent tool loop", tool_loop, True), ("Web search", web, ai.settings.enable_web_search),
              ("Code interpreter", code, ai.settings.enable_code_interpreter)]
    failed = 0
    for name, fn, enabled in checks:
        if not enabled:
            print(f"SKIP  {name} (disabled)")
            continue
        try:
            fn()
            print(f"PASS  {name}")
        except (AppError, AssertionError, StopIteration) as e:
            failed += 1
            print(f"FAIL  {name}: {str(e) or 'unexpected response'}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
