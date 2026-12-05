import argparse
import json
import os
import socket
import subprocess
import sys
import time
import urllib.request
from pathlib import Path
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
BASELINE_DIR = ROOT / "tests" / "visual-baseline"
CURRENT_DIR = ROOT / "tests" / "visual-current"

VIEWPORTS = [
    ("1280x800", 1280, 800),
    ("1720x1080", 1720, 1080),
    ("390x844", 390, 844),
]

LANGUAGES = [
    ("en", "EN"),
    ("hinglish", "Hinglish"),
    ("hi", "हिंदी"),
]

# Preset button index order in SCENARIO_PRESETS: 0=high, 1=caution, 2=safe
SEVERITIES = [
    ("high", 0),
    ("caution", 1),
    ("safe", 2),
]


def wait_for_server(url: str, timeout_sec: float = 30.0) -> None:
    deadline = time.time() + timeout_sec
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=2) as resp:
                if resp.status < 500:
                    return
        except Exception:
            pass
        time.sleep(0.3)
    raise RuntimeError(f"Timed out waiting for Vite server at {url}")


def collect_dom_snapshot(page) -> dict:
    return page.evaluate(
        """() => {
            const docEl = document.documentElement;
            const header = document.querySelector('header');
            const main = document.querySelector('main');
            const footer = document.querySelector('footer');
            const pod = document.getElementById('check');
            const sections = Array.from(document.querySelectorAll('main > section, main > div'));
            return {
                innerWidth: window.innerWidth,
                scrollWidth: docEl.scrollWidth,
                overflowPx: Math.max(0, docEl.scrollWidth - window.innerWidth),
                headerRect: header ? header.getBoundingClientRect().toJSON() : null,
                mainRect: main ? main.getBoundingClientRect().toJSON() : null,
                podRect: pod ? pod.getBoundingClientRect().toJSON() : null,
                footerRect: footer ? footer.getBoundingClientRect().toJSON() : null,
                sectionCount: sections.length,
                sectionTops: sections.map(s => Math.round(s.getBoundingClientRect().top + window.scrollY)),
                h1Text: document.querySelector('h1')?.innerText?.trim() || '',
                bodyClass: document.body.className,
            };
        }"""
    )


def collect_verdict_snapshot(page) -> dict:
    return page.evaluate(
        """() => {
            const card = document.getElementById('check')?.parentElement?.nextElementSibling;
            if (!card) return { found: false };
            const rect = card.getBoundingClientRect();
            const heading = card.querySelector('h3');
            const tiles = card.querySelectorAll('.grid > div');
            const reasons = card.querySelectorAll('ul li');
            return {
                found: true,
                width: Math.round(rect.width),
                height: Math.round(rect.height),
                headingTag: heading ? heading.tagName : null,
                tileCount: tiles.length,
                reasonCount: reasons.length,
                hasRing: Boolean(card.querySelector('svg circle')),
                overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
            };
        }"""
    )


def image_diff_percent(img_a_path: Path, img_b_path: Path) -> float:
    with Image.open(img_a_path) as a, Image.open(img_b_path) as b:
        a_rgb = a.convert("RGB")
        b_rgb = b.convert("RGB")
        if a_rgb.size != b_rgb.size:
            return 100.0
        diff = ImageChops.difference(a_rgb, b_rgb)
        # Count pixels where any channel differs by > 12 (anti-aliasing / subpixel tolerance)
        data = diff.get_flattened_data() if hasattr(diff, "get_flattened_data") else diff.getdata()
        changed = sum(1 for r, g, bl in data if r > 12 or g > 12 or bl > 12)
        total = a_rgb.size[0] * a_rgb.size[1]
        return round((changed / max(1, total)) * 100.0, 3)


