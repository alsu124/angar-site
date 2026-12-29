#!/bin/bash
# Обновляет сайт и запускает бота для разбора бизнеса. Запуск от root: bash bot.sh ДОМЕН [--new-key | --new-telegram | --new-group]
# Ключи DeepSeek и Telegram вводятся здесь и хранятся только на сервере, в /etc/angar-bot.env
set -euo pipefail
D="${1:-}"; HERE="$(cd "$(dirname "$0")" && pwd)"; ENVF=/etc/angar-bot.env; APP=/opt/angar-bot; SNIP=/etc/nginx/snippets/angar-bot.conf
bash "$HERE/install.sh" "$D"
CONF="/etc/nginx/sites-available/$D"; echo; echo "== Бот"
command -v python3 >/dev/null || { apt-get update -q && DEBIAN_FRONTEND=noninteractive apt-get install -y -q python3; }
mkdir -p "$APP" /etc/nginx/snippets; install -m 755 "$HERE/bot/bot.py" "$APP/bot.py"
touch "$ENVF"; chmod 600 "$ENVF"; IN="${TTY_IN:-/dev/tty}"; MODE="${2:-}"
get(){ sed -n "s/^$1=//p" "$ENVF" | head -1; }
put(){ ( umask 077; { grep -v "^$1=" "$ENVF" || true; printf '%s=%s\n' "$1" "$2"; } > "$ENVF.new"; mv "$ENVF.new" "$ENVF" ); }
ask(){ printf '%s' "$1"; K=; IFS= read -rs K <&3 || true; echo; K="$(printf %s "$K" | tr -cd 'A-Za-z0-9_:-')"; }
exec 3< "$IN"
if [ -z "$(get DEEPSEEK_API_KEY)" ] || [ "$MODE" = --new-key ]; then
  for i in 1 2 3; do
    ask 'Вставьте ключ DeepSeek и нажмите Enter (на экране он не появится): '; echo "Получено символов: ${#K}. Проверяю…"
    if [ -n "$K" ] && DEEPSEEK_API_KEY="$K" python3 "$APP/bot.py" check; then put DEEPSEEK_API_KEY "$K"; break; fi
    [ "$i" = 3 ] && { echo "Ключ не сохранён. Сайт работает как раньше."; exit 1; }
  done
fi
if [ -z "$(get TG_TOKEN)" ] || [ "$MODE" = --new-telegram ]; then
  for i in 1 2 3; do
    ask 'Вставьте ключ Telegram-бота и нажмите Enter (или просто Enter, чтобы пропустить): '
    [ -z "$K" ] && { echo "Telegram пока пропускаю."; break; }
    echo "Получено символов: ${#K}. Проверяю…"
    if TG_TOKEN="$K" python3 "$APP/bot.py" tgcheck; then put TG_TOKEN "$K"; break; fi
  done
fi
K=; exec 3<&-
if [ -z "$(get TG_CODE)" ] || [ "$MODE" = --new-group ]; then put TG_CODE "$(python3 -c 'import secrets; print(secrets.randbelow(90000000) + 10000000)')"; fi
if [ -z "$(get PORT)" ]; then for P in $(seq 5017 5040); do ss -ltnH "( sport = :$P )" | grep -q . || break; done; put PORT "$P"; fi
PORT="$(get PORT)"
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
rm -f "$SNIP"; for P in razgovor lead; do cat >> "$SNIP" <<N
location = /api/$P {
  proxy_pass http://127.0.0.1:$PORT;
  proxy_set_header X-Real-IP \$remote_addr;
  proxy_read_timeout 180s;
  client_max_body_size 16k;
}
N
done
if ! grep -qF "$SNIP" "$CONF"; then
  cp "$CONF" "$CONF.bak"; sed -i "0,\#^ *root /var/www/$D;#s##&\n  include $SNIP;#" "$CONF"
  if ! grep -qF "$SNIP" "$CONF" || ! nginx -t -q; then mv "$CONF.bak" "$CONF"; echo "Не получилось подключить бота к nginx, настройка возвращена."; exit 1; fi
  rm -f "$CONF.bak"
fi
nginx -t -q; systemctl reload nginx
IP="$(ip -4 route get 1.1.1.1 | grep -oP 'src \K[0-9.]+')"; S=http; [ -d "/etc/letsencrypt/live/$D" ] && S=https
for i in $(seq 10); do sleep 1
  if curl -s --noproxy '*' -m 5 --resolve "$D:80:127.0.0.1" --resolve "$D:443:127.0.0.1" "$S://$D/api/razgovor" | grep -q '"hello"'; then
    A="http://$IP"; [ "$S" = https ] && A="https://$D"; echo "БОТ РАБОТАЕТ: $A/razbor/"
    if [ -z "$(get TG_TOKEN)" ]; then echo "Telegram: КЛЮЧ НЕ ВВЕДЁН, заявки никуда не приходят. Запустите команду ещё раз и вставьте ключ от @BotFather."; exit 0; fi
    export TG_TOKEN="$(get TG_TOKEN)" TG_CODE="$(get TG_CODE)"; linked(){ [ "$(python3 "$APP/bot.py" tgstatus)" = linked ]; }
    if ! linked; then N="$(python3 "$APP/bot.py" tgname)"
      echo; echo "ОСТАЛОСЬ ПРИВЯЗАТЬ ГРУППУ. Откройте ссылку и выберите группу команды:"; echo "https://t.me/$N?startgroup=$TG_CODE"
      echo "Если бот уже в группе, отправьте в неё одну строку (с именем бота, иначе он её не увидит):"; echo "/group@$N $TG_CODE"
      echo; echo "Жду до 5 минут, консоль не закрывайте…"
      for w in $(seq "${WAIT:-100}"); do linked && break; sleep 3; done; fi
    if linked; then python3 "$APP/bot.py" tgtest && echo "Telegram: ГРУППА ПРИВЯЗАНА, отправил в неё «Проверка связи»."
    else echo "Группа пока не привязана. Отправить строку можно и позже, бот её ждёт. Журнал бота:"; journalctl -u angar-bot -n 8 --no-pager -o cat || true; fi
    exit 0; fi; done
echo "Бот не отвечает. Последние строки журнала:"; journalctl -u angar-bot -n 15 --no-pager; exit 1
