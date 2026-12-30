#!/bin/bash
cd /home/teo/programme/jdr || exit 1

# Ouvre le navigateur dès que l'application est prête (attend 2 minutes au plus)
(
  for i in $(seq 120); do
    if (exec 3<>/dev/tcp/127.0.0.1/4200) 2>/dev/null; then
      xdg-open http://localhost:4200
      break
    fi
    sleep 1
  done
) &

npm run partie