#!/usr/bin/env bash
# Prepares a fresh Ubuntu server (24.04 or later) for Javel. Run it once as root; running it again is
# harmless. Its only argument is the public key GitHub Actions deploys with:
#
#   scp deploy/setup-server.sh root@<server>:
#   ssh root@<server> "bash setup-server.sh '$(cat ~/.ssh/javel-deploy.pub)'"
#
# It installs Docker, creates the `deploy` user that the CI connects as, turns off SSH
# password logins, opens only the SSH and web ports, and adds a swap file.
set -euo pipefail

deploy_key="${1:?usage: setup-server.sh '<deploy public key>'}"

if [ "$(id -u)" -ne 0 ]; then
  echo 'Run this script as root.' >&2
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive

echo '==> System updates'
apt-get update
apt-get upgrade -y
apt-get install -y ca-certificates curl ufw unattended-upgrades fail2ban
# Security updates are installed every day, without restarting the server.
dpkg-reconfigure -f noninteractive unattended-upgrades

echo '==> Docker'
if ! command -v docker >/dev/null; then
  . /etc/os-release
  if curl -fsI "https://download.docker.com/linux/ubuntu/dists/${VERSION_CODENAME}/Release" >/dev/null; then
    install -m 0755 -d /etc/apt/keyrings
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
    chmod a+r /etc/apt/keyrings/docker.asc
    echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${VERSION_CODENAME} stable" \
      > /etc/apt/sources.list.d/docker.list
    apt-get update
    apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
  else
    # Docker does not publish packages for this release yet: use Ubuntu's.
    apt-get install -y docker.io docker-compose-v2 docker-buildx
  fi
fi
# Keeps the container logs from filling the disk.
cat > /etc/docker/daemon.json <<'JSON'
{
  "log-driver": "json-file",
  "log-opts": { "max-size": "10m", "max-file": "3" }
}
JSON
systemctl enable docker
systemctl restart docker

echo '==> deploy user'
if ! id deploy >/dev/null 2>&1; then
  useradd --create-home --shell /bin/bash deploy
fi
usermod -aG docker deploy
install -m 700 -o deploy -g deploy -d /home/deploy/.ssh
touch /home/deploy/.ssh/authorized_keys
grep -qxF "$deploy_key" /home/deploy/.ssh/authorized_keys ||
  echo "$deploy_key" >> /home/deploy/.ssh/authorized_keys
chown deploy:deploy /home/deploy/.ssh/authorized_keys
chmod 600 /home/deploy/.ssh/authorized_keys
install -m 755 -o deploy -g deploy -d /opt/javel

echo '==> SSH: keys only'
cat > /etc/ssh/sshd_config.d/10-javel.conf <<'SSHD'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin prohibit-password
SSHD
# Checks the configuration first: a broken one would lock everyone out.
install -d -m 755 /run/sshd
sshd -t
systemctl reload ssh || systemctl restart ssh

echo '==> Firewall'
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable

echo '==> Swap'
if [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo
echo 'Done. Next: copy deploy/.env.example to /opt/javel/.env and fill it in (as deploy).'
