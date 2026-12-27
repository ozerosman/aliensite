#!/bin/bash
# gonder.sh dal "baslik" govde.md : PR açar, birleştirir, Vercel yayınını bekler.
# main'deyken yerel değişikliklerden yeni dal açar; başka daldaysa o dalı gönderir (dal adı aynı olmalı).
set -e; cd "$(dirname "$0")/../.."; D=repos/ozerosman/aliensite
npm run build >/tmp/bl 2>&1 || { tail -5 /tmp/bl; echo DERLEME BOZUK; exit 1; }
if [ "$(git branch --show-current)" = main ]; then git checkout -q -b "$1"; fi
[ "$(git branch --show-current)" = "$1" ] || { echo "Dal $1 değil"; exit 1; }
git add -A; git diff --cached --quiet || git commit -qm "$2"
git -c push.negotiate=true push -q origin "$1"
N=$(gh api $D/pulls -f title="$2" -f head="$1" -f base=main -F body=@"$3" --jq .number); echo "PR $N"; sleep 12
gh api -X PUT $D/pulls/$N/merge -f merge_method=squash -f commit_title="$2 (#$N)" -f commit_message="" --jq .merged; sleep 4
git fetch -q; git checkout -q main; git reset -q --hard origin/main; git log -1 --format='%h %s'
for i in $(seq 12); do sleep 15; S=$(gh api $D/commits/$(git rev-parse HEAD)/status --jq .state); [ "$S" = pending ] || break; done; echo "Yayın: $S"
