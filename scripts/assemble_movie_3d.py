#!/usr/bin/env python3
"""Assemble 1920x1080 30fps lip-synced 3D movie MP4, companion SRT, and webtoon cutscenes."""

import argparse
import json
import os
import shutil
import subprocess


def format_srt_timestamp(seconds: float) -> str:
    """Format seconds into SRT timestamp HH:MM:SS,mmm."""
    total_ms = max(0, int(round(seconds * 1000)))
    ms = total_ms % 1000
    total_s = total_ms // 1000
    s = total_s % 60
    total_m = total_s // 60
    m = total_m % 60
    h = total_m // 60
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def write_srt(cuts: list[dict], out_srt: str) -> int:
    """Export synchronized English SRT subtitle cues from assembled cut timeline."""
    cues = []
    cue_num = 1
    for c in cuts:
        if c.get("muted"):
            continue
        raw_lines = c.get("subtitle_lines")
        if not raw_lines and c.get("spoken_line"):
            raw_lines = [c["spoken_line"]]
        lines = [str(ln).strip() for ln in (raw_lines or []) if str(ln).strip()]
        if not lines:
            continue

        t_start = c["t_start"]
        dur = c["dur"]
        sp_end = c["sp_end"]
        speed = c["speed"]

        s_t = t_start + (0.12 if c.get("is_ending") else 0.08)
        if c.get("is_ending"):
            rel_e = min(dur - 2.45, (sp_end + 0.45) / speed)
        else:
            rel_e = min(dur - 0.08, (sp_end + 0.35) / speed)
        e_t = t_start + rel_e
        e_t = max(s_t + 0.40, min(t_start + dur - 0.05, e_t))

        speaker = (c.get("speaker") or "").strip()
        if speaker and speaker != "Narrator":
            lines[0] = f"{speaker}: {lines[0]}"

        text = "\n".join(lines)
        cues.append(
            f"{cue_num}\n"
            f"{format_srt_timestamp(s_t)} --> {format_srt_timestamp(e_t)}\n"
            f"{text}\n"
        )
        cue_num += 1

    os.makedirs(os.path.dirname(out_srt), exist_ok=True)
    with open(out_srt, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(cues))

    print(f"DONE SRT -> {out_srt} ({len(cues)} cues)")
    return len(cues)


def _probe_duration(video_path: str) -> float:
    """Return duration of video clip via ffprobe, defaulting to 8.0s."""
    try:
        out = subprocess.check_output(
            [
                "ffprobe",
                "-v", "error",
                "-show_entries", "format=duration",
                "-of", "csv=p=0",
                video_path,
            ],
            text=True,
        ).strip()
        return max(0.5, float(out))
    except Exception:
        return 8.0


