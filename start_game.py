"""Zero-dependency HTTP & standalone app-window launcher for 《孤城残雪》."""
import functools
import http.server
import os
import shutil
import socket
import socketserver
import subprocess
import sys
import threading
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def find_free_port(start: int = 8765) -> int:
    for port in range(start, start + 50):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            if s.connect_ex(("127.0.0.1", port)) != 0:
                return port
    return 0


def find_chromium_exe() -> str | None:
    for cmd in ("msedge", "msedge.exe", "chrome", "chrome.exe", "chromium"):
        found = shutil.which(cmd)
        if found:
            return found

    local_app = os.environ.get("LOCALAPPDATA", "")
    candidates = [
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    ]
    if local_app:
        candidates.extend([
            str(Path(local_app) / "Microsoft" / "Edge" / "Application" / "msedge.exe"),
            str(Path(local_app) / "Google" / "Chrome" / "Application" / "chrome.exe"),
        ])
    for path in candidates:
        if os.path.exists(path):
            return path
    return None


def launch_game_window(url: str, force_browser: bool = False):
    if not force_browser:
        exe = find_chromium_exe()
        if exe:
            try:
                subprocess.Popen([exe, f"--app={url}", "--start-maximized"])
                print(f"已通过独立应用窗口启动（屏蔽标签页快捷键）: {exe}")
                return
            except OSError as exc:
                print(f"独立窗口启动失败，回退系统默认浏览器: {exc}")
    webbrowser.open(url)


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def main():
    force_browser = "--browser" in sys.argv[1:]
    port = find_free_port(8765)
    handler = functools.partial(QuietHandler, directory=str(ROOT))
    with socketserver.TCPServer(("127.0.0.1", port), handler) as httpd:
        url = f"http://127.0.0.1:{port}/index.html"
        print(f"《孤城残雪》本地服务已启动: {url}")
        print("提示：进入战斗将自动尝试开启全屏锁键，[F9] 可随时开关全屏，建议 [C] 键下蹲。")
        print("按 Ctrl+C 结束服务。")
        threading.Timer(0.6, lambda: launch_game_window(url, force_browser)).start()
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n服务已关闭。")


if __name__ == "__main__":
    main()
