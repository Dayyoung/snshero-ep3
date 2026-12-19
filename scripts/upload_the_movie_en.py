#!/usr/bin/env python3
"""Upload SNSHero: The Movie (Full 1080p English Feature) to @snshero (General YouTube, madeForKids=false)."""

import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from upload_movie_3d_kids import EXPECTED_CHANNEL_ID, get_youtube_client

OUT_DIR = Path("/Users/dayyoung/project/snshero/output/movie_3d/the_movie_en")
VIDEO_PATH = OUT_DIR / "SNSHero_The_Movie_EP01_EP40_Full_EN_1080p.mp4"
SRT_PATH = OUT_DIR / "SNSHero_The_Movie_EP01_EP40_Full_EN_1080p.srt"
THUMB_PATH = OUT_DIR / "thumb_snshero_the_movie_en.jpg"
CHAPTERS_PATH = OUT_DIR / "chapters_en.txt"
RECEIPT_PATH = OUT_DIR / "youtube_upload_receipt.json"

TITLE = "SNSHero: The Movie | Complete 3D Animated Fantasy Film (Episodes 1–40 Full)"

TAGS = [
    "SNSHero",
    "SNSHero The Movie",
    "Kadan's Journey",
    "3D animated movie",
    "full fantasy movie",
    "3D CGI animation",
    "fantasy adventure film",
    "full movie English",
    "animated feature film",
    "Nordic fantasy animation",
    "indie 3D film",
    "complete saga",
    "SNSHero.com",
]


def build_description() -> str:
    chapters = CHAPTERS_PATH.read_text(encoding="utf-8").strip() if CHAPTERS_PATH.exists() else ""
    header = (
        "Watch the complete 40-episode 3D animated fantasy saga of SNSHero: Kadan's Journey, "
        "edited into one seamless full-length theatrical feature film with character introductions, "
        "seamless scene transitions, original game OST, and a journey flashback finale.\n\n"
        "Play the game & read the original web novel: https://snshero.com\n"
        "Individual 40-Episode Playlist: https://www.youtube.com/playlist?list=PLbYpxr8w4nVM\n\n"
        "SYNOPSIS\n"
        "Born beneath a winter blizzard in Elwin Village, young Kadan is raised in the frozen Northern Wildlands "
        "by six sworn masters. Together with Silia of Whisperwind Isle and Ignis of the White Flame, he journeys "
        "across Mist Lake, the Eastern Sea, and Lighthaven to shatter Chancellor Lucian's Nine Shadows Codex "
        "and bring spring back to the realm.\n\n"
        "MAIN CHARACTERS\n"
        "• Kadan — The Northern Shield\n"
        "• Silia — Princess of Whisperwind Isle\n"
        "• Ignis — Heir of the White Flame\n"
        "• Aleksandar & Elwin — Guardians of Elwin Village\n"
        "• Valian — Paladin of the Arcane Spear\n"
        "• Hercul & The Six Masters — Keepers of the Ancient Oath\n"
        "• Grandmaster Leonar — Master of the Jade Staff\n"
        "• Chancellor Lucian — Lord of the Nine Shadows\n\n"
        "CHAPTERS\n"
    )
    footer = (
        "\n\nCREDITS & LICENSE\n"
        "Presented & Produced by SNSHero.com (https://snshero.com)\n"
        "Original Story, Characters, 3D Animation & Soundtrack Licensed by SNSHero.com\n"
        "English Closed Captions (CC) available.\n\n"
        "#SNSHero #SNSHeroTheMovie #3DAnimation #FantasyMovie #FullMovie #AnimatedFilm"
    )
    desc = f"{header}{chapters}{footer}"
    if len(desc) > 4950:
        # Trim tags or synopsis slightly if ever needed, never cut chapters
        desc = desc[:4940]
    return desc


