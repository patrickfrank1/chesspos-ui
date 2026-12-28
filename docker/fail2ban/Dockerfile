FROM debian:bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update \
	&& apt-get install -y --no-install-recommends fail2ban ca-certificates \
	&& rm -rf /var/lib/apt/lists/* \
	&& rm -f /etc/fail2ban/jail.d/defaults-debian.conf \
	&& groupadd --system --gid 10001 chesspos \
	&& useradd --system --uid 10001 --gid chesspos --no-create-home --home-dir /nonexistent chesspos \
	&& mkdir -p /var/lib/caddy-ban /var/lib/fail2ban /var/run/fail2ban \
	&& chown -R chesspos:chesspos /var/lib/caddy-ban /var/lib/fail2ban /var/run/fail2ban

COPY fail2ban.local /etc/fail2ban/fail2ban.local
COPY jail.local /etc/fail2ban/jail.local
COPY filter.d/ /etc/fail2ban/filter.d/
COPY action.d/ /etc/fail2ban/action.d/
COPY entrypoint.sh /usr/local/bin/fail2ban-entrypoint.sh
RUN chmod +x /usr/local/bin/fail2ban-entrypoint.sh

USER 10001

CMD ["/bin/sh", "/usr/local/bin/fail2ban-entrypoint.sh"]
