# Putting École locale on a public address

The school machine stays behind its router. Visitors reach it like this:

```
visitor → ecole.thoufeekxlabs.com (Cloudflare Worker, this folder)
        → hidden origin name (Cloudflare Tunnel) → cloudflared on the machine → app:3000
```

Why a Worker? It lets the public name live in any Cloudflare zone of the account while the tunnel's
name is created by `cloudflared`, and it adds a shared key so the app can refuse anyone who skips it.
If you can add a DNS record yourself, a plain CNAME to `<tunnel-id>.cfargotunnel.com` works too:
then leave `PROXY_KEY` empty.

## Steps (once)

1. `cloudflared tunnel create ecole-locale` and `cloudflared tunnel route dns ecole-locale <origin name>`
   (it writes to the zone of your `cert.pem`; check which one).
2. On the machine, `./tunnel/` (never committed) holds `config.yml` and the tunnel's credentials JSON:
   ```yaml
   tunnel: <tunnel-id>
   credentials-file: /etc/cloudflared/<tunnel-id>.json
   ingress:
     - hostname: <origin name>
       service: http://app:3000
     - service: http_status:404
   ```
3. In `.env`: `PUBLIC_URL=https://<public name>`, `PROXY_KEY=` (`openssl rand -hex 24`), and the institution codes `TEACHER_CODE=` and `IT_CODE=` (8 digits each).
4. `docker compose up -d app && docker compose --profile public up -d tunnel`
5. Here: set `ORIGIN` and the route in `wrangler.toml`, then `wrangler deploy` and
   `wrangler secret put PROXY_KEY` (the same value as in `.env`).
6. Teachers and IT staff sign up, pick their role and type their institution code. Students pick "Student" and wait for a teacher.

## What protects it

- No open ports on the machine: only the tunnel goes out. Admin tools (logs viewer, Otari) listen on localhost only.
- Teacher and IT accounts need their institution code (5 wrong tries lock that address out for 15 minutes); students wait for a teacher's approval before using the tutor.
- IT can change any account's role or turn it off from the System page (turning off signs it out everywhere), but not their own.
- Strict security headers, cross-site form posts refused, sign-in rate limits per visitor.
- No question or answer text is stored. Better Auth keeps names, emails and password hashes on the machine only.
