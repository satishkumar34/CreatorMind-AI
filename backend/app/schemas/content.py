import json
from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

from app.schemas.common import ContentType

PlatformAny = Annotated[str, StringConstraints(pattern=r"^(instagram|facebook|youtube|multi)$")]
Topic = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


def _bounded(v: dict | None) -> dict | None:
    if v is not None and len(json.dumps(v)) > 60_000:
        raise ValueError("Content is too large to save.")
    return v


class ContentSave(BaseModel):
    content_type: ContentType
    platform: PlatformAny
    category: str = Field("", max_length=30)
    topic: Topic
    input_parameters: dict = Field(default_factory=dict)
    generated_output: dict
    _size = field_validator("input_parameters", "generated_output")(_bounded)


class ContentUpdate(BaseModel):
    topic: Topic | None = None
    platform: PlatformAny | None = None
    generated_output: dict | None = None
    _size = field_validator("generated_output")(_bounded)


class ContentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    content_type: str
    platform: str
    category: str
    topic: str
    input_parameters: dict
    generated_output: dict
    is_saved: bool
    created_at: datetime
    updated_at: datetime
