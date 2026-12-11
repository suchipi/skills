#!/bin/sh
# Usage: contact-sheet.sh <video> <out.png> [seconds between frames, default 2.5]
set -e
video="$1"
out="$2"
every="${3:-2.5}"
duration=$(ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "$video")
rows=$(awk -v d="$duration" -v e="$every" 'BEGIN { n = int(d / e) + 1; print int((n + 3) / 4) }')
mkdir -p "$(dirname "$out")"
ffmpeg -y -v error -i "$video" -vf "fps=1/$every,scale=720:-1,tile=4x$rows" -frames:v 1 "$out"
echo "$out ($duration s, one frame every $every s)"
