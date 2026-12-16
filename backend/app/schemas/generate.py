"""Request models (what the browser sends) and output models (what the model must return)."""
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from app.schemas.common import Category, Language, Platform, Tone

Topic = Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=1500)]
Short = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=200)]
Length = Literal["short", "medium", "long"]


class GenerateBase(BaseModel):
    model_config = ConfigDict(extra="forbid")
    topic: Topic
    language: Language = Language.English
    research: bool = False  # let the agent search the web before writing


class CaptionRequest(GenerateBase):
    platform: Platform
    category: Category
    tone: Tone = Tone.energetic
    length: Length = "medium"
    variations: int = Field(3, ge=1, le=6)
    avoid: list[Annotated[str, StringConstraints(max_length=3000)]] = Field(default_factory=list, max_length=12)


class HashtagRequest(GenerateBase):
    platform: Platform
    category: Category
    count: int = Field(20, ge=4, le=30)


class DescriptionRequest(GenerateBase):
    platform: Platform
    category: Category
    tone: Tone = Tone.casual
    length: Length = "medium"
    include_emojis: bool = True
    include_hashtags: bool = True


class TitleRequest(GenerateBase):
    format: Literal["instagram_reels", "facebook_reels", "youtube_shorts", "youtube_video"]
    tone: Tone = Tone.energetic
    variations: int = Field(6, ge=2, le=10)


class ScriptRequest(GenerateBase):
    category: Category
    duration: Literal[15, 30, 45, 60]
    tone: Tone = Tone.energetic
    audience: Short
    platform: Platform = Platform.instagram


class IdeasRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    niche: Short
    platform: Platform
    audience: Short
    content_format: Short
    language: Language = Language.English
    count: int = Field(5, ge=1, le=10)
    research: bool = False


class RepurposeRequest(GenerateBase):
    tone: Tone = Tone.energetic


# ---- model output ----
class Out(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Variation(Out):
    text: str = Field(min_length=1)
    style: str


class CaptionOut(Out):
    variations: list[Variation]
    hashtags: list[str]


class HashtagOut(Out):
    niche: list[str]
    broad: list[str]
    topic_specific: list[str]
    community: list[str]


class DescriptionOut(Out):
    introduction: str = Field(min_length=1)
    body: str = Field(min_length=1)
    keywords: list[str]
    call_to_action: str = Field(min_length=1)
    hashtags: list[str]


class TitleItem(Out):
    text: str = Field(min_length=1)
    angle: str


class TitleOut(Out):
    titles: list[TitleItem]


class Hook(Out):
    text: str = Field(min_length=1)
    seconds: int


class Scene(Out):
    start_second: int
    end_second: int
    visual: str
    voiceover: str
    on_screen_text: str


class ScriptOut(Out):
    hook: Hook
    scenes: list[Scene]
    closing: str = Field(min_length=1)
    call_to_action: str = Field(min_length=1)


class Idea(Out):
    title: str = Field(min_length=1)
    concept: str
    hook: str
    video_format: str
    suggested_duration: str
    caption_concept: str


class IdeasOut(Out):
    ideas: list[Idea]


class PlatformVersion(Out):
    title: str = Field(min_length=1)
    caption: str = Field(min_length=1)
    description: str
    cta: str
    hashtags: list[str]


class RepurposeOut(Out):
    instagram_reels: PlatformVersion
    facebook_reels: PlatformVersion
    youtube_shorts: PlatformVersion
