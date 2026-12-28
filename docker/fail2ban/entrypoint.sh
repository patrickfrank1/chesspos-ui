#!/bin/sh
set -eu

mkdir -p /var/run/fail2ban /var/lib/fail2ban /var/lib/caddy-ban /var/log/caddy
: >> /var/lib/caddy-ban/banned-ips
: >> /var/log/caddy/access.log

exec fail2ban-server -f -s /var/run/fail2ban/fail2ban.sock
