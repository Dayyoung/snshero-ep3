#!/usr/bin/env python3
"""
SNSHero Theme Song Full-Length MV Assembler (16:9 Master + 9:16 Vertical)
-------------------------------------------------------------------------
Assembles 100% newly generated Google Flow 16:9 clips according to the beat-synced
timeline in `project_mv.json` and pairs them with `SNSHero - Catchy Vibe.mp3`
without any subtitle overlays or extra Flow credits for 9:16.
"""

import argparse
import json
import subprocess
import sys
from pathlib import Path


def run(cmd: list[str]) -> None:
    print("[CMD]", " ".join(cmd[:8]), "...", f"({len(cmd)} args)")
    res = subprocess.run(cmd)
    if res.returncode != 0:
        raise RuntimeError(f"Command failed with exit code {res.returncode}")


def probe_duration(path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(path),
        ],
        text=True,
    ).strip()
    return float(out)


def build_filter_16x9(timeline: list[dict], clip_idx_map: dict[str, int]) -> str:
    lines: list[str] = []
    concat_inputs: list[str] = []

    for i, cut in enumerate(timeline):
        cid = cut["clip"]
        in_idx = clip_idx_map[cid]
        s0 = float(cut["src_start"])
        s1 = float(cut["src_end"])
        dur = max(0.1, s1 - s0)
        trans = cut.get("transition", "cut")

        chain = [
            f"[{in_idx}:v]trim=start={s0:.3f}:end={s1:.3f}",
            "setpts=PTS-STARTPTS",
            "fps=30",
            "scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos",
            "crop=1920:1080",
            "setsar=1",
        ]
        if trans == "fade_in":
            chain.append("fade=t=in:st=0:d=0.80:color=black")
        elif trans == "flash":
            chain.append("fade=t=in:st=0:d=0.14:color=white")
        elif trans == "fade_out":
            fade_st = max(0.0, dur - 2.70)
            chain.append(f"fade=t=out:st={fade_st:.3f}:d=2.70:color=black")

        out_lbl = f"v{i:02d}"
        lines.append(",".join(chain) + f"[{out_lbl}]")
        concat_inputs.append(f"[{out_lbl}]")

    lines.append(
        "".join(concat_inputs)
        + f"concat=n={len(timeline)}:v=1:a=0,format=yuv420p[vout]"
    )
    return ";\n".join(lines)


def build_filter_9x16(timeline: list[dict], clip_idx_map: dict[str, int]) -> str:
    lines: list[str] = []
    concat_inputs: list[str] = []

    for i, cut in enumerate(timeline):
        cid = cut["clip"]
        in_idx = clip_idx_map[cid]
        s0 = float(cut["src_start"])
        s1 = float(cut["src_end"])
        dur = max(0.1, s1 - s0)
        vmode = cut.get("vertical_mode", "fill")
        crop_x = float(cut.get("crop_x", 0.5))
        trans = cut.get("transition", "cut")
        out_lbl = f"v{i:02d}"

        base = (
            f"[{in_idx}:v]trim=start={s0:.3f}:end={s1:.3f},"
            f"setpts=PTS-STARTPTS,fps=30"
        )

        if vmode == "cinema":
            lines.append(f"{base},split=2[bg_src_{i}][fg_src_{i}]")
            lines.append(
                f"[bg_src_{i}]scale=-2:1920:flags=lanczos,"
                f"crop=1080:1920:(iw-1080)/2:0,"
                f"gblur=sigma=28,eq=brightness=-0.18:saturation=1.15,setsar=1[bg_{i}]"
            )
            lines.append(
                f"[fg_src_{i}]scale=1080:608:flags=lanczos,"
                f"pad=1080:612:0:2:color=#00f0ff@0.45,setsar=1[fg_{i}]"
            )
            post_chain = [f"[bg_{i}][fg_{i}]overlay=0:654:shortest=1"]
        else:
            post_chain = [
                f"{base}",
                "scale=-2:1920:flags=lanczos",
                f"crop=1080:1920:(iw-1080)*{crop_x:.3f}:0",
                "setsar=1",
            ]

        if trans == "fade_in":
            post_chain.append("fade=t=in:st=0:d=0.80:color=black")
        elif trans == "flash":
            post_chain.append("fade=t=in:st=0:d=0.14:color=white")
        elif trans == "fade_out":
            fade_st = max(0.0, dur - 2.70)
            post_chain.append(f"fade=t=out:st={fade_st:.3f}:d=2.70:color=black")

        lines.append(",".join(post_chain) + f"[{out_lbl}]")
        concat_inputs.append(f"[{out_lbl}]")

    lines.append(
        "".join(concat_inputs)
        + f"concat=n={len(timeline)}:v=1:a=0,format=yuv420p[vout]"
    )
    return ";\n".join(lines)


