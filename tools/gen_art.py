"""Codex로 게임 아트 일괄 생성.

사용법:  python tools/gen_art.py [--jobs 5] [id ...]
 - tools/art_prompts.json 의 항목 중 assets/raw/<id>.png 가 없는 것만 생성합니다.
 - id를 주면 그 항목만 (이미 있어도) 다시 생성합니다.
"""
import json, os, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "assets", "raw")
MODEL = "gpt-6.2-sol"


def run(item, style):
    out_rel = f"./assets/raw/{item['id']}.png"
    prompt = (style + item["prompt"] + ". Generate exactly one image. After generating, copy the generated PNG file to "
              + out_rel + " (overwrite if it exists) and reply with the saved path in one line.")
    tmp = tempfile.mkdtemp()
    last = os.path.join(tmp, "last.md")
    t0 = time.time()
    with open(os.path.join(tmp, "log.txt"), "w", encoding="utf-8") as log:
        p = subprocess.run(
            ["codex", "exec", "-m", MODEL, "-s", "workspace-write", "--skip-git-repo-check", "--ephemeral",
             "--color", "never", "-C", ROOT, "-o", last, prompt],
            stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT, shell=(os.name == "nt"),
        )
    ok = os.path.exists(os.path.join(RAW, item["id"] + ".png"))
    err = ""
    if not ok:
        with open(os.path.join(tmp, "log.txt"), encoding="utf-8", errors="replace") as f:
            err = " | ".join(l.strip() for l in f if "ERROR" in l)[:300]
    print(f"{'OK  ' if ok else 'FAIL'} {item['id']:<16} {time.time() - t0:5.0f}s exit={p.returncode} {err}", flush=True)
    return ok


def main():
    args = sys.argv[1:]
    jobs = 5
    if "--jobs" in args:
        i = args.index("--jobs"); jobs = int(args[i + 1]); del args[i:i + 2]
    with open(os.path.join(ROOT, "tools", "art_prompts.json"), encoding="utf-8") as f:
        spec = json.load(f)
    os.makedirs(RAW, exist_ok=True)
    items = [it for it in spec["items"] if (it["id"] in args) if args] if args else \
            [it for it in spec["items"] if not os.path.exists(os.path.join(RAW, it["id"] + ".png"))]
    print(f"generating {len(items)} images with {jobs} parallel jobs", flush=True)
    with ThreadPoolExecutor(max_workers=jobs) as ex:
        results = list(ex.map(lambda it: run(it, spec["styles"][it["style"]]), items))
    print(f"done: {sum(results)}/{len(results)} ok", flush=True)


if __name__ == "__main__":
    main()
