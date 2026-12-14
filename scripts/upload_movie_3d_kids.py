#!/usr/bin/env python3
"""Upload 3D CGI animated episodes to @snshero configured for YouTube Kids (Made for Kids + English CC)."""

import argparse
import json
import os
import subprocess
from pathlib import Path

try:
    from PIL import Image, ImageDraw, ImageFont
    HAS_PIL = True
except ImportError:
    HAS_PIL = False

EXPECTED_CHANNEL_ID = "UCA6QmKiPstbiyBUHtnSMxyA"
TOKEN_PATH = Path("/Users/dayyoung/.gemini/config/snshero_youtube/token.json")
DEFAULT_FONT_PATH = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"


def get_youtube_client():
    """Authenticate and return YouTube Data API v3 client for @snshero."""
    import certifi
    from google.auth.transport.requests import Request
    from google.oauth2.credentials import Credentials
    from googleapiclient.discovery import build

    os.environ.setdefault("SSL_CERT_FILE", certifi.where())
    os.environ.setdefault("REQUESTS_CA_BUNDLE", certifi.where())

    if not TOKEN_PATH.exists():
        raise RuntimeError(f"YouTube OAuth token not found at {TOKEN_PATH}")
    data = json.loads(TOKEN_PATH.read_text(encoding="utf-8"))
    scopes = data.get("scopes") or []
    creds = Credentials.from_authorized_user_file(str(TOKEN_PATH), scopes or None)
    if creds.expired and creds.refresh_token:
        creds.refresh(Request())
        TOKEN_PATH.write_text(creds.to_json(), encoding="utf-8")
        os.chmod(TOKEN_PATH, 0o600)

    yt = build("youtube", "v3", credentials=creds, cache_discovery=False)
    ch_resp = yt.channels().list(part="snippet", mine=True).execute()
    items = ch_resp.get("items", [])
    if not items:
        raise RuntimeError("No YouTube channel found for authenticated account")
    ch_id = items[0]["id"]
    if ch_id != EXPECTED_CHANNEL_ID:
        raise RuntimeError(f"Channel mismatch: got {ch_id}, expected {EXPECTED_CHANNEL_ID}")
    return yt


def generate_kids_thumbnail(
    keyframe_path: str,
    out_thumb_path: str,
    badge_text: str,
    episode_label: str,
    subtitle_label: str,
    font_path: str = DEFAULT_FONT_PATH,
) -> str:
    """Create a 1280x720 (<1MB) JPEG thumbnail with subtle vignette and storybook title overlay."""
    img = Image.open(keyframe_path).convert("RGBA")
    img = img.resize((1280, 720), Image.Resampling.LANCZOS)

    overlay = Image.new("RGBA", img.size, (0, 0, 0, 0))
    draw_ov = ImageDraw.Draw(overlay)

    # Subtle top and bottom gradient vignettes for legible typography
    for y in range(210):
        alpha = int(145 * ((210 - y) / 210) ** 1.4)
        draw_ov.line([(0, y), (1280, y)], fill=(12, 16, 28, alpha))
    for y in range(470, 720):
        alpha = int(190 * ((y - 470) / 250) ** 1.3)
        draw_ov.line([(0, y), (1280, y)], fill=(10, 14, 24, alpha))

    img = Image.alpha_composite(img, overlay)
    draw = ImageDraw.Draw(img)

    font_badge = ImageFont.truetype(font_path, 34)
    font_ep = ImageFont.truetype(font_path, 48)
    font_sub = ImageFont.truetype(font_path, 36)

    # Top-left warm gold pill badge
    pad_x, pad_y = 22, 10
    bx, by = 48, 38
    bbox = draw.textbbox((0, 0), badge_text, font=font_badge)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    draw.rounded_rectangle(
        [bx, by, bx + tw + pad_x * 2, by + th + pad_y * 2 + 4],
        radius=16,
        fill=(245, 158, 11, 235),
        outline=(254, 243, 199, 255),
        width=3,
    )
    draw.text((bx + pad_x, by + pad_y - 2), badge_text, font=font_badge, fill=(24, 24, 27, 255))

    # Bottom storybook title with soft drop shadow
    tx, ty = 52, 548
    draw.text((tx + 3, ty + 3), episode_label, font=font_ep, fill=(0, 0, 0, 210))
    draw.text((tx, ty), episode_label, font=font_ep, fill=(254, 240, 138, 255))

    sy = 612
    draw.text((tx + 3, sy + 3), subtitle_label, font=font_sub, fill=(0, 0, 0, 210))
    draw.text((tx, sy), subtitle_label, font=font_sub, fill=(255, 255, 255, 255))

    os.makedirs(os.path.dirname(out_thumb_path), exist_ok=True)
    rgb = img.convert("RGB")
    rgb.save(out_thumb_path, format="JPEG", quality=92, optimize=True)
    return out_thumb_path