def main():
    from googleapiclient.errors import HttpError
    from googleapiclient.http import MediaFileUpload

    for p in (VIDEO_PATH, SRT_PATH, THUMB_PATH, CHAPTERS_PATH):
        if not p.exists():
            raise FileNotFoundError(f"Required upload asset missing: {p}")

    yt = get_youtube_client()
    description = build_description()
    print(f"Title ({len(TITLE)} chars): {TITLE}")
    print(f"Description length: {len(description)} chars")
    print(f"Video size: {VIDEO_PATH.stat().st_size / (1024**3):.2f} GB")

    body = {
        "snippet": {
            "title": TITLE,
            "description": description,
            "tags": TAGS,
            "categoryId": "1",
            "defaultLanguage": "en",
            "defaultAudioLanguage": "en",
        },
        "status": {
            "privacyStatus": "public",
            "selfDeclaredMadeForKids": False,
            "embeddable": True,
        },
    }

    media = MediaFileUpload(
        str(VIDEO_PATH),
        mimetype="video/mp4",
        chunksize=16 * 1024 * 1024,
        resumable=True,
    )
    req = yt.videos().insert(part="snippet,status", body=body, media_body=media)
    resp = None
    last_pct = -1
    while resp is None:
        status, resp = req.next_chunk()
        if status:
            pct = int(status.progress() * 100)
            if pct != last_pct and (pct % 5 == 0 or pct >= 99):
                print(f"Uploading MP4... {pct}%")
                last_pct = pct

    video_id = resp["id"]
    print(f"UPLOADED VIDEO -> https://www.youtube.com/watch?v={video_id}")

    thumb_set = False
    thumb_err = None
    try:
        yt.thumbnails().set(
            videoId=video_id,
            media_body=MediaFileUpload(str(THUMB_PATH), mimetype="image/jpeg"),
        ).execute()
        thumb_set = True
        print("Thumbnail set OK")
    except HttpError as e:
        thumb_err = str(e)
        print(f"Thumbnail set ERROR: {e}")

    caption_err = None
    try:
        yt.captions().insert(
            part="snippet",
            body={
                "snippet": {
                    "videoId": video_id,
                    "language": "en",
                    "name": "English",
                    "isDraft": False,
                }
            },
            media_body=MediaFileUpload(str(SRT_PATH), mimetype="application/octet-stream"),
        ).execute()
        print("English SRT caption uploaded OK")
    except HttpError as e:
        caption_err = str(e)
        print(f"Caption upload ERROR: {e}")

    # Verify readback
    verify_v = yt.videos().list(part="snippet,status", id=video_id).execute()
    v_item = (verify_v.get("items") or [{}])[0]
    v_status = v_item.get("status", {})
    v_snippet = v_item.get("snippet", {})

    captions_list = []
    try:
        cap_resp = yt.captions().list(part="snippet", videoId=video_id).execute()
        for c in cap_resp.get("items", []):
            cs = c.get("snippet", {})
            captions_list.append({
                "id": c.get("id"),
                "language": cs.get("language"),
                "name": cs.get("name"),
                "trackKind": cs.get("trackKind"),
                "status": cs.get("status"),
            })
    except HttpError as e:
        if not caption_err:
            caption_err = str(e)

    receipt = {
        "channelId": EXPECTED_CHANNEL_ID,
        "videoId": video_id,
        "url": f"https://www.youtube.com/watch?v={video_id}",
        "title": v_snippet.get("title"),
        "categoryId": v_snippet.get("categoryId"),
        "defaultLanguage": v_snippet.get("defaultLanguage"),
        "defaultAudioLanguage": v_snippet.get("defaultAudioLanguage"),
        "privacyStatus": v_status.get("privacyStatus"),
        "madeForKids": v_status.get("madeForKids"),
        "selfDeclaredMadeForKids": v_status.get("selfDeclaredMadeForKids"),
        "thumbnailSet": thumb_set,
        "thumbnailError": thumb_err,
        "thumbPath": str(THUMB_PATH),
        "srtPath": str(SRT_PATH),
        "captions": captions_list,
        "captionError": caption_err,
    }
    RECEIPT_PATH.write_text(json.dumps(receipt, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Receipt saved -> {RECEIPT_PATH}")
    print(json.dumps(receipt, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
