# Opsætning af serveren

Produktionsserveren er en VPS hos Hetzner i Tyskland (EU), så data bliver i EU.

| | |
| --- | --- |
| Udbyder | Hetzner Cloud |
| Type | Delt vCPU, 1 vCPU, 1 GB RAM, 20 GB disk |
| System | Ubuntu 24.04 LTS |
| Login | Kun SSH-nøgle, brugeren `mikkel` |

IP-adressen står ikke her, fordi repoet kan blive offentligt.

## 1. Oprettelse

Serveren er oprettet i Hetzner Console med Ubuntu 24.04, offentlig IPv4 og IPv6,
og min offentlige SSH-nøgle (`~/.ssh/id_ed25519.pub`). Den private nøgle forlader aldrig min computer.

## 2. Opdatering og swap

```bash
apt update && apt upgrade -y
fallocate -l 2G /swapfile
chmod 600 /swapfile
mkswap /swapfile
swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
reboot
```

Serveren har kun 1 GB RAM. Swap på 2 GB forhindrer, at processer bliver stoppet,
når hukommelsen slipper op, fx når Vue-appen bygges.

## 3. Egen bruger i stedet for root

```bash
adduser mikkel
usermod -aG sudo mikkel
rsync --archive --chown=mikkel:mikkel ~/.ssh /home/mikkel
```

Det daglige arbejde sker som en almindelig bruger. Root-rettigheder lånes kun med `sudo`,
så en fejl eller et kompromitteret login ikke automatisk giver fuld kontrol.

## 4. Firewall

```bash
sudo ufw allow OpenSSH
sudo ufw enable
```

Alt er lukket udefra undtagen SSH. Web (80/443) åbnes, når Nginx installeres.
Databasen åbnes aldrig mod internettet.

## 5. SSH: kun nøgle, ingen root

```bash
printf 'PermitRootLogin no\nPasswordAuthentication no\n' | sudo tee /etc/ssh/sshd_config.d/01-pudseren.conf
sudo sshd -t && sudo systemctl restart ssh
```

Login med adgangskode og som root er slået fra. Det stopper automatiske angreb,
der prøver at gætte adgangskoder. Filen hedder `01-`, fordi SSH bruger den første værdi,
den finder, og Hetzners egen `50-cloud-init.conf` ellers ville vinde.

Testet: `ssh root@…` giver `Permission denied (publickey)`, `ssh mikkel@…` virker.

## 6. PostgreSQL

```bash
sudo apt install -y postgresql
sudo -u postgres psql -c "SHOW listen_addresses;"   # localhost
```

PostgreSQL 16 lytter kun på `localhost`, så databasen kan kun nås inde fra serveren.
Sammen med firewallen er den usynlig fra internettet.

### Brugere og databaser

| Database | Ejer | Bruges til |
| --- | --- | --- |
| `pudseren` | `pudseren` | Produktion (den rigtige app) |
| `pudseren_dev` | `pudseren_dev` | Udvikling fra min computer |
| `pudseren_test` | `pudseren_dev` | Automatiske tests (tømmes ved hver kørsel) |

```bash
openssl rand -hex 24   # én tilfældig adgangskode pr. bruger
sudo -u postgres createuser --pwprompt pudseren
sudo -u postgres createuser --pwprompt pudseren_dev
sudo -u postgres createdb -O pudseren pudseren
sudo -u postgres createdb -O pudseren_dev pudseren_dev
sudo -u postgres createdb -O pudseren_dev pudseren_test
```

Adgangskoderne skrives ved en prompt i stedet for i kommandoen, så de ikke havner i terminalens historik.
De ligger i en adgangskodemanager og i `.env`-filer, som git ignorerer.

### Mindste privilegium

```bash
sudo -u postgres psql \
  -c "REVOKE CONNECT ON DATABASE pudseren FROM PUBLIC;" \
  -c "REVOKE CONNECT ON DATABASE pudseren_dev FROM PUBLIC;" \
  -c "REVOKE CONNECT ON DATABASE pudseren_test FROM PUBLIC;"
```

Som standard må alle databasebrugere forbinde til alle databaser. Nu kan hver bruger kun forbinde
til sine egne. Udviklingsbrugeren kan altså ikke komme ind i produktionsdatabasen,
selv hvis dens adgangskode skulle slippe ud.

## 7. Domæne

Appen ligger på `pudseren.mikkelbrath.dk`. Domænet `mikkelbrath.dk` er købt hos Simply, og underdomænet
`pudseren` peger på serveren med to DNS-poster i Simplys kontrolpanel:

| Type | Navn | Værdi |
| --- | --- | --- |
| A | `pudseren` | serverens IPv4-adresse |
| AAAA | `pudseren` | serverens IPv6-adresse (den første i nettet, der ender på `::1`) |

Domænet er i mit eget navn og ligner ikke firmaets eget domæne, så appen ikke kan forveksles med firmaets hjemmeside.
Let's Encrypt kræver et domænenavn for at udstede et HTTPS-certifikat (trin 10).

Tjek fra min egen computer, at navnet peger på serveren (det kan tage op til et par timer):

```bash
dig +short pudseren.mikkelbrath.dk   # skal give serverens IP-adresse
```

## 8. Node.js og appen

```bash
# Node.js 24 fra NodeSource (Ubuntus egen version er for gammel)
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs git

# En systembruger, der kun kører appen. Den kan ikke logge ind.
sudo adduser --system --group --home /srv/pudseren pudseren
sudo -u pudseren git clone https://github.com/MRBrath93/Pudseren.git /srv/pudseren
```