def ensure_kids_thumbnail(
    keyframe_path: str,
    out_thumb_path: str,
    badge_text: str,
    episode_label: str,
    subtitle_label: str,
    font_path: str = DEFAULT_FONT_PATH,
) -> str:
    """Create thumbnail using PIL in-process or via system python3 if PIL is absent in venv."""
    if HAS_PIL:
        return generate_kids_thumbnail(
            keyframe_path, out_thumb_path, badge_text, episode_label, subtitle_label, font_path
        )
    subprocess.run(
        [
            "python3",
            __file__,
            "--thumb-only",
            "--keyframe", keyframe_path,
            "--thumb-out", out_thumb_path,
            "--thumb-episode", episode_label,
            "--thumb-subtitle", subtitle_label,
        ],
        check=True,
    )
    return out_thumb_path


def upload_video_and_verify(args) -> dict:
    """Upload MP4, thumbnail, and English SRT, then read back API status."""
    from googleapiclient.errors import HttpError
    from googleapiclient.http import MediaFileUpload

    yt = get_youtube_client()

    thumb_path = ensure_kids_thumbnail(
        keyframe_path=args.keyframe,
        out_thumb_path=args.thumb_out,
        badge_text="SNSHero 3D · Kids Adventure",
        episode_label=args.thumb_episode,
        subtitle_label=args.thumb_subtitle,
    )
    thumb_size = os.path.getsize(thumb_path)
    print(f"Thumbnail ready: {thumb_path} ({thumb_size} bytes)")

    body = {
        "snippet": {
            "title": args.title,
            "description": args.description,
            "tags": args.tags,
            "categoryId": "1",
            "defaultLanguage": "en",
            "defaultAudioLanguage": "en",
        },
        "status": {
            "privacyStatus": "public",
            "selfDeclaredMadeForKids": True,
            "embeddable": True,
        },
    }

    media = MediaFileUpload(
        args.video,
        mimetype="video/mp4",
        chunksize=8 * 1024 * 1024,
        resumable=True,
    )
    req = yt.videos().insert(part="snippet,status", body=body, media_body=media)
    resp = None
    while resp is None:
        status, resp = req.next_chunk()
        if status:
            print(f"Uploading MP4... {int(status.progress() * 100)}%")

    video_id = resp["id"]
    print(f"Uploaded videoId={video_id}")

    thumb_set = False
    try:
        yt.thumbnails().set(
            videoId=video_id,
            media_body=MediaFileUpload(thumb_path, mimetype="image/jpeg"),
        ).execute()
        thumb_set = True
        print("Thumbnail set OK")
    except HttpError as e:
        print(f"Thumbnail set ERROR: {e}")

    caption_error = None
    if args.srt and os.path.exists(args.srt):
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
                media_body=MediaFileUpload(args.srt, mimetype="application/octet-stream"),
            ).execute()
            print("English SRT caption uploaded OK")
        except HttpError as e:
            caption_error = str(e)
            print(f"Caption upload ERROR: {e}")

    verify_v = yt.videos().list(part="snippet,status", id=video_id).execute()
    v_item = (verify_v.get("items") or [{}])[0]
    v_status = v_item.get("status", {})
    v_snippet = v_item.get("snippet", {})

    captions_list = []
    try:
        cap_resp = yt.captions().list(part="snippet", videoId=video_id).execute()
        for c in cap_resp.get("items", []):
            cs = c.get("snippet", {})
            captions_list.append(
                {
                    "id": c.get("id"),
                    "language": cs.get("language"),
                    "name": cs.get("name"),
                    "trackKind": cs.get("trackKind"),
                    "status": cs.get("status"),
                }
            )
    except HttpError as e:
        if not caption_error:
            caption_error = str(e)
        print(f"Captions list ERROR: {e}")

    receipt = {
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
        "thumbPath": thumb_path,
        "srtPath": args.srt,
        "captions": captions_list,
        "captionError": caption_error,
    }

    os.makedirs(os.path.dirname(args.receipt_out), exist_ok=True)
    with open(args.receipt_out, "w", encoding="utf-8") as f:
        json.dump(receipt, f, ensure_ascii=False, indent=2)
    print(f"Receipt saved -> {args.receipt_out}")
    print(json.dumps(receipt, ensure_ascii=False, indent=2))
    return receipt


def main():
    parser = argparse.ArgumentParser(description="Upload 3D movie episode to YouTube Kids.")
    parser.add_argument("--thumb-only", action="store_true")
    parser.add_argument("--video")
    parser.add_argument("--srt")
    parser.add_argument("--keyframe", required=True)
    parser.add_argument("--thumb-out", required=True)
    parser.add_argument("--thumb-episode", required=True)
    parser.add_argument("--thumb-subtitle", required=True)
    parser.add_argument("--title")
    parser.add_argument("--description")
    parser.add_argument("--tags", nargs="+")
    parser.add_argument("--receipt-out")
    args = parser.parse_args()

    if args.thumb_only:
        generate_kids_thumbnail(
            keyframe_path=args.keyframe,
            out_thumb_path=args.thumb_out,
            badge_text="SNSHero 3D · Kids Adventure",
            episode_label=args.thumb_episode,
            subtitle_label=args.thumb_subtitle,
        )
        return

    for req_field in ("video", "srt", "title", "description", "tags", "receipt_out"):
        if not getattr(args, req_field):
            parser.error(f"--{req_field.replace('_', '-')} is required unless --thumb-only is set")

    upload_video_and_verify(args)


if __name__ == "__main__":
    main()
