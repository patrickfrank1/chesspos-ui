FROM caddy:2.11.9-builder AS builder

WORKDIR /build
COPY banlist /plugins/ipbanlist
RUN cd /plugins/ipbanlist && go mod tidy \
	&& xcaddy build v2.11.9 --with github.com/chesspos/caddy-ipbanlist=/plugins/ipbanlist

FROM caddy:2.11.9-alpine

COPY --from=builder /plugins/ipbanlist/caddy /usr/bin/caddy

RUN apk add --no-cache libcap \
	&& setcap -r /usr/bin/caddy \
	&& apk del libcap \
	&& addgroup -S -g 10001 caddy \
	&& adduser -S -D -H -u 10001 -G caddy caddy \
	&& mkdir -p /var/log/caddy /var/lib/caddy-ban \
	&& chown -R caddy:caddy /var/log/caddy /var/lib/caddy-ban

COPY Caddyfile.template /etc/caddy/Caddyfile.template
COPY entrypoint.sh /usr/local/bin/caddy-entrypoint.sh
RUN chmod +x /usr/local/bin/caddy-entrypoint.sh

USER caddy
EXPOSE 8080

ENTRYPOINT []
CMD ["/bin/sh", "/usr/local/bin/caddy-entrypoint.sh"]
