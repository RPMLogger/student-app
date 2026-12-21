#!/bin/sh
# One-time install of the tools strum-prep needs (~700 MB: Demucs, PyTorch, librosa),
# into ~/.strum-prep so they stay put. The vocal-splitting model (~80 MB) downloads on the first run.
set -e
mkdir -p "$HOME/.strum-prep"
python3 -m venv "$HOME/.strum-prep/venv"
"$HOME/.strum-prep/venv/bin/pip" install -q --upgrade pip
"$HOME/.strum-prep/venv/bin/pip" install -q demucs librosa soundfile
echo "Installed. Use: $(cd "$(dirname "$0")" && pwd)/strum-prep \"Song.mp3\" \"Song.strumsing.json\""