def run_capture(mode: str, url: str) -> int:
    out_dir = BASELINE_DIR if mode == "baseline" else CURRENT_DIR
    out_dir.mkdir(parents=True, exist_ok=True)

    failures: list[str] = []
    report: dict = {"mode": mode, "viewports": {}, "verdicts": {}, "errors": []}

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        try:
            for vp_name, width, height in VIEWPORTS:
                context = browser.new_context(
                    viewport={"width": width, "height": height},
                    reduced_motion="reduce",
                )
                page = context.new_page()
                console_errors: list[str] = []
                page_errors: list[str] = []
                failed_requests: list[str] = []

                page.on(
                    "console",
                    lambda msg: console_errors.append(msg.text)
                    if msg.type == "error"
                    else None,
                )
                page.on("pageerror", lambda err: page_errors.append(str(err)))
                page.on(
                    "requestfailed",
                    lambda req: failed_requests.append(f"FAILED {req.method} {req.url}"),
                )
                page.on(
                    "response",
                    lambda resp: failed_requests.append(
                        f"HTTP {resp.status} {resp.url}"
                    )
                    if resp.status >= 400
                    else None,
                )

                page.goto(url, wait_until="networkidle", timeout=25000)
                page.evaluate("document.fonts && document.fonts.ready")
                # Warm reload so Google Fonts are cached before Framer Motion useScroll measures layout
                page.reload(wait_until="networkidle", timeout=25000)
                page.evaluate("document.fonts && document.fonts.ready")
                page.wait_for_timeout(1600)
                page.evaluate("window.scrollTo(0, 0); window.dispatchEvent(new Event('scroll')); window.dispatchEvent(new Event('resize'));")
                page.wait_for_timeout(200)

                dom_snap = collect_dom_snapshot(page)
                shot_path = out_dir / f"landing_{vp_name}.png"
                page.screenshot(path=str(shot_path), full_page=False, animations="disabled")

                if dom_snap["overflowPx"] > 0:
                    failures.append(
                        f"Horizontal overflow at {vp_name}: {dom_snap['overflowPx']}px"
                    )
                if console_errors:
                    failures.append(f"Console errors at {vp_name}: {console_errors}")
                if page_errors:
                    failures.append(f"Page errors at {vp_name}: {page_errors}")
                if failed_requests:
                    failures.append(f"Failed requests at {vp_name}: {failed_requests}")

                report["viewports"][vp_name] = {
                    "dom": dom_snap,
                    "consoleErrors": len(console_errors),
                    "pageErrors": len(page_errors),
                    "failedRequests": len(failed_requests),
                }
                context.close()

            # Test all 3 languages x 3 severities at 1280x800
            context = browser.new_context(
                viewport={"width": 1280, "height": 800},
                reduced_motion="reduce",
            )
            page = context.new_page()
            console_errors = []
            page_errors = []
            failed_requests = []
            page.on(
                "console",
                lambda msg: console_errors.append(msg.text)
                if msg.type == "error"
                else None,
            )
            page.on("pageerror", lambda err: page_errors.append(str(err)))
            page.on(
                "requestfailed",
                lambda req: failed_requests.append(f"FAILED {req.method} {req.url}"),
            )
            page.on(
                "response",
                lambda resp: failed_requests.append(f"HTTP {resp.status} {resp.url}")
                if resp.status >= 400
                else None,
            )

            page.goto(url, wait_until="networkidle", timeout=25000)
            page.evaluate("document.fonts && document.fonts.ready")
            page.wait_for_timeout(300)

            for lang_code, lang_label in LANGUAGES:
                lang_btn = page.locator(
                    f'div[aria-label="Language switcher"] button:has-text("{lang_label}")'
                )
                lang_btn.click()
                page.wait_for_timeout(200)

                for sev_name, preset_idx in SEVERITIES:
                    # Preset buttons inside #check
                    preset_btns = page.locator("#check form > div:last-child button")
                    preset_btns.nth(preset_idx).scroll_into_view_if_needed()
                    preset_btns.nth(preset_idx).click()

                    # Wait for result card to settle (950ms min spinner + live API / 25s client fallback)
                    page.wait_for_timeout(1100)
                    page.wait_for_selector(
                        'button:has-text("Inspect Technical Details"), button:has-text("Technical Details Dekhein"), button:has-text("तकनीकी विवरण देखें")',
                        timeout=28000,
                    )
                    page.wait_for_timeout(350)

                    verdict_snap = collect_verdict_snapshot(page)
                    verdict_col = page.locator("#check").locator("..").locator("xpath=following-sibling::div[1]")
                    shot_path = out_dir / f"verdict_{lang_code}_{sev_name}.png"
                    verdict_col.screenshot(path=str(shot_path), animations="disabled")

                    if verdict_snap.get("overflowPx", 1) > 0:
                        failures.append(
                            f"Overflow in verdict {lang_code}/{sev_name}: {verdict_snap['overflowPx']}px"
                        )
                    if not verdict_snap.get("found"):
                        failures.append(f"Verdict card missing in {lang_code}/{sev_name}")

                    report["verdicts"][f"{lang_code}_{sev_name}"] = verdict_snap

            if console_errors:
                failures.append(f"Verdict flow console errors: {console_errors}")
            if page_errors:
                failures.append(f"Verdict flow page errors: {page_errors}")
            if failed_requests:
                failures.append(f"Verdict flow failed requests: {failed_requests}")

            context.close()
        finally:
            browser.close()

    snap_file = out_dir / "snapshot.json"
    snap_file.write_text(json.dumps(report, indent=2), encoding="utf-8")

    if mode == "compare":
        base_snap_file = BASELINE_DIR / "snapshot.json"
        if not base_snap_file.exists():
            print("ERROR: Baseline snapshot missing. Run with --baseline first.", file=sys.stderr)
            return 2
        base_report = json.loads(base_snap_file.read_text(encoding="utf-8"))

        for vp_name, _, _ in VIEWPORTS:
            b_dom = base_report["viewports"][vp_name]["dom"]
            c_dom = report["viewports"][vp_name]["dom"]
            if b_dom["sectionCount"] != c_dom["sectionCount"]:
                failures.append(
                    f"Section count changed at {vp_name}: {b_dom['sectionCount']} -> {c_dom['sectionCount']}"
                )
            for key_rect in ("headerRect", "mainRect", "podRect", "footerRect"):
                br = b_dom.get(key_rect)
                cr = c_dom.get(key_rect)
                if br and cr:
                    for dim in ("x", "y", "width", "height"):
                        if abs(br[dim] - cr[dim]) > 1.5:
                            failures.append(
                                f"{key_rect}.{dim} shifted at {vp_name}: {br[dim]} -> {cr[dim]}"
                            )
            b_img = BASELINE_DIR / f"landing_{vp_name}.png"
            c_img = CURRENT_DIR / f"landing_{vp_name}.png"
            diff_pct = image_diff_percent(b_img, c_img)
            report["viewports"][vp_name]["pixelDiffPct"] = diff_pct
            # Allow <=2.0% subpixel transform variance from scroll-linked ribbon while DOM rects are locked <=1.5px
            if diff_pct > 2.0:
                failures.append(f"Landing pixel diff too high at {vp_name}: {diff_pct}%")

        for lang_code, _ in LANGUAGES:
            for sev_name, _ in SEVERITIES:
                key = f"{lang_code}_{sev_name}"
                b_v = base_report["verdicts"][key]
                c_v = report["verdicts"][key]
                if b_v["width"] != c_v["width"]:
                    failures.append(f"Verdict card width changed for {key}: {b_v['width']} -> {c_v['width']}")
                if b_v["headingTag"] != c_v["headingTag"]:
                    failures.append(f"Verdict heading tag changed for {key}")
                if b_v["tileCount"] != c_v["tileCount"]:
                    failures.append(f"Verdict tile count changed for {key}: {b_v['tileCount']} -> {c_v['tileCount']}")
                if not c_v["hasRing"]:
                    failures.append(f"Verdict risk ring missing for {key}")

        snap_file.write_text(json.dumps(report, indent=2), encoding="utf-8")

    print(json.dumps({"mode": mode, "failures": failures, "summary": {
        "viewports": {k: {"overflowPx": v["dom"]["overflowPx"], "pixelDiffPct": v.get("pixelDiffPct")} for k, v in report["viewports"].items()},
        "verdictStatesChecked": len(report["verdicts"]),
    }}, indent=2))

    if failures:
        print("VISUAL REGRESSION FAILED:", file=sys.stderr)
        for f in failures:
            print(" -", f, file=sys.stderr)
        return 1
    print(f"VISUAL REGRESSION PASSED ({mode})")
    return 0


