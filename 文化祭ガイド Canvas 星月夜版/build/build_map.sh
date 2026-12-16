#!/bin/sh
# data/map.js を作り直す。トレース結果 (geo/*.json) と data/festival.js を読み、out/ に中間ファイルを書く。
set -e
cd "$(dirname "$0")"
python3 campus_convert.py
python3 integrate.py "$@" --report
python3 navbuild.py
python3 assemble.py
python3 yard.py
python3 lobby.py
