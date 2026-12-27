#!/bin/bash
# Tür denetimi, testler, derleme; ardından 4330'da önizleme. Depo kökünden çalıştır.
cd "$(dirname "$0")/../.."; pkill -f "astro preview"
npm run check 2>&1 | sed 's/\x1b\[[0-9;]*m//g' | grep -iE "error"
npm test 2>&1 | grep -E "^# (pass|fail)|^not ok"
npm run build 2>&1 | grep -E "page\(s\) built|rror" | head
(npx astro preview --port 4330 >/tmp/pv.log 2>&1 &); sleep 3
