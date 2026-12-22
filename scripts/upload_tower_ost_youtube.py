#!/usr/bin/env python3
"""
Uploads SNSHero Tower Battle OST Tracks 13–16 (English-only) to @snshero YouTube
and adds them in order to the verified official OST album playlist.
Supports --replace to delete previously uploaded Track 13–16 videos first.
"""

from __future__ import annotations

import argparse
import json
import ssl
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOCS_OST_DIR = ROOT / "docs/ost-album"
META_PATH = DOCS_OST_DIR / "tower_ost_youtube_metadata.json"
UPLOADED_PATH = DOCS_OST_DIR / "youtube_uploaded.json"
TOKEN_PATH = Path.home() / ".gemini/config/snshero_youtube/token.json"

SSL_CTX = ssl.create_default_context()
TAGS_EN = [
    "SNSHero",
    "GameOST",
    "RPGMusic",
    "BossMusic",
    "BattleTheme",
    "Instrumental",
    "OriginalSoundtrack",
    "IndieGameOST",
]


def refresh_access_token() -> str:
    tok = json.loads(TOKEN_PATH.read_text(encoding="utf-8"))
    data = urllib.parse.urlencode(
        {
            "client_id": tok["client_id"],
            "client_secret": tok["client_secret"],
            "refresh_token": tok["refresh_token"],
            "grant_type": "refresh_token",
        }
    ).encode("utf-8")
    req = urllib.request.Request(tok["token_uri"], data=data, method="POST")
    with urllib.request.urlopen(req, context=SSL_CTX, timeout=30) as resp:
        res = json.loads(resp.read().decode("utf-8"))
    return res["access_token"]


def http_json(url: str, method: str = "GET", headers: dict | None = None, body: dict | None = None) -> dict:
    hdrs = dict(headers or {})
    raw = None
    if body is not None:
        raw = json.dumps(body).encode("utf-8")
        hdrs.setdefault("Content-Type", "application/json; charset=UTF-8")
    req = urllib.request.Request(url, data=raw, headers=hdrs, method=method)
    with urllib.request.urlopen(req, context=SSL_CTX, timeout=60) as resp:
        text = resp.read().decode("utf-8")
        return json.loads(text) if text else {}


def delete_video(access_token: str, video_id: str) -> None:
    req = urllib.request.Request(
        f"https://www.googleapis.com/youtube/v3/videos?id={urllib.parse.quote(video_id)}",
        headers={"Authorization": f"Bearer {access_token}"},
        method="DELETE",
    )
    try:
        with urllib.request.urlopen(req, context=SSL_CTX, timeout=30):
            print(f"Deleted previous video: https://youtu.be/{video_id}", flush=True)
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace")
        if e.code == 404 or "videoNotFound" in body:
            print(f"Previous video already absent (404): {video_id}", flush=True)
        else:
            raise RuntimeError(f"Failed to delete video {video_id} ({e.code}): {body}") from e


def verify_official_ost_playlist(access_token: str, expected_id: str) -> str:
    hdrs = {"Authorization": f"Bearer {access_token}"}
    res = http_json(
        "https://www.googleapis.com/youtube/v3/playlists?part=snippet,contentDetails&mine=true&maxResults=50",
        headers=hdrs,
    )
    items = res.get("items", [])
    for it in items:
        if it["id"] == expected_id:
            print(f"Verified OST playlist: {it['id']} ({it['snippet']['title']})", flush=True)
            return it["id"]
    for it in items:
        if "공식 OST 앨범" in it["snippet"]["title"] or "Official Original Soundtrack" in it["snippet"]["title"]:
            print(f"Matched OST playlist by title: {it['id']} ({it['snippet']['title']})", flush=True)
            return it["id"]
    raise RuntimeError(f"Could not find official OST playlist ({expected_id}) on @snshero channel")


def fetch_playlist_video_ids(access_token: str, playlist_id: str) -> set[str]:
    hdrs = {"Authorization": f"Bearer {access_token}"}
    vids: set[str] = set()
    page_token = ""
    while True:
        q = f"part=contentDetails&playlistId={urllib.parse.quote(playlist_id)}&maxResults=50"
        if page_token:
            q += f"&pageToken={urllib.parse.quote(page_token)}"
        res = http_json(f"https://www.googleapis.com/youtube/v3/playlistItems?{q}", headers=hdrs)
        for it in res.get("items", []):
            vids.add(it["contentDetails"]["videoId"])
        page_token = res.get("nextPageToken") or ""
        if not page_token:
            break
    return vids


def assert_english_only(item: dict) -> None:
    for field in ("title", "description"):
        val = item[field]
        for ch in val:
            if "\uac00" <= ch <= "\ud7a3" or "\u3130" <= ch <= "\u318f":
                raise ValueError(f"Non-English Korean character found in Track {item['no']} {field}")


def upload_video(access_token: str, item: dict) -> str:
    mp4_bytes = Path(item["mp4_path"]).read_bytes()
    meta = {
        "snippet": {
            "title": item["title"],
            "description": item["description"],
            "tags": TAGS_EN,
            "categoryId": "10",
            "defaultLanguage": "en",
            "defaultAudioLanguage": "en",
        },
        "status": {
            "privacyStatus": "public",
            "selfDeclaredMadeForKids": False,
            "containsSyntheticMedia": True,
        },
    }
    init_req = urllib.request.Request(
        "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
        data=json.dumps(meta).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {access_token}",
            "Content-Type": "application/json; charset=UTF-8",
            "X-Upload-Content-Length": str(len(mp4_bytes)),
            "X-Upload-Content-Type": "video/mp4",
        },
        method="POST",
    )
    with urllib.request.urlopen(init_req, context=SSL_CTX, timeout=60) as init_resp:
        upload_url = init_resp.headers.get("Location")
    if not upload_url:
        raise RuntimeError(f"Missing Location header uploading Track {item['no']}")

    put_req = urllib.request.Request(
        upload_url,
        data=mp4_bytes,
        headers={
            "Authorization": f"Bearer {access_token}",
            "Content-Type": "video/mp4",
            "Content-Length": str(len(mp4_bytes)),
        },
        method="PUT",
    )
    with urllib.request.urlopen(put_req, context=SSL_CTX, timeout=300) as put_resp:
        res = json.loads(put_resp.read().decode("utf-8"))
    return res["id"]