def render_variant(
    mode: str,
    cfg: dict,
    clip_paths: dict[str, Path],
    audio_path: Path,
    out_path: Path,
    work_dir: Path,
    vocal_boost: bool = False,
) -> None:
    timeline = cfg["timeline"]
    used_clips = []
    for cut in timeline:
        cid = cut["clip"]
        if cid not in used_clips:
            used_clips.append(cid)

    clip_idx_map = {cid: idx for idx, cid in enumerate(used_clips)}
    audio_idx = len(used_clips)

    if mode == "16x9":
        fgraph = build_filter_16x9(timeline, clip_idx_map)
    elif mode == "9x16":
        fgraph = build_filter_9x16(timeline, clip_idx_map)
    else:
        raise ValueError(f"Unsupported mode: {mode}")

    if vocal_boost:
        fgraph += (
            f";\n[{audio_idx}:a]equalizer=f=2800:width_type=q:w=1.2:g=2.5,"
            f"loudnorm=I=-13.5:TP=-1.0:LRA=9[aout]"
        )
        audio_map = "[aout]"
    else:
        audio_map = f"{audio_idx}:a"

    script_file = work_dir / f"_filter_{mode}.txt"
    script_file.write_text(fgraph, encoding="utf-8")

    total_dur = sum(float(c["src_end"]) - float(c["src_start"]) for c in timeline)
    print(f"[{mode}] Rendering {len(timeline)} cuts (total {total_dur:.2f}s, vocal_boost={vocal_boost}) -> {out_path}")

    cmd = ["ffmpeg", "-y"]
    for cid in used_clips:
        cmd.extend(["-i", str(clip_paths[cid])])
    cmd.extend(["-i", str(audio_path)])
    cmd.extend(
        [
            "-filter_complex_script",
            str(script_file),
            "-map",
            "[vout]",
            "-map",
            audio_map,
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            "18",
            "-pix_fmt",
            "yuv420p",
            "-r",
            "30",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-t",
            f"{total_dur:.3f}",
            "-movflags",
            "+faststart",
            str(out_path),
        ]
    )
    run(cmd)


def main() -> int:
    parser = argparse.ArgumentParser(description="Assemble SNSHero Theme Song MV (16:9 & 9:16)")
    parser.add_argument(
        "--config",
        default="/Users/dayyoung/project/snshero/output/studio_anime/theme_song_mv/project_mv.json",
    )
    parser.add_argument("--mode", choices=["16x9", "9x16", "both"], default="both")
    parser.add_argument(
        "--vocal-boost",
        action="store_true",
        help="Apply vocal presence EQ (2.8kHz +2.5dB) and -13.5 LUFS loudness normalization",
    )
    args = parser.parse_args()

    cfg_path = Path(args.config)
    cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
    work_dir = Path(cfg["work_dir"])
    clips_dir = work_dir / "clips"
    audio_path = Path(cfg["audio_path"])
    if not audio_path.exists():
        print(f"ERROR: Missing audio file: {audio_path}", file=sys.stderr)
        return 1

    timeline = cfg["timeline"]
    clip_paths: dict[str, Path] = {}
    missing: list[str] = []
    for cut in timeline:
        cid = cut["clip"]
        if cid in clip_paths:
            continue
        p = clips_dir / f"{cid}.mp4"
        if not p.exists():
            missing.append(str(p))
            continue
        dur = probe_duration(p)
        needed_end = max(
            float(c["src_end"]) for c in timeline if c["clip"] == cid
        )
        if dur + 0.05 < needed_end:
            print(
                f"ERROR: Clip {p.name} duration {dur:.2f}s < needed {needed_end:.2f}s",
                file=sys.stderr,
            )
            return 1
        clip_paths[cid] = p

    if missing:
        print("ERROR: Missing clips:\n  " + "\n  ".join(missing), file=sys.stderr)
        return 1

    if args.mode in ("16x9", "both"):
        render_variant("16x9", cfg, clip_paths, audio_path, Path(cfg["output_16x9"]), work_dir, vocal_boost=args.vocal_boost)
    if args.mode in ("9x16", "both"):
        render_variant("9x16", cfg, clip_paths, audio_path, Path(cfg["output_9x16"]), work_dir, vocal_boost=args.vocal_boost)

    print("Done.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
