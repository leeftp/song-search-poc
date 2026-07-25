#!/usr/bin/env python3
"""index.html / css / js を1つのHTMLファイルにまとめる。

生成したファイルはダブルクリックするだけでアプリとして開ける(サーバー不要)。
--data に資産データJSONを渡すと、その内容を初期データとして埋め込む。

  python3 build_standalone.py                                  # データなし
  python3 build_standalone.py --data private/my-data.json      # データ埋め込み
  python3 build_standalone.py --data private/my-data.json -o ~/年間資産.html
"""
import argparse
import json
import re
from pathlib import Path

BASE = Path(__file__).resolve().parent


def inline_assets(html: str, data_json: str | None) -> str:
    def css_repl(m: re.Match) -> str:
        css = (BASE / m.group(1)).read_text(encoding="utf-8")
        return f"<style>\n{css}\n</style>"

    def js_repl(m: re.Match) -> str:
        src = m.group(1)
        if src.endswith("initial-data.js") and data_json is not None:
            body = f"const INITIAL_DATA = {data_json};"
        else:
            body = (BASE / src).read_text(encoding="utf-8")
        # </script> がJS文字列内にあるとHTMLパーサが早期終了するため退避する
        body = body.replace("</script", "<\\/script")
        return f"<script>\n{body}\n</script>"

    html = re.sub(r'<link rel="stylesheet" href="([^"]+)"\s*/?>', css_repl, html)
    html = re.sub(r'<script src="([^"]+)"></script>', js_repl, html)
    return html


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", help="埋め込む資産データJSONのパス")
    ap.add_argument("-o", "--output", default=str(BASE / "standalone.html"),
                    help="出力先HTML (既定: standalone.html)")
    args = ap.parse_args()

    data_json = None
    if args.data:
        raw = json.loads(Path(args.data).read_text(encoding="utf-8"))
        data_json = json.dumps(raw, ensure_ascii=False, indent=2)

    html = (BASE / "index.html").read_text(encoding="utf-8")
    out = Path(args.output)
    out.write_text(inline_assets(html, data_json), encoding="utf-8")

    note = "データ埋め込みあり" if data_json else "データなし(空のテンプレート)"
    print(f"生成しました: {out}  ({out.stat().st_size:,} bytes, {note})")
    if data_json:
        print("※ 個人データを含みます。公開リポジトリにコミットしないでください。")


if __name__ == "__main__":
    main()
