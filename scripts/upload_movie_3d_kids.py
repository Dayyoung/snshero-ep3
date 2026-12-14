#!/usr/bin/env python3
"""Upload 3D CGI animated episodes to @snshero configured for YouTube Kids (Made for Kids + English CC)."""

import argparse
import json
import os
import subprocess
from pathlib import Path

try:
    from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont
    HAS_PIL = True
except ImportError:
    HAS_PIL = False

EXPECTED_CHANNEL_ID = "UCA6QmKiPstbiyBUHtnSMxyA"
TOKEN_PATH = Path("/Users/dayyoung/.gemini/config/snshero_youtube/token.json")
DEFAULT_FONT_PATH = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"
OFFICIAL_LOGO_PATH = "/Users/dayyoung/project/snshero/public/hs-assets/brand/logo-en.webp"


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
    logo_path: str = OFFICIAL_LOGO_PATH,
) -> str:
    """Create a vibrant 1280x720 (<1MB) JPEG thumbnail with official SNSHero logo and high-CTR title framing."""
    base = Image.open(keyframe_path).convert("RGB").resize((1280, 720), Image.Resampling.LANCZOS)
    base = ImageEnhance.Color(base).enhance(1.14)
    base = ImageEnhance.Contrast(base).enhance(1.08)
    base = ImageEnhance.Sharpness(base).enhance(1.12)
    img = base.convert("RGBA")

    overlay = Image.new("RGBA", img.size, (0, 0, 0, 0))
    draw_ov = ImageDraw.Draw(overlay)

    # Top and bottom dark gradients so logo, episode badge, and bold hook text pop
    for y in range(210):
        alpha = int(150 * ((210 - y) / 210) ** 1.35)
        draw_ov.line([(0, y), (1280, y)], fill=(8, 12, 22, alpha))
    for y in range(430, 720):
        alpha = int(225 * ((y - 430) / 290) ** 1.2)
        draw_ov.line([(0, y), (1280, y)], fill=(8, 12, 22, alpha))

    img = Image.alpha_composite(img, overlay)

    # Always composite official SNSHero emblem logo at top-left (width=320px) with blurred drop shadow
    if os.path.exists(logo_path):
        logo = Image.open(logo_path).convert("RGBA")
        target_w = 320
        target_h = int(round(logo.height * (target_w / logo.width)))
        logo = logo.resize((target_w, target_h), Image.Resampling.LANCZOS)

        alpha_mask = logo.split()[3]
        shadow = Image.new("RGBA", logo.size, (0, 0, 0, 0))
        shadow.paste((0, 0, 0, 185), (0, 0), alpha_mask)
        shadow = shadow.filter(ImageFilter.GaussianBlur(5))
        img.alpha_composite(shadow, (42, 30))
        img.alpha_composite(logo, (38, 26))

    draw = ImageDraw.Draw(img)

    # Top-right golden-amber episode ribbon pill
    font_ep = ImageFont.truetype(font_path, 38)
    ep_text = episode_label.strip().upper()
    ep_bbox = draw.textbbox((0, 0), ep_text, font=font_ep)
    ep_w = ep_bbox[2] - ep_bbox[0]
    ep_h = ep_bbox[3] - ep_bbox[1]
    pad_x, pad_y = 26, 12
    px2 = 1240
    px1 = px2 - (ep_w + pad_x * 2)
    py1 = 36
    py2 = py1 + ep_h + pad_y * 2 + 4

    draw.rounded_rectangle([px1 + 4, py1 + 5, px2 + 4, py2 + 5], radius=16, fill=(0, 0, 0, 150))
    draw.rounded_rectangle(
        [px1, py1, px2, py2],
        radius=16,
        fill=(245, 158, 11, 245),
        outline=(255, 255, 255, 255),
        width=3,
    )
    draw.text((px1 + pad_x, py1 + pad_y - 2), ep_text, font=font_ep, fill=(20, 16, 12, 255))

    # Bottom small golden tag pill ("3D KIDS ADVENTURE") + accent bar + large bold stroked title
    font_tag = ImageFont.truetype(font_path, 24)
    tag_text = "3D KIDS ADVENTURE"
    tx = 46
    tag_y = 530
    tb = draw.textbbox((0, 0), tag_text, font=font_tag)
    draw.rounded_rectangle(
        [tx, tag_y, tx + (tb[2] - tb[0]) + 28, tag_y + (tb[3] - tb[1]) + 14],
        radius=8,
        fill=(254, 240, 138, 240),
    )
    draw.text((tx + 14, tag_y + 5), tag_text, font=font_tag, fill=(24, 20, 14, 255))

    # Dynamic font sizing so subtitle always fits cleanly inside 1188px width
    sub_text = subtitle_label.strip()
    title_size = 56
    font_sub = ImageFont.truetype(font_path, title_size)
    while title_size > 34:
        sb = draw.textbbox((0, 0), sub_text, font=font_sub)
        if (sb[2] - sb[0]) <= 1175:
            break
        title_size -= 2
        font_sub = ImageFont.truetype(font_path, title_size)

    sy = 582
    draw.rounded_rectangle([tx, sy + 6, tx + 10, sy + title_size + 4], radius=4, fill=(245, 158, 11, 255))
    draw.text(
        (tx + 24, sy),
        sub_text,
        font=font_sub,
        fill=(255, 255, 255, 255),
        stroke_width=5,
        stroke_fill=(10, 14, 24, 255),
    )

    # Bottom gold accent bar
    draw.rectangle([0, 712, 1280, 720], fill=(245, 158, 11, 255))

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


