#!/bin/sh
# Runs the thirteen independent parts at once. Logs and screenshots go to test-output/.
cd "$(dirname "$0")" && mkdir -p test-output || exit 1
for p in rules play app daily skill alive office attic items learn clip bot look; do (timeout 60 node test.js $p >test-output/$p.log 2>&1; echo "== $p exit $?" >>test-output/$p.log) & done; wait
cd test-output && cat rules.log play.log app.log daily.log skill.log alive.log office.log attic.log items.log learn.log clip.log bot.log look.log
! grep -q '^== .* exit [^0]' rules.log play.log app.log daily.log skill.log alive.log office.log attic.log items.log learn.log clip.log bot.log look.log
