#!/usr/bin/env bash
# Opdaterer appen på serveren til den nyeste version fra GitHub.
# Køres på serveren som brugeren pudseren:  sudo -u pudseren /srv/pudseren/deploy/deploy.sh
# Stopper ved første fejl (set -e), så en halv opdatering ikke bliver sat i drift.
set -euo pipefail
cd /srv/pudseren

echo "1/4 Henter den nyeste kode"
git pull --ff-only

echo "2/4 Installerer pakker"
npm ci

echo "3/4 Bygger Vue-appen"
npm run build

echo "4/4 Opdaterer databasen"
npm run db:migrate

echo "Færdig. Genstart API'et med: sudo systemctl restart pudseren"