def update_thumbnail_only(args) -> None:
    """Regenerate thumbnail with SNSHero logo and set it on an existing YouTube video."""
    from googleapiclient.http import MediaFileUpload

    yt = get_youtube_client()
    thumb_path = ensure_kids_thumbnail(
        keyframe_path=args.keyframe,
        out_thumb_path=args.thumb_out,
        badge_text="SNSHero 3D · Kids Adventure",
        episode_label=args.thumb_episode,
        subtitle_label=args.thumb_subtitle,
    )
    yt.thumbnails().set(
        videoId=args.video_id,
        media_body=MediaFileUpload(thumb_path, mimetype="image/jpeg"),
    ).execute()
    print(f"Updated thumbnail for videoId={args.video_id} -> {thumb_path} ({os.path.getsize(thumb_path)} bytes)")

    if args.receipt_out and os.path.exists(args.receipt_out):
        receipt = json.loads(Path(args.receipt_out).read_text(encoding="utf-8"))
        receipt["thumbnailSet"] = True
        receipt["thumbPath"] = thumb_path
        receipt["thumbLogoIncluded"] = True
        Path(args.receipt_out).write_text(json.dumps(receipt, ensure_ascii=False, indent=2), encoding="utf-8")


def unlist_video(video_id: str) -> None:
    """Set a superseded YouTube video's privacyStatus to unlisted."""
    yt = get_youtube_client()
    resp = yt.videos().list(part="status", id=video_id).execute()
    items = resp.get("items", [])
    if not items:
        raise RuntimeError(f"Video not found: {video_id}")
    status = items[0].get("status", {})
    body = {
        "id": video_id,
        "status": {
            "privacyStatus": "unlisted",
            "selfDeclaredMadeForKids": bool(status.get("selfDeclaredMadeForKids", True)),
            "embeddable": bool(status.get("embeddable", True)),
        },
    }
    upd = yt.videos().update(part="status", body=body).execute()
    print(f"Unlisted videoId={video_id} -> privacyStatus={upd.get('status', {}).get('privacyStatus')}")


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
        "thumbLogoIncluded": os.path.exists(OFFICIAL_LOGO_PATH),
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
    parser.add_argument("--update-thumb-only", action="store_true")
    parser.add_argument("--unlist-video-id")
    parser.add_argument("--video-id")
    parser.add_argument("--video")
    parser.add_argument("--srt")
    parser.add_argument("--keyframe")
    parser.add_argument("--thumb-out")
    parser.add_argument("--thumb-episode")
    parser.add_argument("--thumb-subtitle")
    parser.add_argument("--title")
    parser.add_argument("--description")
    parser.add_argument("--tags", nargs="+")
    parser.add_argument("--receipt-out")
    args = parser.parse_args()

    if args.unlist_video_id:
        unlist_video(args.unlist_video_id)
        return

    if args.thumb_only:
        for req_field in ("keyframe", "thumb_out", "thumb_episode", "thumb_subtitle"):
            if not getattr(args, req_field):
                parser.error(f"--{req_field.replace('_', '-')} is required for --thumb-only")
        generate_kids_thumbnail(
            keyframe_path=args.keyframe,
            out_thumb_path=args.thumb_out,
            badge_text="SNSHero 3D · Kids Adventure",
            episode_label=args.thumb_episode,
            subtitle_label=args.thumb_subtitle,
        )
        return

    if args.update_thumb_only:
        for req_field in ("video_id", "keyframe", "thumb_out", "thumb_episode", "thumb_subtitle"):
            if not getattr(args, req_field):
                parser.error(f"--{req_field.replace('_', '-')} is required for --update-thumb-only")
        update_thumbnail_only(args)
        return

    for req_field in ("video", "srt", "keyframe", "thumb_out", "thumb_episode", "thumb_subtitle", "title", "description", "tags", "receipt_out"):
        if not getattr(args, req_field):
            parser.error(f"--{req_field.replace('_', '-')} is required for full upload")

    upload_video_and_verify(args)


if __name__ == "__main__":
    main()