def set_thumbnail(access_token: str, video_id: str, thumb_path: Path) -> None:
    jpg_bytes = thumb_path.read_bytes()
    req = urllib.request.Request(
        f"https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId={video_id}&uploadType=media",
        data=jpg_bytes,
        headers={
            "Authorization": f"Bearer {access_token}",
            "Content-Type": "image/jpeg",
            "Content-Length": str(len(jpg_bytes)),
        },
        method="POST",
    )
    with urllib.request.urlopen(req, context=SSL_CTX, timeout=60):
        pass


def add_to_playlist(access_token: str, playlist_id: str, video_id: str) -> None:
    http_json(
        "https://www.googleapis.com/youtube/v3/playlistItems?part=snippet",
        method="POST",
        headers={"Authorization": f"Bearer {access_token}"},
        body={
            "snippet": {
                "playlistId": playlist_id,
                "resourceId": {"kind": "youtube#video", "videoId": video_id},
            }
        },
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="Upload or replace Tower Battle OST Tracks 13-16 on @snshero")
    parser.add_argument("--replace", action="store_true", help="Delete existing Track 13-16 videos before re-uploading")
    args = parser.parse_args()

    metadata = json.loads(META_PATH.read_text(encoding="utf-8"))
    uploaded = json.loads(UPLOADED_PATH.read_text(encoding="utf-8"))
    tracks_map = uploaded.setdefault("tracks", {})

    access_token = refresh_access_token()
    playlist_id = verify_official_ost_playlist(access_token, uploaded.get("playlist_id", "PLfSr_CChNqK4"))
    uploaded["playlist_id"] = playlist_id
    uploaded["playlist_url"] = f"https://www.youtube.com/playlist?list={playlist_id}"

    if args.replace:
        old_ids = []
        for item in metadata:
            no = item["no"]
            old_vid = tracks_map.get(no, {}).get("video_id")
            if old_vid:
                old_ids.append(old_vid)
                delete_video(access_token, old_vid)
            tracks_map[no] = {}
        UPLOADED_PATH.write_text(json.dumps(uploaded, ensure_ascii=False, indent=2), encoding="utf-8")
        if old_ids:
            chk = http_json(
                f"https://www.googleapis.com/youtube/v3/videos?part=id&id={urllib.parse.quote(','.join(old_ids))}",
                headers={"Authorization": f"Bearer {access_token}"},
            )
            remaining = [it["id"] for it in chk.get("items", [])]
            if remaining:
                raise RuntimeError(f"Old videos still present after deletion: {remaining}")
            print(f"Verified all {len(old_ids)} old videos deleted (0 remaining).", flush=True)

    existing_pl_vids = fetch_playlist_video_ids(access_token, playlist_id)

    for item in metadata:
        assert_english_only(item)
        no = item["no"]
        rec = tracks_map.get(no, {})
        vid = rec.get("video_id")

        if not vid:
            print(f"[{no}] Uploading {Path(item['mp4_path']).name} ...", flush=True)
            vid = upload_video(access_token, item)
            rec = {
                "no": no,
                "title": item["title"],
                "video_id": vid,
                "url": f"https://youtu.be/{vid}",
                "playlist_added": False,
            }
            tracks_map[no] = rec
            UPLOADED_PATH.write_text(json.dumps(uploaded, ensure_ascii=False, indent=2), encoding="utf-8")
            print(f"[{no}] Uploaded: https://youtu.be/{vid}", flush=True)
            time.sleep(2.0)

        if not rec.get("thumbnail_set"):
            set_thumbnail(access_token, vid, Path(item["thumb_path"]))
            rec["thumbnail_set"] = True
            UPLOADED_PATH.write_text(json.dumps(uploaded, ensure_ascii=False, indent=2), encoding="utf-8")
            print(f"[{no}] Custom thumbnail set", flush=True)

        if not rec.get("playlist_added"):
            if vid not in existing_pl_vids:
                add_to_playlist(access_token, playlist_id, vid)
                existing_pl_vids.add(vid)
            rec["playlist_added"] = True
            UPLOADED_PATH.write_text(json.dumps(uploaded, ensure_ascii=False, indent=2), encoding="utf-8")
            print(f"[{no}] Added to playlist {playlist_id}", flush=True)

    vids_csv = ",".join(tracks_map[m["no"]]["video_id"] for m in metadata)
    vcheck = http_json(
        f"https://www.googleapis.com/youtube/v3/videos?part=snippet,status&id={urllib.parse.quote(vids_csv)}",
        headers={"Authorization": f"Bearer {access_token}"},
    )
    final_pl_vids = fetch_playlist_video_ids(access_token, playlist_id)
    print("\n=== YouTube Verification Summary ===", flush=True)
    for it in vcheck.get("items", []):
        vid = it["id"]
        st = it["status"]["privacyStatus"]
        lang = it["snippet"].get("defaultLanguage")
        in_pl = vid in final_pl_vids
        print(f"  https://youtu.be/{vid} | status={st} | lang={lang} | in_playlist={in_pl} | {it['snippet']['title']}", flush=True)


if __name__ == "__main__":
    main()
