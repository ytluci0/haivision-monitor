# Haivision Monitor — Ready to Deploy

This project is a **Cloudflare Pages + Pages Functions + D1** monitoring dashboard for a Haivision Gateway.

It includes:
- Dashboard login page
- Users stored in **D1**
- Session-based authentication
- Gateway login handled securely with **Cloudflare environment variables**
- Glassy modern UI
- 5-second live refresh
- Route cards + raw JSON viewer
- Route logging to D1

## Important split

### 1) Dashboard login users
These are for people opening the dashboard.

Already seeded in `seed_users.sql`:
- `suhib@tealfalmingo.co`
- `monitor@tealfalmingo.co`

### 2) Gateway credentials
These are for the app itself to log in to Haivision.

You **do not** put them in code.
You add them in **Cloudflare Pages > your project > Settings > Variables and Secrets**.

Required variables:
- `GATEWAY_BASE_URL`
- `GATEWAY_ID`

Required secrets:
- `GATEWAY_USERNAME`
- `GATEWAY_PASSWORD`

---

## A to Z deploy steps

### 1. Extract ZIP and open terminal in the project folder

### 2. Install Wrangler if needed
```bash
npm install -g wrangler
```

### 3. Login to Cloudflare
```bash
wrangler login
```

### 4. Create the D1 database
```bash
wrangler d1 create haivision-db
```

Copy the `database_id` from the output.

### 5. Put the D1 database id into `wrangler.toml`
Open `wrangler.toml` and replace:
```toml
database_id = "PUT_YOUR_DATABASE_ID_HERE"
```

### 6. Apply the schema
```bash
wrangler d1 execute haivision-db --file=schema.sql
```

### 7. Seed the dashboard users
```bash
wrangler d1 execute haivision-db --file=seed_users.sql
```

### 8. Push the code to GitHub
```bash
git init
git add .
git commit -m "Initial Haivision monitor"
git branch -M main
git remote add origin YOUR_GITHUB_REPO_URL
git push -u origin main
```

### 9. Create a Cloudflare Pages project
In Cloudflare dashboard:
- Go to **Workers & Pages**
- Click **Create**
- Choose **Pages**
- Connect to GitHub
- Select this repo
- Build command: leave empty
- Build output directory: `public`

### 10. Bind D1 to the Pages project
In Cloudflare Pages project:
- Go to **Settings**
- Go to **Functions**
- Add a **D1 binding**
- Binding name: `DB`
- Select your `haivision-db`

### 11. Add environment variables and secrets in Pages

#### Variables
Add:
- `GATEWAY_BASE_URL` = `https://YOUR_GATEWAY_IP_OR_DOMAIN`
- `GATEWAY_ID` = `YOUR_GATEWAY_ID`

#### Secrets
Add:
- `GATEWAY_USERNAME` = your real Haivision username
- `GATEWAY_PASSWORD` = your real Haivision password

### 12. Redeploy Pages
Trigger a redeploy from Cloudflare Pages.

### 13. Open the site and login
Use one of these dashboard accounts:
- `suhib@tealfalmingo.co`
- `monitor@tealfalmingo.co`

---

## Local development

After creating D1 and updating `wrangler.toml`:

```bash
npm install
wrangler pages dev public --d1 DB=haivision-db
```

Then open the local URL Wrangler gives you.

---

## Where to put the Gateway login

**Not in code.**

Put it here in Cloudflare Pages:

**Project → Settings → Variables and Secrets**

- `GATEWAY_USERNAME`
- `GATEWAY_PASSWORD`

## Where to put the Gateway ID

Put it here in Cloudflare Pages variables:
- `GATEWAY_ID`

## Where to put the Gateway base URL

Put it here in Cloudflare Pages variables:
- `GATEWAY_BASE_URL`

Example:
- `https://51.44.22.166`

---

## Notes

- The dashboard refreshes every 5 seconds.
- `/api/routes` fetches from the gateway using the server-side function.
- A short-lived gateway session is cached in memory and renewed automatically.
- Each route fetch attempts to store a log entry in D1.
