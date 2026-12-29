#!/bin/bash
# Обновляет сайт и запускает бота для разбора бизнеса. Запуск от root: bash bot.sh ДОМЕН [--new-key]
# Ключ DeepSeek вводится здесь и хранится только на сервере, в /etc/angar-bot.env
set -euo pipefail
D="${1:-}"; HERE="$(cd "$(dirname "$0")" && pwd)"; ENVF=/etc/angar-bot.env; APP=/opt/angar-bot; SNIP=/etc/nginx/snippets/angar-bot.conf
bash "$HERE/install.sh" "$D"
CONF="/etc/nginx/sites-available/$D"; echo; echo "== Бот"
command -v python3 >/dev/null || { apt-get update -q && DEBIAN_FRONTEND=noninteractive apt-get install -y -q python3; }
mkdir -p "$APP" /etc/nginx/snippets; install -m 755 "$HERE/bot/bot.py" "$APP/bot.py"
if [ ! -s "$ENVF" ] || [ "${2:-}" = --new-key ]; then
  for i in 1 2 3; do
    printf 'Вставьте ключ DeepSeek и нажмите Enter (на экране он не появится): '; IFS= read -rs K < "${TTY_IN:-/dev/tty}"; echo
    K="$(printf %s "$K" | tr -cd 'A-Za-z0-9_-')"; echo "Получено символов: ${#K}. Проверяю…"
    if [ -n "$K" ] && DEEPSEEK_API_KEY="$K" python3 "$APP/bot.py" check; then break; fi
    [ "$i" = 3 ] && { echo "Бот не запущен. Сайт работает как раньше."; exit 1; }
  done
  PORT="$(sed -n 's/^PORT=//p' "$ENVF" 2>/dev/null || true)"
  if [ -z "$PORT" ]; then for PORT in $(seq 5017 5040); do ss -ltnH "( sport = :$PORT )" | grep -q . || break; done; fi
  OLD="$(grep -vE '^(DEEPSEEK_API_KEY|PORT)=' "$ENVF" 2>/dev/null || true)"
  ( umask 077; printf 'DEEPSEEK_API_KEY=%s\nPORT=%s\n%s\n' "$K" "$PORT" "$OLD" > "$ENVF.new"; mv "$ENVF.new" "$ENVF" ); unset K
fi
PORT="$(sed -n 's/^PORT=//p' "$ENVF")"
cat > /etc/systemd/system/angar-bot.service <<U
[Unit]
Description=Angar: razbor biznesa s II
After=network-online.target
Wants=network-online.target
[Service]
ExecStart=/usr/bin/python3 -I $APP/bot.py serve
EnvironmentFile=$ENVF
DynamicUser=yes
StateDirectory=angar-bot
StateDirectoryMode=0700
UMask=0077
ProtectHome=yes
PrivateDevices=yes
MemoryMax=250M
Restart=always
RestartSec=3
[Install]
WantedBy=multi-user.target
U
systemctl daemon-reload; systemctl enable -q angar-bot; systemctl restart angar-bot
cat > "$SNIP" <<N
location = /api/razgovor {
  proxy_pass http://127.0.0.1:$PORT;
  proxy_set_header X-Real-IP \$remote_addr;
  proxy_read_timeout 180s;
  client_max_body_size 16k;
}
N
if ! grep -qF "$SNIP" "$CONF"; then
  cp "$CONF" "$CONF.bak"; sed -i "0,\#^ *root /var/www/$D;#s##&\n  include $SNIP;#" "$CONF"
  if ! grep -qF "$SNIP" "$CONF" || ! nginx -t -q; then mv "$CONF.bak" "$CONF"; echo "Не получилось подключить бота к nginx, настройка возвращена."; exit 1; fi
  rm -f "$CONF.bak"
fi
nginx -t -q; systemctl reload nginx
IP="$(ip -4 route get 1.1.1.1 | grep -oP 'src \K[0-9.]+')"; S=http; [ -d "/etc/letsencrypt/live/$D" ] && S=https
for i in $(seq 10); do sleep 1
  if curl -s --noproxy '*' -m 5 --resolve "$D:80:127.0.0.1" --resolve "$D:443:127.0.0.1" "$S://$D/api/razgovor" | grep -q '"hello"'; then
    A="http://$IP"; [ "$S" = https ] && A="https://$D"; echo "БОТ РАБОТАЕТ: $A/razbor/"; exit 0; fi; done
echo "Бот не отвечает. Последние строки журнала:"; journalctl -u angar-bot -n 15 --no-pager; exit 1