Appen kører som sin egen bruger og ikke som `mikkel`. Bliver appen kompromitteret,
kan angriberen kun det, som brugeren `pudseren` kan: læse appens egne filer.

### Produktionens .env

```bash
sudo -u pudseren nano /srv/pudseren/server/.env
sudo chmod 600 /srv/pudseren/server/.env
```

```
PORT=3000
NODE_ENV=production
SESSION_SECRET=<ny tilfældig streng, ikke den samme som i udvikling>
ENCRYPTION_KEY=<ny nøgle, ikke den samme som i udvikling>
DATABASE_URL=postgres://pudseren:<adgangskode>@localhost:5432/pudseren
```

Produktionen har sine egne hemmeligheder. Kender nogen udviklingens nøgler, kan de ikke bruges i produktion.
`ENCRYPTION_KEY` gemmes også i adgangskodemanageren: mistes den, kan nøglekoderne ikke læses igen.

### Første opsætning

```bash
sudo -u pudseren /srv/pudseren/deploy/deploy.sh
```

Scriptet henter koden, installerer pakker, bygger Vue-appen og opretter tabellerne i databasen.

## 9. API'et som systemd-tjeneste

```bash
sudo cp /srv/pudseren/deploy/pudseren.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now pudseren
curl http://127.0.0.1:3000/api/health   # {"ok":true,"database":true}
```

systemd starter API'et, når serveren starter, og genstarter det, hvis det går ned.
Tjenesten må kun skrive i `/srv/pudseren` og kan ikke få flere rettigheder (se filen).
API'et lytter kun på `127.0.0.1`, så det kan ikke nås udefra uden om Nginx.

Logs: `journalctl -u pudseren -f`

## 10. Nginx og HTTPS

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
sudo cp /srv/pudseren/deploy/nginx-pudseren.conf /etc/nginx/sites-available/pudseren
sudo sed -i 's/DOMÆNE/pudseren.mikkelbrath.dk/' /etc/nginx/sites-available/pudseren
sudo ln -s /etc/nginx/sites-available/pudseren /etc/nginx/sites-enabled/
sudo rm /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx

sudo ufw allow 'Nginx Full'                  # åbner 80 og 443
sudo certbot --nginx -d pudseren.mikkelbrath.dk --redirect
```

Certbot sætter HTTPS op med HTTP/1.1. HTTP/2 slås til bagefter, så browseren kan hente alle filerne over én forbindelse i stedet for flere i kø (Lighthouse-målingen af dagens rute viste en mulig besparelse på ca. 1 sekund på mobil):

```bash
sudo sed -i -E 's/(listen [^;]*443 ssl)/\1 http2/' /etc/nginx/sites-available/pudseren
sudo nginx -t && sudo systemctl reload nginx
curl -sI --http2 https://pudseren.mikkelbrath.dk | head -1   # skal vise HTTP/2 200
```

Nginx viser den byggede Vue-app og sender `/api` videre til Express.
Certbot henter certifikatet, sætter HTTPS op og sender al trafik på http videre til https (`--redirect`).
Certifikatet fornyes automatisk. Test fornyelsen med `sudo certbot renew --dry-run`.

Testet:
- `https://pudseren.mikkelbrath.dk` viser log ind-siden med hængelås i browseren.
- `http://pudseren.mikkelbrath.dk` sendes videre til https.
- `curl -I https://pudseren.mikkelbrath.dk/api/health` viser `Strict-Transport-Security` (HSTS fra Helmet).

## 11. Nye adgangskoder til databasen

Udviklingens adgangskode har ligget i `.env` på min computer under hele udviklingen.
Før rigtige kundedata kommer i systemet, får begge databasebrugere nye adgangskoder.

```bash
openssl rand -hex 24          # ny adgangskode, gemmes i adgangskodemanageren
sudo -u postgres psql -c "\password pudseren"
sudo -u postgres psql -c "\password pudseren_dev"
```

`\password` spørger efter koden, så den ikke havner i terminalens historik.
Ret derefter `DATABASE_URL` i `/srv/pudseren/server/.env` og i `server/.env` på min computer,
og genstart API'et: `sudo systemctl restart pudseren`.

## 12. Brugere

```bash
cd /srv/pudseren
sudo -u pudseren npm run user:create   # chefen (rolle chef), medarbejderne og demobrugeren (rolle demo)
```

Chefen sætter to-faktor op ved første login. Demobrugerne er til censor og eksaminator:
de kan det samme som chefen, men uden to-faktor.

Før bedømmelsen lægges testkunderne ud, så medarbejderne har en arbejdsseddel hver hverdag
frem til eksamen, og chefen har rul, der ikke er godkendt endnu:

```bash
cd /srv/pudseren
sudo -u pudseren npm run db:demodata                       # til og med 10. januar 2027
sudo -u pudseren npm run db:demodata -- --til 2027-01-15   # en anden slutdato
```

Scriptet fjerner kun testkunderne (@eksempel.dk) og deres sedler og lægger dem ind igen.
Det kan køres igen, hvis censor eller eksaminator har ændret i data.

## 13. Opdatering

Når der er pushet ny kode til GitHub:

```bash
sudo -u pudseren /srv/pudseren/deploy/deploy.sh
sudo systemctl restart pudseren
```
