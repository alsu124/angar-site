#!/bin/bash
# Ставит или обновляет сайт на сервере с Ubuntu/Debian и nginx. Запуск от root: bash install.sh ДОМЕН
# Создаёт только /var/www/ДОМЕН и настройку nginx для этого домена, другие сайты не трогает.
set -euo pipefail
D="${1:-}"; [[ "$D" =~ ^([a-z0-9-]+\.)+[a-z]{2,}$ ]] || { echo "Укажите домен: bash install.sh example.ru"; exit 1; }
[ "$(id -u)" = 0 ] || { echo "Запустите от root"; exit 1; }
SRC="$(cd "$(dirname "$0")" && pwd)/site"; WWW="/var/www/$D"; CONF="/etc/nginx/sites-available/$D"; mkdir -p /var/www
if ! command -v nginx >/dev/null; then
  if ss -ltnH '( sport = :80 or sport = :443 )' | grep -q .; then
    echo "Порт 80 или 443 занят другой программой, nginx не ставлю:"; ss -ltnpH '( sport = :80 or sport = :443 )'; exit 1; fi
  apt-get update -q && DEBIAN_FRONTEND=noninteractive apt-get install -y -q nginx
fi
# -R, а не -r: в sites-enabled лежат ссылки, без -R grep их пропускает
OTHER="$(grep -RlsE "server_name([^;]*[[:space:]])?[[:space:]]*(www\.)?${D//./\\.}[[:space:];]" /etc/nginx/sites-enabled /etc/nginx/conf.d | grep -vxF "/etc/nginx/sites-enabled/$D" || true)"
if [ -n "$OTHER" ]; then echo "Домен $D уже настроен здесь:"; echo "$OTHER"; echo "Ничего не меняю."; exit 1; fi
if [ -e "$WWW" ] && [ ! -e "$WWW/.angar" ]; then echo "$WWW уже занята другим сайтом. Ничего не меняю."; exit 1; fi
NEW="$(mktemp -d "$WWW.new.XXXX")"; cp -R "$SRC/." "$NEW/"; touch "$NEW/.angar"
grep -rlI __SITE_URL__ "$NEW" | xargs -r sed -i "s#__SITE_URL__#https://$D#g"; chmod -R a+rX "$NEW"
rm -rf "$WWW.old"; [ -e "$WWW" ] && mv "$WWW" "$WWW.old"; mv "$NEW" "$WWW"       # прошлая версия остаётся в .old
if [ ! -e "$CONF" ]; then
  cat > "$CONF" <<N
server {
  listen 80;
  server_name $D www.$D;
  root $WWW;
  index index.html;
  error_page 404 /404.html;
  location / { try_files \$uri \$uri/ =404; }
  location ~ \.mjs\$ { types { } default_type text/javascript; }
  location /api/ { default_type application/json; try_files \$uri =404; }
  location ~ /\. { deny all; }
  location ^~ /.well-known/acme-challenge/ { }
}
N
  ln -sfn "$CONF" "/etc/nginx/sites-enabled/$D"
  nginx -t || { rm -f "/etc/nginx/sites-enabled/$D" "$CONF"; echo "Ошибка настройки, она отменена."; exit 1; }
fi
nginx -t -q; systemctl reload nginx 2>/dev/null || systemctl start nginx
echo "Файлы на месте: $WWW"
if [ ! -d "/etc/letsencrypt/live/$D" ]; then
  T="$(head -c 12 /dev/urandom | od -An -tx1 | tr -d ' \n')"; echo "$T" > "$WWW/angar-check.txt"
  GOT="$(curl -s --noproxy '*' -m 10 "http://$D/angar-check.txt" || true)"; rm -f "$WWW/angar-check.txt"
  if [ "$GOT" != "$T" ]; then
    echo "Домен $D ведёт не на этот сервер, а на: $(getent ahostsv4 "$D" | awk '{print $1}' | sort -u | xargs)"
    echo "Файлы на месте, HTTPS не включаю. Исправьте A-запись домена и запустите ещё раз."; exit 1; fi
  command -v certbot >/dev/null || DEBIAN_FRONTEND=noninteractive apt-get install -y -q certbot python3-certbot-nginx
  W=(); getent hosts "www.$D" >/dev/null && W=(-d "www.$D")
  certbot --nginx -d "$D" "${W[@]}" --non-interactive --agree-tos --register-unsafely-without-email --redirect \
    || { echo "HTTPS не включён, причина выше. Исправьте и запустите ещё раз."; exit 1; }
fi
echo "Готово: https://$D/"
