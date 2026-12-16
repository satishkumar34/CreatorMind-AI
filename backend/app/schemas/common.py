from enum import StrEnum


class Platform(StrEnum):
    instagram = "instagram"
    facebook = "facebook"
    youtube = "youtube"


class ContentType(StrEnum):
    caption = "caption"
    hashtags = "hashtags"
    description = "description"
    title = "title"
    script = "script"
    ideas = "ideas"
    repurpose = "repurpose"
    note = "note"


Category = StrEnum("Category", {c: c for c in [
    "Dance", "Fashion", "Travel", "Gaming", "Lifestyle", "Comedy", "Education", "Technology",
    "Food", "AI Animation", "Events", "Entertainment"]})
Tone = StrEnum("Tone", {t: t for t in [
    "professional", "funny", "emotional", "energetic", "inspirational", "casual", "stylish",
    "storytelling"]})
Language = StrEnum("Language", {l: l for l in [
    "English", "Hindi", "Hinglish", "Punjabi", "Tamil", "Telugu", "Bengali", "Marathi",
    "Gujarati", "Kannada", "Malayalam", "Urdu", "Spanish", "French", "German", "Portuguese",
    "Arabic"]})
