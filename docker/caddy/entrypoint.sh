#!/bin/sh
set -eu

users_file=/etc/caddy/users
if [ ! -r "$users_file" ]; then
	echo "Caddy users file $users_file is missing or unreadable" >&2
	exit 1
fi
if ! grep -Eq '[^[:space:]]' "$users_file"; then
	echo "No users are configured in $users_file" >&2
	exit 1
fi

mkdir -p /var/log/caddy /var/lib/caddy-ban
: >> /var/lib/caddy-ban/banned-ips

config=/tmp/Caddyfile
awk -v usersfile="$users_file" '
	/^# __AUTH_USERS__$/ {
		while ((getline line < usersfile) > 0) {
			printf "\t\t%s\n", line
		}
		close(usersfile)
		next
	}
	{ print }
' /etc/caddy/Caddyfile.template > "$config"

caddy fmt --overwrite "$config" >/dev/null
caddy validate --config "$config" --adapter caddyfile
exec caddy run --config "$config" --adapter caddyfile
