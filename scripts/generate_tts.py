#!/usr/bin/env python3
"""쏙쏙(Soksok) 정적 TTS 생성기 — ko-KR-HyunsuNeural (랄라 한글과 동일한 현수)

`src/data/stories.ts`에서 각 이야기의 문장(덩어리를 공백으로 이은 원문)을 읽어
`public/audio/{storyId}/s{index}.mp3`를 문장 통째로 자연스럽게 합성하고,
WordBoundary 이벤트로 각 덩어리(chunk)의 읽는 구간 [startMs, endMs]를 계산해
`public/audio/timings.json`과 `src/data/audioTimings.ts`에 저장한다.

사용법:
    pip install edge-tts   # (ffprobe로 duration 검증)
    python3 scripts/generate_tts.py
"""
from __future__ import annotations

import asyncio
import hashlib
import json
import re
import subprocess
from pathlib import Path
from typing import Any

import edge_tts

ROOT = Path(__file__).resolve().parent.parent
STORIES_TS = ROOT / "src" / "data" / "stories.ts"
OUT_AUDIO = ROOT / "public" / "audio"
OUT_JSON = OUT_AUDIO / "timings.json"
OUT_TS = ROOT / "src" / "data" / "audioTimings.ts"
# 텍스트·덩어리·음성이 그대로면 다시 합성하지 않는다 (문장별 캐시)
CACHE_FILE = ROOT / "scripts" / ".tts_cache.json"

VOICE = "ko-KR-HyunsuNeural"


def load_cache(path: Path = CACHE_FILE) -> dict[str, Any]:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:  # noqa: BLE001 - 캐시가 없거나 깨졌으면 새로 시작
        return {}