def export_webtoon_cutscenes(work_dir: str, cfg: dict, meta: dict | None = None) -> str:
    """Export 2K keyframes, 1080p mid-action stills, and manifest into <work_dir>/cutscenes/."""
    cutscenes_dir = os.path.join(work_dir, "cutscenes")
    os.makedirs(cutscenes_dir, exist_ok=True)

    ep_tag = os.path.basename(os.path.normpath(work_dir)).replace("_en", "")
    kf_dir = os.path.join(work_dir, "keyframes")
    sync_dir = os.path.join(work_dir, "clips_sync")
    meta = meta or {}

    manifest_items = []
    for idx, c in enumerate(cfg.get("cuts", [])):
        kf_name = c.get("keyframe") or f"kf{idx:02d}.png"
        src_kf = kf_name if os.path.isabs(kf_name) else os.path.join(kf_dir, os.path.basename(kf_name))
        if not os.path.exists(src_kf):
            alt_kf = os.path.join(kf_dir, f"kf{idx:02d}.png")
            if os.path.exists(alt_kf):
                src_kf = alt_kf

        clip_name = c.get("clip") or f"sync{idx:02d}.mp4"
        src_clip = (
            clip_name
            if os.path.isabs(clip_name)
            else os.path.join(work_dir, clip_name)
            if os.path.dirname(clip_name)
            else os.path.join(sync_dir, clip_name)
        )
        if not os.path.exists(src_clip):
            alt_clip = os.path.join(sync_dir, f"sync{idx:02d}.mp4")
            if os.path.exists(alt_clip):
                src_clip = alt_clip

        dst_kf_name = f"{ep_tag}_cut{idx:02d}_2k.png"
        dst_kf = os.path.join(cutscenes_dir, dst_kf_name)
        if os.path.exists(src_kf):
            shutil.copy2(src_kf, dst_kf)

        dst_action_name = f"{ep_tag}_cut{idx:02d}_action.jpg"
        dst_action = os.path.join(cutscenes_dir, dst_action_name)
        if os.path.exists(src_clip):
            clip_dur = float(meta.get(os.path.basename(src_clip), {}).get("dur") or _probe_duration(src_clip))
            mid_t = round(max(0.2, clip_dur * 0.5), 2)
            subprocess.run(
                [
                    "ffmpeg", "-y", "-v", "error",
                    "-ss", f"{mid_t:.2f}",
                    "-i", src_clip,
                    "-vf", "scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos,crop=1920:1080",
                    "-frames:v", "1",
                    "-q:v", "2",
                    dst_action,
                ],
                check=True,
            )

        manifest_items.append(
            {
                "index": idx,
                "id": c.get("id"),
                "speaker": c.get("speaker", ""),
                "spoken_line": c.get("spoken_line", ""),
                "subtitle_lines": c.get("subtitle_lines", []),
                "keyframe_2k": dst_kf_name if os.path.exists(dst_kf) else None,
                "action_still": dst_action_name if os.path.exists(dst_action) else None,
            }
        )

    manifest_path = os.path.join(cutscenes_dir, "webtoon_manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(
            {
                "episode": ep_tag,
                "opening": cfg.get("opening", {}),
                "count": len(manifest_items),
                "cuts": manifest_items,
            },
            f,
            ensure_ascii=False,
            indent=2,
        )
    print(f"DONE CUTSCENES -> {cutscenes_dir} ({len(manifest_items)} cuts)")
    return manifest_path


