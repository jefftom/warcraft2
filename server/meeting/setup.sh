#!/bin/bash
# Makes a bare Ubuntu 24.04 into the meeting point for games over the internet, and brings one
# that runs up to date. Run as root; may be run again at any time:
#   setup.sh <name on the internet> [branch] [now]
# It leaves matches alone: while somebody plays, it only says so, unless told `now`.
set -euo pipefail
name=${1:?The name on the internet is missing}
branch=${2:-main}
when=${3:-}
repo=https://github.com/jefftom/warcraft2.git
home=/srv/meeting
export DEBIAN_FRONTEND=noninteractive

if [ "$when" != now ] && busy=$(curl -fsS -m 5 http://127.0.0.1:8081/now 2>/dev/null) && ! grep -q '"playing":0,' <<<"$busy"; then
  echo "Somebody is playing, nothing was changed: $busy"
  exit 3
fi

# Node.js and Caddy from their makers: Ubuntu's own are years old.
if [ ! -f /etc/apt/sources.list.d/caddy.list ]; then
  apt-get -qq update
  apt-get -qq install -y ca-certificates curl git gnupg >/dev/null
  curl -fsSL https://deb.nodesource.com/gpgkey/nodesource.gpg.key | gpg --dearmor --yes -o /usr/share/keyrings/nodesource.gpg
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor --yes -o /usr/share/keyrings/caddy.gpg
  echo "deb [signed-by=/usr/share/keyrings/nodesource.gpg] https://deb.nodesource.com/node_24.x nodistro main" >/etc/apt/sources.list.d/nodesource.list
  echo "deb [signed-by=/usr/share/keyrings/caddy.gpg] https://dl.cloudsmith.io/public/caddy/stable/deb/debian any-version main" >/etc/apt/sources.list.d/caddy.list
fi
apt-get -qq update
apt-get -qq install -y nodejs caddy unattended-upgrades >/dev/null

# Repairs come by themselves, at five in the morning in Chicago, with a restart if one is needed.
cat >/etc/apt/apt.conf.d/52meeting <<'END'
Unattended-Upgrade::Origins-Pattern:: "site=deb.nodesource.com";
Unattended-Upgrade::Origins-Pattern:: "site=dl.cloudsmith.io";
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "11:30";
END
mkdir -p /etc/systemd/system/apt-daily-upgrade.timer.d
printf '[Timer]\nOnCalendar=\nOnCalendar=*-*-* 11:00\nRandomizedDelaySec=10m\n' >/etc/systemd/system/apt-daily-upgrade.timer.d/time.conf

# A little room for the moments when 1 GB of memory is not enough.
if [ ! -f /swapfile ]; then
  fallocate -l 1G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >>/etc/fstab
fi

# Only what the meeting point needs, not the models and the music.
if [ ! -d $home/.git ]; then
  git clone -q --no-checkout --depth 1 --filter=blob:none --branch "$branch" $repo $home
  git -C $home sparse-checkout set --no-cone '/package.json' '/package-lock.json' '/server/' '/src/*.js'
fi
git -C $home fetch -q --depth 1 origin "$branch"
git -C $home checkout -q --force --detach FETCH_HEAD
(cd $home && npm ci --omit=dev --ignore-scripts --no-audit --no-fund --silent)

cat >/etc/systemd/system/meeting.service <<END
[Unit]
Description=Kingdoms of Plastic: where players meet
After=network-online.target
Wants=network-online.target

[Service]
WorkingDirectory=$home
Environment=NODE_ENV=production HOST=127.0.0.1 PORT=8081 OPEN=1
ExecStart=/usr/bin/node --max-old-space-size=600 server/relay.js
Restart=always
RestartSec=2
MemoryMax=750M
DynamicUser=yes
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateDevices=yes
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectControlGroups=yes
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX
CapabilityBoundingSet=

[Install]
WantedBy=multi-user.target
END

# Caddy fetches the certificate and renews it. Nobody's address is written down.
cat >/etc/caddy/Caddyfile <<END
$name {
	handle /play {
		reverse_proxy 127.0.0.1:8081
	}
	handle {
		respond "Kingdoms of Plastic: players of the game meet here."
	}
	header -Server
}
END
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1

systemctl daemon-reload
systemctl enable -q meeting caddy unattended-upgrades
systemctl restart apt-daily-upgrade.timer meeting
systemctl reload-or-restart caddy
sleep 3
systemctl is-active meeting caddy
echo "node $(node --version), caddy $(caddy version | cut -d' ' -f1), $(git -C $home log -1 --format=%h)"
curl -fsS http://127.0.0.1:8081/now
echo
