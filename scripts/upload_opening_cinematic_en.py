#!/usr/bin/env python3
"""Upload SNSHero Official English 3D CGI Opening Cinematic to @snshero (public, general audience)."""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from upload_movie_3d_kids import EXPECTED_CHANNEL_ID, get_youtube_client

OUT_DIR = Path("/Users/dayyoung/project/snshero/output/movie_3d/opening_cinematic_en")
VIDEO_PATH = OUT_DIR / "SNSHero_Opening_Cinematic_EN_1080p.mp4"
SRT_PATH = OUT_DIR / "SNSHero_Opening_Cinematic_EN_1080p.srt"
THUMB_PATH = OUT_DIR / "thumb_opening_cinematic_en.jpg"
RECEIPT_PATH = OUT_DIR / "youtube_upload_receipt.json"

TITLE = "SNSHero \u2014 Official 3D CGI Opening Cinematic | Play Free at SNSHero.com"

TAGS = [
    "SNSHero",
    "SNSHero opening cinematic",
    "3D animated cinematic",
    "fantasy RPG trailer",
    "free browser game",
    "card battle game",
    "Kadan's Journey",
    "Nordic fantasy animation",
    "3D CGI animation",
    "play free online",
    "SNSHero.com",
]

DESCRIPTION = (
    "\u25b6 Play Free Now (No Download Required): https://snshero.com\n\n"
    "When the Nine Shadows stole the warmth of the north, one northern shield rose beneath the blizzard. "
    "Join Kadan, Silia and Ignis in the official opening cinematic of SNSHero: Kadan's Journey \u2014 a free "
    "fantasy RPG & card-battle adventure that runs right in your browser.\n\n"
    "WHAT'S INSIDE\n"
    "\u2022 Snow-covered Elwin Village at twilight\n"
    "\u2022 Chancellor Lucian and the Nine Shadows\n"
    "\u2022 Kadan, Silia of the Wind and Ignis of the White Flame\n"
    "\u2022 A clash of starlight and shadow \u2014 and the dawn that follows\n\n"
    "Watch the full 40-episode saga: https://www.youtube.com/playlist?list=PLbYpxr8w4nVM\n\n"
    "CREDITS\n"
    "Produced by SNSHero.com \u00b7 Original story, characters, 3D animation and soundtrack by SNSHero.com\n"
    "English closed captions (CC) available.\n\n"
    "#SNSHero #OpeningCinematic #FantasyRPG #3DAnimation #PlayFree"
)


def main():
    from googleapiclient.errors import HttpError
    from googleapiclient.http import MediaFileUpload

    for p in (VIDEO_PATH, SRT_PATH, THUMB_PATH):
        if not p.exists():
            raise FileNotFoundError(f"Required upload asset missing: {p}")

    yt = get_youtube_client()
    body = {
        "snippet": {
            "title": TITLE,
            "description": DESCRIPTION,
            "tags": TAGS,
            "categoryId": "20",
            "defaultLanguage": "en",
            "defaultAudioLanguage": "en",
        },
        "status": {
            "privacyStatus": "public",
            "selfDeclaredMadeForKids": False,
            "embeddable": True,
        },
    }
    media = MediaFileUpload(str(VIDEO_PATH), mimetype="video/mp4", chunksize=8 * 1024 * 1024, resumable=True)
    req = yt.videos().insert(part="snippet,status", body=body, media_body=media)
    resp, last = None, -1
    while resp is None:
        status, resp = req.next_chunk()
        if status:
            pct = int(status.progress() * 100)
            if pct != last and pct % 10 == 0:
                print(f"Uploading MP4... {pct}%")
                last = pct
    video_id = resp["id"]
    print(f"UPLOADED VIDEO -> https://www.youtube.com/watch?v={video_id}")

    thumb_set, thumb_err = False, None
    try:
        yt.thumbnails().set(videoId=video_id, media_body=MediaFileUpload(str(THUMB_PATH), mimetype="image/jpeg")).execute()
        thumb_set = True
    except HttpError as e:
        thumb_err = str(e)
        print(f"Thumbnail ERROR: {e}")

    caption_err = None
    try:
        yt.captions().insert(
            part="snippet",
            body={"snippet": {"videoId": video_id, "language": "en", "name": "English", "isDraft": False}},
            media_body=MediaFileUpload(str(SRT_PATH), mimetype="application/octet-stream"),
        ).execute()
    except HttpError as e:
        caption_err = str(e)
        print(f"Caption ERROR: {e}")

    v = (yt.videos().list(part="snippet,status", id=video_id).execute().get("items") or [{}])[0]
    sn, st = v.get("snippet", {}), v.get("status", {})
    captions = []
    try:
        for c in yt.captions().list(part="snippet", videoId=video_id).execute().get("items", []):
            cs = c.get("snippet", {})
            captions.append({"id": c.get("id"), "language": cs.get("language"), "name": cs.get("name"),
                             "trackKind": cs.get("trackKind"), "status": cs.get("status")})
    except HttpError as e:
        caption_err = caption_err or str(e)

    receipt = {
        "channelId": EXPECTED_CHANNEL_ID,
        "videoId": video_id,
        "url": f"https://www.youtube.com/watch?v={video_id}",
        "title": sn.get("title"),
        "categoryId": sn.get("categoryId"),
        "defaultLanguage": sn.get("defaultLanguage"),
        "defaultAudioLanguage": sn.get("defaultAudioLanguage"),
        "privacyStatus": st.get("privacyStatus"),
        "madeForKids": st.get("madeForKids"),
        "selfDeclaredMadeForKids": st.get("selfDeclaredMadeForKids"),
        "thumbnailSet": thumb_set,
        "thumbnailError": thumb_err,
        "captions": captions,
        "captionError": caption_err,
    }
    RECEIPT_PATH.write_text(json.dumps(receipt, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(receipt, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