def main():
    parser = argparse.ArgumentParser(description="Assemble synchronized lip-sync 3D movie, SRT, and webtoon cutscenes.")
    parser.add_argument("--config", required=True, help="Path to project.json")
    parser.add_argument("--export-cutscenes-only", action="store_true", help="Only export cutscenes/ without encoding MP4")
    args = parser.parse_args()

    with open(args.config, "r", encoding="utf-8") as f:
        cfg = json.load(f)

    work_dir = cfg["work_dir"]
    sync_dir = os.path.join(work_dir, "clips_sync")
    ov_dir = os.path.join(work_dir, "overlays")
    meta_path = os.path.join(work_dir, "sync_meta.json")

    meta = {}
    if os.path.exists(meta_path):
        with open(meta_path, "r", encoding="utf-8") as f:
            meta = json.load(f)

    if args.export_cutscenes_only:
        export_webtoon_cutscenes(work_dir, cfg, meta)
        return

    out_mp4 = cfg["output_mp4"]
    out_srt = cfg.get("output_srt") or (os.path.splitext(out_mp4)[0] + ".srt")
    bgm_path = cfg["bgm_path"]
    bgm_volume = float(cfg.get("bgm_volume", 0.025))
    speech_speed = float(cfg.get("speech_speed", 1.0))
    show_subtitles = bool(cfg.get("show_subtitles", False))

    cuts = []
    t_cursor = 0.0
    sub_idx = 1

    for c in cfg["cuts"]:
        entry = dict(c)
        if entry.get("muted"):
            speed = 1.0
            src_dur = float(entry.get("dur", 3.0))
            out_dur = src_dur
            sp_end = 0.0
            gain_db = 0.0
            clip_path = entry["clip"] if os.path.isabs(entry["clip"]) else os.path.join(work_dir, entry["clip"])
            if entry.get("is_intro"):
                entry["ov_file"] = "ov_title.png"
        else:
            speed = float(entry.get("speed", speech_speed))
            clip_name = entry["clip"]
            m = meta[clip_name]
            clip_dur = float(m["dur"])
            sp_end = min(clip_dur - 0.02, float(m["speech_end"]))
            mean_db = float(m.get("mean_db", -19.0))
            gain_db = max(-4.0, min(6.0, round(-18.5 - mean_db, 2)))
            clip_path = os.path.join(sync_dir, clip_name)

            if entry.get("is_ending") or sp_end >= clip_dur - 0.9:
                src_dur = round(clip_dur - 0.02, 3)
            else:
                src_dur = round(min(clip_dur - 0.02, sp_end + 0.90), 3)
            out_dur = round(src_dur / speed, 3)

            if show_subtitles and entry.get("subtitle_lines") and not entry.get("ov_file"):
                entry["ov_file"] = f"ov_sub_{sub_idx:02d}.png"
            if entry.get("subtitle_lines"):
                sub_idx += 1

        entry["path"] = clip_path
        entry["speed"] = speed
        entry["src_dur"] = src_dur
        entry["dur"] = out_dur
        entry["sp_end"] = sp_end
        entry["gain_db"] = gain_db
        entry["t_start"] = round(t_cursor, 3)
        t_cursor += out_dur
        cuts.append(entry)
        print(
            f"{entry['id']:22s} | src={src_dur:.2f}s @ {speed:.2f}x -> out={out_dur:.2f}s "
            f"| gain={gain_db:+.2f}dB | t={entry['t_start']:.2f}s"
        )

    total_dur = round(t_cursor, 3)
    print(f"Total timeline: {total_dur:.2f}s across {len(cuts)} cuts | show_subtitles={show_subtitles} | bgm_vol={bgm_volume}")

    inputs = []
    for c in cuts:
        inputs.extend(["-i", c["path"]])

    # Single-frame PNG overlay inputs (never use -loop 1 with overlays)
    ov_idx_map = {}
    next_idx = len(cuts)
    if os.path.isdir(ov_dir):
        for ov_name in sorted(os.listdir(ov_dir)):
            if ov_name.endswith(".png"):
                inputs.extend(["-i", os.path.join(ov_dir, ov_name)])
                ov_idx_map[ov_name] = next_idx
                next_idx += 1

    bgm_idx = next_idx
    inputs.extend(["-stream_loop", "-1", "-i", bgm_path])

    filter_parts = []
    concat_pairs = []

    for i, c in enumerate(cuts):
        src_dur = c["src_dur"]
        dur = c["dur"]
        speed = c["speed"]

        v_filter = (
            f"[{i}:v]trim=start=0:duration={src_dur:.3f},setpts=(PTS-STARTPTS)/{speed:.4f},"
            f"fps=30,scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos,"
            f"crop=1920:1080,setsar=1,format=yuv420p"
        )
        if c.get("is_ending"):
            blur_start = round(max(1.0, dur - 2.4), 2)
            v_filter += f",gblur=sigma=14:steps=2:enable='gte(t,{blur_start})'"
        v_filter += f"[vb{i}]"
        filter_parts.append(v_filter)

        cur_v = f"vb{i}"
        # Keep intro title card even when dialogue subtitles are disabled
        ov_file = c.get("ov_file") if (c.get("is_intro") or show_subtitles) else None
        if ov_file and ov_file in ov_idx_map:
            ov_in = ov_idx_map[ov_file]
            if c.get("is_ending"):
                ov_s = 0.12
                ov_e = round(min(dur - 2.45, (c["sp_end"] + 0.45) / speed), 2)
            elif c.get("is_intro"):
                ov_s = 0.20
                ov_e = round(max(0.5, dur - 0.25), 2)
            else:
                ov_s = 0.08
                ov_e = round(dur - 0.08, 2)
            next_v = f"vov{i}"
            filter_parts.append(
                f"[{cur_v}][{ov_in}:v]overlay=0:0:eof_action=repeat:enable='between(t,{ov_s:.2f},{ov_e:.2f})'[{next_v}]"
            )
            cur_v = next_v

        badge_id = c.get("badge")
        if badge_id and f"ov_badge_{badge_id}.png" in ov_idx_map:
            b_in = ov_idx_map[f"ov_badge_{badge_id}.png"]
            next_v = f"vbg{i}"
            filter_parts.append(
                f"[{cur_v}][{b_in}:v]overlay=0:0:eof_action=repeat:enable='between(t,0.12,{dur - 0.12:.2f})'[{next_v}]"
            )
            cur_v = next_v

        if c.get("is_ending") and "ov_ending.png" in ov_idx_map:
            e_in = ov_idx_map["ov_ending.png"]
            e_s = round(max(1.1, dur - 2.35), 2)
            next_v = f"vend{i}"
            filter_parts.append(
                f"[{cur_v}][{e_in}:v]overlay=0:0:eof_action=repeat:enable='gte(t,{e_s:.2f})'[{next_v}]"
            )
            cur_v = next_v

        a_lbl = f"ab{i}"
        if c.get("muted"):
            filter_parts.append(
                f"anullsrc=r=48000:cl=stereo,atrim=0:{dur:.3f},asetpts=PTS-STARTPTS[{a_lbl}]"
            )
        else:
            fade_out_st = max(0.2, round(dur - 0.05, 3))
            gain_db = c["gain_db"]
            chain = [
                f"[{i}:a]atrim=start=0:duration={src_dur:.3f},asetpts=PTS-STARTPTS",
            ]
            if abs(speed - 1.0) >= 0.001:
                chain.append(f"atempo={speed:.4f}")
            chain.extend(
                [
                    "aformat=sample_rates=48000:channel_layouts=stereo",
                    f"highpass=f=75,volume={gain_db:+.2f}dB,alimiter=limit=0.90:level=disabled",
                    f"afade=t=in:st=0:d=0.02,afade=t=out:st={fade_out_st:.3f}:d=0.05[{a_lbl}]",
                ]
            )
            filter_parts.append(",".join(chain))

        concat_pairs.append(f"[{cur_v}][{a_lbl}]")

    filter_parts.append(f"{''.join(concat_pairs)}concat=n={len(cuts)}:v=1:a=1[vout][adlg]")

    bgm_fade_out = max(1.0, round(total_dur - 2.8, 2))
    filter_parts.append("[adlg]asplit=2[adlg_mix][adlg_sc]")
    filter_parts.append(
        f"[{bgm_idx}:a]atrim=0:{total_dur:.3f},asetpts=PTS-STARTPTS,"
        f"aformat=sample_rates=48000:channel_layouts=stereo,"
        f"lowpass=f=4800,afade=t=in:st=0:d=1.2,afade=t=out:st={bgm_fade_out:.2f}:d=2.8,volume={bgm_volume}[bgm_raw]"
    )
    filter_parts.append(
        "[bgm_raw][adlg_sc]sidechaincompress=threshold=0.015:ratio=8:attack=15:release=450[bgm_duck]"
    )
    filter_parts.append(
        "[adlg_mix][bgm_duck]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.88:level=disabled[aout]"
    )

    os.makedirs(os.path.dirname(out_mp4), exist_ok=True)
    cmd = [
        "ffmpeg", "-y",
        *inputs,
        "-filter_complex", ";".join(filter_parts),
        "-map", "[vout]",
        "-map", "[aout]",
        "-c:v", "libx264", "-crf", "18", "-preset", "medium", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
        "-movflags", "+faststart",
        out_mp4,
    ]
    subprocess.run(cmd, check=True)
    print(f"DONE -> {out_mp4}")

    write_srt(cuts, out_srt)
    export_webtoon_cutscenes(work_dir, cfg, meta)


if __name__ == "__main__":
    main()
