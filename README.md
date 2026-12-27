# MakeHappen

Task and performance tracking for the MakeHappen event company.

## Setup

1. Copy `.env.example` to `.env.local` and set `MONGODB_URI` and `AUTH_SECRET`.
2. Start MongoDB.
3. Install and seed:

```bash
npm install
npm run seed
npm run dev
```

The seed creates the owner plus the Planning, Production, Installment, and Finance teams, and the default event types. The owner signs in with `SEED_OWNER_EMAIL` and `SEED_OWNER_PASSWORD` from `.env.local`.

Assignment emails use `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `MAIL_FROM`. If mail is not configured, creating an event still succeeds and the event page says the notice was not sent.

## Deploy

The web app runs on Cloudflare Workers through [OpenNext](https://opennext.js.org/cloudflare). Cloudflare Pages only hosts static Next.js exports, and this app needs a server. The Express API in `api/` is hosted separately and must have a public URL.

1. Push the code to GitHub first; Cloudflare builds what is there. Then, in the Cloudflare dashboard, open **Workers & Pages**, create an application from this GitHub repository, and name it `makehappn` (it must match `name` in `wrangler.jsonc`).
2. Set the build command to `npx opennextjs-cloudflare build` and the deploy command to `npx opennextjs-cloudflare deploy`.
3. Under the Worker's **Settings > Variables and Secrets**, add:
   - `AUTH_SECRET` (secret): the same value the API uses, because it signs the API tokens.
   - `AUTH_URL`: the public URL of the web app.
   - `API_URL`: the public URL of the API.
4. On the API host, set `APP_URL` to the web app's URL, so links in emails point to it.

Do not deploy from a machine that has `.env.local`: the build copies every value in it, passwords included, into the Worker. `npm run preview` runs the Worker locally and is safe.