def is_port_in_use(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.3)
        return s.connect_ex(("127.0.0.1", port)) == 0


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--baseline", action="store_true")
    parser.add_argument("--url", default="")
    args = parser.parse_args()

    default_port = int(os.environ.get("VERIFY_UI_PORT", "5174" if is_port_in_use(5173) else "5173"))
    target_url = args.url or f"http://localhost:{default_port}"

    child_env = os.environ.copy()
    child_env["FORCE_RULES"] = "true"
    child_env["GEMINI_API_KEY"] = "your_key_here"

    proc = subprocess.Popen(
        ["npx", "vite", "--port", str(default_port)],
        cwd=str(ROOT),
        env=child_env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        shell=(os.name == "nt"),
    )
    try:
        wait_for_server(target_url, timeout_sec=30.0)
        # Verify real Vite dev middleware endpoints (/api/health + /api/analyze) match handler contracts
        with urllib.request.urlopen(f"{target_url}/api/health", timeout=12) as h_resp:
            if h_resp.status != 200:
                print(f"ERROR: /api/health returned HTTP {h_resp.status}", file=sys.stderr)
                return 1
            h_json = json.loads(h_resp.read().decode("utf-8"))
            if "sdkVersion" not in h_json or "modelChain" not in h_json:
                print(f"ERROR: /api/health missing expected keys: {h_json}", file=sys.stderr)
                return 1
        req = urllib.request.Request(
            f"{target_url}/api/analyze",
            data=json.dumps({"text": "CBI digital arrest transfer Rs 50,000 now", "language": "en"}).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=15) as a_resp:
            if a_resp.status != 200:
                print(f"ERROR: /api/analyze returned HTTP {a_resp.status}", file=sys.stderr)
                return 1
            a_json = json.loads(a_resp.read().decode("utf-8"))
            if a_json.get("severity") != "high":
                print(f"ERROR: /api/analyze returned unexpected severity: {a_json}", file=sys.stderr)
                return 1

        mode = "baseline" if args.baseline else "compare"
        return run_capture(mode, target_url)
    finally:
        if os.name == "nt":
            subprocess.run(
                ["taskkill", "/F", "/T", "/PID", str(proc.pid)],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
        else:
            proc.terminate()
            try:
                proc.wait(timeout=5)
            except Exception:
                proc.kill()


if __name__ == "__main__":
    sys.exit(main())
