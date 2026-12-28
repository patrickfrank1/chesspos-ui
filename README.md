# chess position explainantions

Get explanations for a chess position to enhance your understanding of it

## Leela Chess Zero

The Leela engine and its networks are set up separately because the generated
weights and ONNX models are not committed. See
[docs/lc0-assets.md](docs/lc0-assets.md) and run
`./scripts/build-lc0-assets.sh`.

## Docker

The `Dockerfile` builds a standalone Node image with the SvelteKit server routes
and the `chesspos-backend` proxy. `compose.yaml` starts the frontend, backend,
Caddy, and fail2ban from the sibling `../chesspos-backend` checkout.

Only Caddy is reachable from the host, on `127.0.0.1:8080`. The frontend and
backend stay on the internal Compose network. Caddy requires HTTP basic auth and
strips incoming client IP headers except those from local Tailscale/Docker
proxies. Containers run non-root where possible, with dropped capabilities and
read-only root filesystems.

### Helper script

Use `./chesspos` to manage the stack:

```bash
./chesspos up           # generate new internal secrets, start Compose, enable Funnel
./chesspos up --local   # start Compose without Tailscale Funnel
./chesspos up --no-build  # skip rebuilding images
./chesspos status       # show containers and Funnel status
./chesspos logs [name]  # follow logs
./chesspos down         # disable Funnel and stop containers
./chesspos down --volumes  # also delete logs, bans, and fail2ban data
```

`up` rotates `CHESSPOS_DOCKER_API_KEY`, `CHESSPOS_DOCKER_API_KEYS`, and
`CHESSPOS_CURSOR_SECRET` in `.env` every time. If `users.txt` has no accounts,
it creates one random `admin` account, writes `admin:<password>` to `users.txt`,
and prints the credentials. Existing accounts in `users.txt` are preserved. Add
the repo directory to `PATH`, or link the script, to invoke it as `chesspos up` /
`chesspos down`.

### Accounts file

Caddy basic-auth accounts live in `users.txt` by default, one account per line:

```text
# username:password
patrick:choose-a-strong-password
grandma:another-strong-password
```

Blank lines and lines starting with `#` are ignored. Passwords can contain
colons; usernames cannot. `./chesspos up` hashes the passwords with bcrypt and
writes `.chesspos-users.caddy`; Caddy mounts only that hashed file read-only.
Keep `users.txt` private (`chmod 600`) and out of git. Use
`CHESSPOS_USERS_FILE` to point to a different plaintext users file, or
`CHESSPOS_USERS_HASHED_FILE` to change the generated file path.
`users.example` shows the format.

### Configure `.env`

`./chesspos up` generates and rotates the internal secrets for you. To configure
them manually, generate:

```bash
openssl rand -hex 32          # CHESSPOS_DOCKER_API_KEY
printf '%s' "$KEY" | sha256sum
openssl rand -hex 32          # CHESSPOS_CURSOR_SECRET
```

Add these to `.env` (use single quotes around the JSON value so it is passed
literally):

```env
CHESSPOS_DOCKER_API_KEY=<raw random key>
CHESSPOS_DOCKER_API_KEYS='[{"key_id":"local","key_hash":"<sha256 of raw key>","scopes":["read","search"]}]'
CHESSPOS_CURSOR_SECRET=<random secret>
```

Other optional settings:

- `CHESSPOS_SNAPSHOT_DIR` and `CHESSPOS_STEERING_DIR` override the default host
  snapshot paths.
- `CHESSPOS_INFERENCE_URL` points the backend at an inference service. Position
  search needs this service.
- `CHESSPOS_DOCKER_API_KEY` is the raw bearer key which the frontend proxy sends.
- `CHESSPOS_DOCKER_API_KEYS` is the backend key table with the SHA-256 hex digest
  of that key. The key needs the `read` and `search` scopes.
- `CADDY_HTTP_PORT` changes the host port for Caddy (default `8080`).
- LLM provider keys in `.env` are passed to the frontend. Anyone with a valid
  account can spend those keys through `/api/chat`; remove server-side keys or
  add quotas if that matters.

### Start locally

1. Optionally build the Leela assets first: `./scripts/build-lc0-assets.sh`.
2. Create `users.txt` with at least one `username:password` line, or run
   `./chesspos up --local` to create an `admin` account automatically.
3. Start the stack:

```bash
./chesspos up --local
```

Run `./chesspos up --local --no-build` after changing `users.txt` when the
images are already built. Open `http://127.0.0.1:8080` and sign in with one of
the accounts in `users.txt`.

### Publish with Tailscale Funnel

Caddy listens only on host loopback. Tailscale Funnel terminates HTTPS and
forwards the real client IP to Caddy in `X-Forwarded-For`:

```bash
tailscale funnel --bg 8080
tailscale funnel status
```

The public URL is `https://<machine>.<tailnet>.ts.net`. Stop public access with
`tailscale funnel reset`.

If Tailscale reports `Access denied: serve config denied`, run once:

```bash
sudo tailscale set --operator="$USER"
```

`./chesspos up` and `./chesspos down` also retry the Tailscale command with
`sudo` automatically when needed. You do not need to run the whole script with
sudo.

### Fail2ban

Fail2ban reads Caddy's access log and bans an IP at the Caddy layer after five
failed basic-auth attempts in 10 minutes. A ban blocks every tracked request
from that IP for one hour. This works behind Tailscale Funnel because Caddy
resolves the public client IP from the trusted `X-Forwarded-For` header.
Host-firewall bans would not work because Funnel traffic arrives from
localhost/Tailscale.

```bash
docker compose exec fail2ban fail2ban-client status caddy-auth
docker compose exec fail2ban fail2ban-client set caddy-auth unbanip <IP>
```

Change `bantime = -1` in `docker/fail2ban/jail.local` for permanent bans, then
rebuild the `fail2ban` service. Unbanning is done with the command above, or by
clearing the Caddy banlist volume.