def save_cache(cache: dict[str, Any], path: Path = CACHE_FILE) -> None:
    path.write_text(json.dumps(cache, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def cache_key(text: str, chunks: list[str]) -> str:
    raw = f"{VOICE}|{text}|{json.dumps(chunks, ensure_ascii=False)}"
    return hashlib.sha1(raw.encode("utf-8")).hexdigest()


def balanced_slice(text: str, start: int, open_ch: str, close_ch: str) -> str:
    """text[start] == open_ch 에서 시작해 짝이 맞는 괄호까지 내용을 반환."""
    assert text[start] == open_ch
    depth = 0
    i = start
    while i < len(text):
        ch = text[i]
        if ch == open_ch:
            depth += 1
        elif ch == close_ch:
            depth -= 1
            if depth == 0:
                return text[start + 1 : i]
        i += 1
    raise ValueError(f"unbalanced {open_ch} at {start}")


def parse_stories() -> list[dict[str, Any]]:
    src = STORIES_TS.read_text(encoding="utf-8")
    stories: list[dict[str, Any]] = []
    for m in re.finditer(r"\bid:\s*'([^']+)'", src):
        story_id = m.group(1)
        # 이 id 뒤의 sentences: [...] 블록
        sent_key = src.find("sentences: [", m.end())
        if sent_key < 0:
            continue
        next_id = re.search(r"\bid:\s*'", src[m.end() :])
        if next_id and m.end() + next_id.start() < sent_key:
            continue
        sent_arr = balanced_slice(src, src.index("[", sent_key), "[", "]")
        sentences: list[list[str]] = []
        p = 0
        while True:
            sm = re.search(r"\b(?:scene|s)\(", sent_arr[p:])
            if not sm:
                break
            open_paren = p + sm.end() - 1
            body = balanced_slice(sent_arr, open_paren, "(", ")")
            chunks = [cm.group(1) for cm in re.finditer(r"\bc\(\s*'([^']*)'", body)]
            if chunks:
                sentences.append(chunks)
            p = open_paren + 1
        stories.append({"id": story_id, "sentences": sentences})
    return stories


def ffprobe_duration_ms(path: Path) -> int:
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
    return int(round(float(out) * 1000))


def norm_word(s: str) -> str:
    return re.sub(r"[\s.,!?'\"“”‘’·~…]", "", s).lower()


def synth_sentence(text: str, mp3_path: Path) -> list[dict[str, Any]]:
    async def run() -> tuple[bytes, list[dict[str, Any]]]:
        comm = edge_tts.Communicate(text, VOICE, boundary="WordBoundary")
        audio = bytearray()
        events: list[dict[str, Any]] = []
        async for ch in comm.stream():
            if ch["type"] == "audio":
                audio.extend(ch["data"])
            elif ch["type"] == "WordBoundary":
                # offset/duration are in 100-nanosecond ticks
                events.append(
                    {
                        "offset": int(ch["offset"]) // 10_000,
                        "duration": int(ch["duration"]) // 10_000,
                        "text": ch["text"],
                    }
                )
        return bytes(audio), events

    last_err: Exception | None = None
    for attempt in range(1, 6):
        try:
            audio, events = asyncio.run(run())
            if audio:
                mp3_path.parent.mkdir(parents=True, exist_ok=True)
                mp3_path.write_bytes(audio)
                return events
        except Exception as err:  # noqa: BLE001 - 일시적 연결 종료 재시도
            last_err = err
            print(f"  retry {attempt}/5 after error: {err}")
            import time

            time.sleep(1.5 * attempt)
    raise RuntimeError(f"TTS failed after retries: {last_err}")


def weighted_spans(chunks: list[str], duration_ms: int) -> list[list[int]]:
    """WordBoundary가 없을 때: 음절 수 + 문장부호 가중치로 비례 배분."""
    weights: list[float] = []
    for text in chunks:
        syllables = len(re.findall(r"[가-힣A-Za-z0-9]", text))
        punct = len(re.findall(r"[,.;:!?]", text))
        weights.append(max(1.0, syllables + punct * 1.5))
    total_w = sum(weights)
    spans: list[list[int]] = []
    t = 0.0
    for w in weights:
        span = duration_ms * w / total_w
        start = int(round(t))
        end = int(round(t + span))
        spans.append([start, end])
        t += span
    spans[-1][1] = duration_ms
    return spans


def align_chunks(chunks: list[str], events: list[dict[str, Any]], duration_ms: int) -> tuple[list[list[int]], str]:
    tokens: list[tuple[int, str]] = []
    for ci, chunk in enumerate(chunks):
        for word in chunk.split():
            tokens.append((ci, norm_word(word)))

    if not events:
        return weighted_spans(chunks, duration_ms), "proportional"

    chunk_bounds: dict[int, list[tuple[int, int]]] = {}
    ti = 0
    unmatched = 0
    for ev in events:
        ew = norm_word(ev["text"])
        if not ew:
            continue
        found = None
        for j in range(ti, min(ti + 2, len(tokens))):
            tw = tokens[j][1]
            if ew == tw or ew.startswith(tw) or tw.startswith(ew):
                found = j
                break
        if found is None:
            unmatched += 1
            continue
        ci = tokens[found][0]
        chunk_bounds.setdefault(ci, []).append((ev["offset"], ev["offset"] + ev["duration"]))
        ti = found + 1

    if len(chunk_bounds) < len(chunks):
        fallback = weighted_spans(chunks, duration_ms)
        spans: list[list[int]] = []
        last_end = 0
        for ci in range(len(chunks)):
            if ci in chunk_bounds and chunk_bounds[ci]:
                start = chunk_bounds[ci][0][0]
                end = chunk_bounds[ci][-1][1]
                spans.append([start, end])
                last_end = end
            else:
                spans.append(fallback[ci])
        # 경계 보정: 단조 증가 + 마지막은 전체 길이
        for i in range(1, len(spans)):
            spans[i][0] = max(spans[i][0], spans[i - 1][1])
            spans[i][1] = max(spans[i][1], spans[i][0] + 80)
        if spans[-1][1] < duration_ms - 50:
            spans[-1][1] = duration_ms
        return spans, f"WordBoundary({len(chunk_bounds)}/{len(chunks)} chunks)"

    spans = []
    for ci in range(len(chunks)):
        b = chunk_bounds[ci]
        spans.append([b[0][0], b[-1][1]])
    # 앞 덩어리의 끝이 다음 덩어리 시작을 넘지 않게
    for i in range(len(spans) - 1):
        spans[i][1] = min(spans[i][1], spans[i + 1][0])
        spans[i][0] = min(spans[i][0], spans[i][1])
    # 마지막 덩어리는 문장 끝까지 여유를 포함
    spans[-1][1] = duration_ms
    return spans, f"WordBoundary(unmatched={unmatched})"


def write_final(timings: dict[str, Any]) -> None:
    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(timings, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    ts = (
        "/** 자동 생성 — scripts/generate_tts.py (ko-KR-HyunsuNeural, WordBoundary) */\n"
        "export type AudioSentenceTiming = { durationMs: number; chunks: [number, number][]; method?: string };\n"
        "export type AudioTimings = Record<string, Record<string, AudioSentenceTiming>>;\n\n"
        f"export const AUDIO_TIMINGS: AudioTimings = {json.dumps(timings, ensure_ascii=False, indent=2)};\n"
    )
    OUT_TS.write_text(ts, encoding="utf-8")


def merge_partials() -> None:
    """--only 로 나눠 실행한 조각 타이밍들을 stories 순서대로 합쳐 최종 파일로 저장."""
    partial_dir = OUT_AUDIO / ".partial"
    merged: dict[str, Any] = {}
    for f in sorted(partial_dir.glob("*.json")):
        merged.update(json.loads(f.read_text(encoding="utf-8")))
    order = [s["id"] for s in parse_stories()]
    timings = {sid: merged[sid] for sid in order if sid in merged}
    missing = [sid for sid in order if sid not in timings]
    if missing:
        raise SystemExit(f"missing partial timings: {missing}")
    write_final(timings)
    # 조각 캐시들을 하나로 합친다
    full_cache: dict[str, Any] = {}
    for cf in sorted((ROOT / "scripts").glob(".tts_cache_*.json")):
        full_cache.update(load_cache(cf))
    if full_cache:
        save_cache(full_cache)
    print(f"MERGED {len(timings)} stories: {order}")


def main() -> None:
    import sys

    args = sys.argv[1:]
    only: set[str] | None = None
    partial = False
    cache_path: Path = CACHE_FILE
    i = 0
    while i < len(args):
        if args[i] == "--only" and i + 1 < len(args):
            only = set(args[i + 1].split(","))
            i += 2
        elif args[i] == "--cache" and i + 1 < len(args):
            cache_path = Path(args[i + 1])
            i += 2
        elif args[i] == "--partial":
            partial = True
            i += 1
        elif args[i] == "--merge":
            merge_partials()
            return
        else:
            i += 1

    all_stories = parse_stories()
    stories = [s for s in all_stories if only is None or s["id"] in only]
    cache = load_cache(cache_path)
    timings: dict[str, Any] = {}
    total_bytes = 0
    total_ms = 0
    count = 0
    cached_count = 0
    for story in stories:
        sid = story["id"]
        timings[sid] = {}
        for idx, chunks in enumerate(story["sentences"]):
            text = " ".join(chunks)
            mp3 = OUT_AUDIO / sid / f"s{idx}.mp3"
            key = cache_key(text, chunks)
            entry = cache.get(key)
            hit = (
                isinstance(entry, dict)
                and mp3.exists()
                and mp3.stat().st_size > 0
                and mp3.stat().st_size == entry.get("bytes")
                and isinstance(entry.get("chunks"), list)
            )
            if hit:
                dur = int(entry["durationMs"])
                spans = entry["chunks"]
                method = str(entry.get("method", "cache"))
                size = mp3.stat().st_size
                cached_count += 1
                print(f"[{sid}] s{idx}: CACHE {size} bytes, {dur} ms, {method}")
            else:
                events = synth_sentence(text, mp3)
                dur = ffprobe_duration_ms(mp3)
                spans, method = align_chunks(chunks, events, dur)
                size = mp3.stat().st_size
                cache[key] = {
                    "durationMs": dur,
                    "chunks": spans,
                    "method": method,
                    "bytes": size,
                }
                save_cache(cache, cache_path)
                print(f"[{sid}] s{idx}: {size} bytes, {dur} ms, {method}, spans={spans}, events={len(events)}", flush=True)
                import time

                time.sleep(0.7)
            timings[sid][f"s{idx}"] = {
                "durationMs": dur,
                "chunks": spans,
                "method": method,
            }
            total_bytes += size
            total_ms += dur
            count += 1

    if partial:
        pd = OUT_AUDIO / ".partial"
        pd.mkdir(parents=True, exist_ok=True)
        name = "_".join(s["id"] for s in stories)
        (pd / f"{name}.json").write_text(json.dumps(timings, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    else:
        write_final(timings)
    print(
        f"TOTAL: {count} mp3 (cached {cached_count}, new {count - cached_count}), "
        f"{total_bytes} bytes ({total_bytes/1024/1024:.2f} MB), {total_ms} ms",
        flush=True,
    )


if __name__ == "__main__":
    main()
