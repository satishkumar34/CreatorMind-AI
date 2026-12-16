"""Agentic generation pipeline: research (optional web search) -> write -> self-check -> revise."""
import logging
import re

from app.core.errors import AppError
from app.prompts.templates import RESEARCH_PROMPT, SYSTEM_PROMPT, build_prompt
from app.schemas import generate as g
from app.services.azure_ai_service import OllamaAIService

log = logging.getLogger("creatormind.generate")

OUTPUTS = {"caption": g.CaptionOut, "hashtags": g.HashtagOut, "description": g.DescriptionOut,
           "title": g.TitleOut, "script": g.ScriptOut, "ideas": g.IdeasOut, "repurpose": g.RepurposeOut}
BANNED = re.compile(r"guarantee[ds]?\s+(to\s+)?(go(ing)?\s+)?(viral|views|engagement|reach|followers)", re.I)


def clean_tags(tags: list[str], seen: set[str]) -> list[str]:
    out = []
    for raw in tags:
        word = "".join(raw.split()).lstrip("#").rstrip(".,;")
        key = word.lower()
        if word and key not in seen and key not in ("trending", "viral"):
            seen.add(key)
            out.append("#" + word)
    return out


def tidy(kind: str, params: dict, out) -> None:
    """Deterministic clean-up that needs no model call."""
    if kind == "caption":
        out.hashtags = clean_tags(out.hashtags, set())
        out.variations = out.variations[: params["variations"]]
    elif kind == "hashtags":
        seen: set[str] = set()
        left = params["count"]
        for name in ("niche", "broad", "topic_specific", "community"):
            tags = clean_tags(getattr(out, name), seen)[: max(left, 0)]
            left -= len(tags)
            setattr(out, name, tags)
    elif kind == "description":
        out.hashtags = clean_tags(out.hashtags, set()) if params["include_hashtags"] else []
    elif kind == "title":
        out.titles = out.titles[: params["variations"]]
    elif kind == "ideas":
        out.ideas = out.ideas[: params["count"]]
    elif kind == "repurpose":
        for v in (out.instagram_reels, out.facebook_reels, out.youtube_shorts):
            v.hashtags = clean_tags(v.hashtags, set())


def check(kind: str, params: dict, out) -> list[str]:
    problems: list[str] = []

    def unique(items: list[str], what: str) -> None:
        if len({i.strip().lower() for i in items}) != len(items):
            problems.append(f"Some {what} are duplicates.")

    def count(items: list, wanted: int, what: str) -> None:
        if len(items) < wanted:
            problems.append(f"Expected {wanted} {what}, got {len(items)}.")

    if kind == "caption":
        texts = [v.text for v in out.variations]
        count(texts, params["variations"], "captions")
        unique(texts, "captions")
        if {t.strip().lower() for t in texts} & {a.strip().lower() for a in params["avoid"]}:
            problems.append("A caption repeats one the user already has.")
    elif kind == "hashtags":
        total = sum(len(getattr(out, n)) for n in ("niche", "broad", "topic_specific", "community"))
        if total < params["count"]:
            problems.append(f"Expected {params['count']} unique hashtags, got {total}.")
    elif kind == "title":
        count(out.titles, params["variations"], "titles")
        unique([t.text for t in out.titles], "titles")
        if params["format"].startswith("youtube") and any(len(t.text) > 100 for t in out.titles):
            problems.append("A YouTube title is longer than 100 characters.")
    elif kind == "script":
        duration, at = params["duration"], 0
        for s in out.scenes:
            if s.start_second != at or s.end_second <= s.start_second:
                problems.append("Scene times must run from 0 with no gaps or overlaps.")
                break
            at = s.end_second
        if not out.scenes or out.scenes[-1].end_second != duration:
            problems.append(f"The last scene must end at second {duration}.")
        words = sum(len(s.voiceover.split()) for s in out.scenes)
        if words > duration * 2.8:
            problems.append(f"Voiceover has {words} words, too many for {duration} seconds.")
    elif kind == "ideas":
        count(out.ideas, params["count"], "ideas")
        unique([i.title for i in out.ideas], "idea titles")
    elif kind == "repurpose":
        versions = (out.instagram_reels, out.facebook_reels, out.youtube_shorts)
        unique([v.caption for v in versions], "platform captions")
        unique([v.description for v in versions], "platform descriptions")
        if len(out.youtube_shorts.title) > 100:
            problems.append("The YouTube title is longer than 100 characters.")
    if BANNED.search(out.model_dump_json()):
        problems.append("Remove any promise of virality, views or engagement.")
    return problems


def _empty(out) -> bool:
    data = out.model_dump()
    lists = [v for v in data.values() if isinstance(v, list)]
    if "variations" in data or "titles" in data or "ideas" in data or "scenes" in data:
        return not (data.get("variations") or data.get("titles") or data.get("ideas") or data.get("scenes"))
    if "niche" in data:
        return not any(lists)
    return False


def generate(ai: OllamaAIService, kind: str, params: dict) -> dict:
    steps: list[dict] = []
    warnings: list[str] = []
    sources: list[dict] = []
    notes = ""
    if params.get("research"):
        warnings.append("Live web research is not available in local Ollama mode. The result uses the model's existing knowledge.")

    prompt = build_prompt(kind, params, notes)
    out = ai.structured(SYSTEM_PROMPT, prompt, OUTPUTS[kind])
    steps.append({"tool": "write", "label": "Wrote a draft"})
    tidy(kind, params, out)
    problems = check(kind, params, out)
    if problems:
        steps.append({"tool": "check", "label": "Self-check: " + " ".join(problems) + " Revising."})
        revision = (f"{prompt}\n\nYour previous draft:\n{out.model_dump_json()}\n\nFix these problems and "
                    "return the full corrected result:\n- " + "\n- ".join(problems))
        out = ai.structured(SYSTEM_PROMPT, revision, OUTPUTS[kind])
        tidy(kind, params, out)
        problems = check(kind, params, out)
        warnings += problems
    if _empty(out) or BANNED.search(out.model_dump_json()):
        raise AppError("The AI could not produce a usable result. Please try again.", 502, "ai_invalid_output")
    steps.append({"tool": "check", "label": "Checked the result" if not problems else "Some checks still fail"})
    return {"data": out.model_dump(), "sources": sources, "steps": steps, "warnings": warnings}
