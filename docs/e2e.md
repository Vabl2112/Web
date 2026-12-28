# End-to-end specs (Playwright)

The specs in `e2e/` run the web client against a real backend: `auth`, `session` (signing out, two people in the tabs of one browser, the way back to an order after the confirmation), `unsubscribe`, `catalog`, `cabinet`, `admin` (moderation, suspension,
metrics, 403 for a buyer) and `messaging` (two browsers, polling; a conversation with a deleted counterpart). CI of this repository does not run them
(it has no backend). They run on the working computer before a merge that changes behaviour, with the stack below. The workflow `E2E` of
`egg-backend` runs them on an empty database when it is started by hand, with the branch of this repository to test (Actions, E2E, Run workflow;
ADR 0056 there).

## The stack
1. PostgreSQL 16 and Mailpit: `docker compose up -d` in `egg-backend`. Without Docker, `node e2e/dev/mailpit-lite.mjs --media <EGG_MEDIA_DIR>`
   stands in for Mailpit (SMTP 1025, the two calls of its API on 8025) and for the `/media/` of nginx (8090), and the PostgreSQL of the
   backend tests can be started from their jars on port 5433.
2. The backend: `SPRING_PROFILES_ACTIVE=local`, `EGG_BOOTSTRAP_ADMIN_EMAIL=admin@example.org`, `EGG_FEATURES_MESSAGING=true`, `EGG_FEATURES_SITE_FEEDBACK=true` (the button of feedback about the beta, ADR 0026; its mail goes to the bootstrap administrator),
   `EGG_MAIL_SEND_INTERVAL=PT1S` (the default sends one mail every 10 s and the specs wait for many), `EGG_MEDIA_BASE_URL`, `EGG_MEDIA_DIR`,
   `EGG_CATALOG_ALSO_CONTACTED_CRON="*/5 * * * * *"` (the pairs of «С этим мастером также связывались» every five seconds instead of
   once a day, for `e2e/suggestions.spec.ts`, ADR 0032),
   `EGG_FEATURES_PUSH=true` and `EGG_PUSH_SEND_INTERVAL=PT1S` (the notifications on a device, ADR 0070; `e2e/push.spec.ts` is the push
   service itself, on port 8095, and nothing reaches Google, Mozilla or Apple),
   `EGG_CATALOG_SITEMAP_CACHE=PT1S` (the content of the sitemap is kept for five minutes otherwise, `e2e/seo.spec.ts`, ADR 0051).
3. The web client built with `EGG_API_ORIGIN=http://localhost:8080` and `EGG_MEDIA_ORIGIN` (the media address), started with
   `EGG_API_INTERNAL_URL=http://localhost:8080` and `EGG_METRIKA_ID=12345678` (a made-up Yandex Metrika counter for
   `e2e/metrika.spec.ts`, ADR 0033: the spec intercepts the addresses of Metrika, nothing reaches Yandex; another number needs
   `E2E_METRIKA_ID` with the same value).

   Add `EGG_NETWORK_TRUSTED_CIDRS=127.0.0.0/8,::1/128` to the backend: registration is limited to 10 per hour per address, and the specs make
   about thirty people from one machine; the trusted networks are not limited.

## Run
`pnpm e2e` (that is `playwright test`). `E2E_CHANNEL=chrome pnpm e2e` uses the installed Chrome (`msedge` works the same); without
`E2E_CHANNEL` run `pnpm exec playwright install chromium` once. All specs pass against the real backend (about 5 minutes). `E2E_BASE_URL`, `E2E_MAIL_URL`, `E2E_ADMIN_EMAIL` and `E2E_ADMIN_PASSWORD`
change the defaults. The specs make their own people with unique addresses; the administrator is registered on the first run. They
take `test` and `expect` from `e2e/support/test.ts`, which closes the pages a spec has opened.

### Firefox and Safari
`E2E_BROWSER=firefox` or `webkit` (the engine of Safari) runs the same specs there; `pnpm exec playwright install firefox webkit` once (about
180 MB). Firefox needs nothing else and takes about 7 minutes. WebKit sends the session cookie over https only, so it needs one more process
in front of the stack, `e2e/dev/https-lite.mjs`, which also serves `/media/` from the address of the site as nginx does:
1. A certificate, never committed: `openssl req -x509 -newkey rsa:2048 -nodes -keyout key.pem -out cert.pem -days 7 -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost"`.
2. `node e2e/dev/https-lite.mjs --key key.pem --cert cert.pem` listens on `https://localhost:3443`.
3. The backend with `EGG_WEB_BASE_URL=https://localhost:3443` and `EGG_MEDIA_BASE_URL=https://localhost:3443/media`, the web client built with
   `EGG_MEDIA_ORIGIN=https://localhost:3443`.
4. `E2E_BROWSER=webkit E2E_BASE_URL=https://localhost:3443 NODE_EXTRA_CA_CERTS=cert.pem pnpm e2e`.

The WebKit of Playwright on Windows draws every weight of a variable font as the regular one, so headings look thin on its screenshots only.
