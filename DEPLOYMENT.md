# Putting UniServe online

UniServe has three parts, all with free tiers:

| Part | Service | What it does |
| --- | --- | --- |
| Website | **Vercel** (or Netlify) | Serves the React app |
| API | **Render** | Runs the Node/Express server in `server/` |
| Database | **MongoDB Atlas** | Stores users, complaints, notifications, audit log |
| Files | **Cloudinary** | Stores photos and PDFs privately |

```
Browser ──> Vercel (website) ──> Render (API) ──> MongoDB Atlas
                                      └────────> Cloudinary (photos, PDFs)
```

Do the steps in this order. Keep a notepad open: you will copy a few values between services.

---

## 0. Put the project on GitHub

Vercel and Render deploy from a GitHub repository.

1. Create a free account at github.com and a **new empty repository** (private is fine).
2. Unzip the project. In the folder that contains `package.json`, `src` and `server`, open a terminal and run:

```
git init
git add .
git commit -m "UniServe"
git branch -M main
git remote add origin https://github.com/YOUR-NAME/YOUR-REPO.git
git push -u origin main
```

(`.env` files are ignored by `.gitignore`, so no secrets are uploaded.)

---

## 1. MongoDB Atlas (database)

1. Sign up at mongodb.com/atlas and create a **free (M0)** cluster. Pick a region near India (Mumbai) if offered.
2. **Database Access → Add New Database User.** Choose a username and a strong password, with role *Read and write to any database*. Write both down.
3. **Network Access → Add IP Address → Allow access from anywhere (0.0.0.0/0).** Render's free plan has no fixed IP, so this is needed. The database is still protected by the user and password.
4. **Database → Connect → Drivers.** Copy the connection string. It looks like:
   `mongodb+srv://USER:PASSWORD@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority`
5. Put your real username and password in it, and add the database name `uniserve` before the `?`:
   `mongodb+srv://USER:PASSWORD@cluster0.abcde.mongodb.net/uniserve?retryWrites=true&w=majority`
   If the password has symbols such as `@` or `#`, write them URL-encoded (`@` becomes `%40`).

   This is your **MONGODB_URI**.

## 2. Cloudinary (photos and PDFs)

1. Sign up at cloudinary.com (free).
2. On the dashboard, copy **Cloud name**, **API Key** and **API Secret**.

Files are uploaded as *authenticated* (private) assets. They have no public address; the API gives a signed link only to people who are allowed to see that complaint.

## 2b. Email (sign-up codes and password reset)

Students and teachers confirm their college email with a 6-digit code, and anyone can reset a forgotten password the same way, so the API must be able to send email. Any SMTP service works. Two easy options:

- **Gmail** (fine to start with, about 500 emails a day): turn on 2-Step Verification for the account, then create an **App Password** at myaccount.google.com/apppasswords. Use `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER=` the Gmail address, `SMTP_PASS=` the 16-letter app password.
- **Brevo** (free tier, 300 emails a day, better delivery): sign up, open *SMTP & API*, and use `smtp-relay.brevo.com`, port `587`, and the login and SMTP key it shows. Verify the sender address it asks for.

Set `MAIL_FROM` to the sender people should see, for example `UniServe <grievance@gndec.ac.in>` (it must be an address your provider lets you send from).

Without these values the API still runs: on your own computer it prints each code in the server console; online (production) it refuses sign-ups and resets with "Email is not set up on the server yet".

## 3. Create the officer accounts (run once, on your computer)

This writes the Grievance Officer and the seven department officers into the database.

```
cd server
copy .env.example .env
```

Open `server/.env` in Notepad and fill in:

- `MONGODB_URI` — from step 1
- `JWT_SECRET` — any long random text. To generate one: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
- `SEED_OFFICER_PASSWORD` — the password all officers will start with. **Choose your own** and share it only with the officers.

Then:

```
npm install
npm run seed
```

You should see eight usernames listed as `created`. Each officer is asked to replace this starting password with their own the first time they sign in. (Run `npm run seed -- --reset-passwords` to reset every officer's password; they will each be asked to choose a new one again.)

Officer usernames: `GNDECadmin` (Grievance Officer), `cse.officer`, `appliedscience.officer`, `eeece.officer`, `me.officer`, `ce.officer`, `workshop.officer`, `hostel.officer`.

## 4. Render (the API)

1. Sign up at render.com with GitHub.
2. **New → Blueprint**, choose your repository. Render reads `render.yaml`. (Or **New → Web Service** with *Root Directory* `server`, *Build* `npm install`, *Start* `npm start`.)
3. When asked for the secret values, enter:
   - `MONGODB_URI` — from step 1
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` — from step 2
   - `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` — from step 2b
   - `CLIENT_ORIGIN` — your website address (you will know it after step 5; use `https://placeholder.vercel.app` for now and edit it later)
   - `JWT_SECRET` is generated for you.
4. Deploy. When it finishes you get an address like `https://uniserve-api.onrender.com`.
5. Open `https://uniserve-api.onrender.com/api/health`. You should see `{"ok":true,"storage":"cloudinary","email":"smtp"}`.

> **Free-plan note:** Render puts a free service to sleep after 15 minutes without visitors. The first request after that takes about 30–60 seconds. Tell users to wait once; it is fast afterwards.

## 5. Vercel (the website)

1. Sign up at vercel.com with GitHub, **Add New → Project**, choose the same repository.
2. Framework preset: **Vite** (detected automatically). Leave the root directory as the repository root.
3. Under **Environment Variables** add:
   - `VITE_API_URL` = your Render address, e.g. `https://uniserve-api.onrender.com` (no trailing slash)
   - `VITE_UNIFOUND_URL` = where your Unifound project lives
4. Deploy. You get an address like `https://uniserve.vercel.app`.

## 6. Tell the API about the website

Go back to Render → your service → **Environment** → set `CLIENT_ORIGIN` to the exact Vercel address (`https://uniserve.vercel.app`, no trailing slash). If you use a custom domain too, list both separated by a comma. Render restarts the service.

Open your Vercel address and try it:

1. Student tab → **Create account** with your college email → enter the code from the email.
2. Submit a complaint with a photo.
3. Admin tab → sign in as the department officer for that block → open the complaint → reply with a PDF.
4. Sign in as the student again: the reply and the PDF appear.
5. Admin tab → `GNDECadmin` → Analytics.

---

## Running everything on your own computer

Two terminals.

**Terminal 1 — API**

```
cd server
copy .env.example .env      (then edit it as in step 3; CLIENT_ORIGIN=http://localhost:5173)
npm install
npm run seed
npm run dev
```

**Terminal 2 — website** (in the folder that contains the top-level `package.json`)

```
copy .env.example .env.local     (set VITE_API_URL=http://localhost:4000)
npm install
npm run dev
```

Open http://localhost:5173. With `VITE_API_URL` empty, the website runs its built-in demo with no server at all.

---

## Troubleshooting

| What you see | Why, and the fix |
| --- | --- |
| "We could not reach the server" | The API is asleep (wait a minute and retry), or `VITE_API_URL` is wrong. |
| Browser console: *blocked by CORS* | `CLIENT_ORIGIN` on Render must match the website address exactly: same `https://`, no trailing `/`. |
| "File storage is not set up" | The three `CLOUDINARY_*` values are missing or wrong on Render. |
| "Email is not set up on the server yet" | The `SMTP_*` / `MAIL_FROM` values are missing on Render. |
| "We could not send the email just now" | The SMTP login is wrong, or the provider refused the sender. Check the Render logs for the reason. |
| The code email never arrives | Check spam. With Gmail, make sure you used an App Password, not the normal password. |
| API logs: *Could not start the server* / *bad auth* | `MONGODB_URI` has a wrong password, or the password needs URL-encoding. |
| API logs: *IP not whitelisted* | Atlas → Network Access → allow `0.0.0.0/0`. |
| Officer cannot sign in | Run `npm run seed -- --reset-passwords` with the password you want. |
| Changed an environment variable but nothing happened | `VITE_*` values on Vercel are baked in at build time: redeploy the website. |

## Deadlines and the scheduled job

The API checks deadlines every 10 minutes: it reminds the handler 6 hours before a deadline, moves a
complaint to the Grievance Officer when a department misses one, and closes complaints left
"resolved" with no reply for 7 days. Things to know:

- **The first run after you deploy this version** applies the rules to everything already in the
  database: complaints that are already past their deadline are escalated to the Grievance Officer at
  once, and complaints resolved more than 7 days ago are closed (their complainants can still ask for
  a review within 14 days of the outcome).
- On Render's free plan the API sleeps when nobody uses it, and the job only runs while it is awake.
  It catches up as soon as the next request wakes it, so nothing is lost, but reminders can arrive
  late. A paid instance (or a free uptime monitor pinging `/api/health` every 10 minutes) keeps it on time.

## Before real students use it

- Choose a strong `SEED_OFFICER_PASSWORD` and `JWT_SECRET`; never commit `.env`.
- In Atlas, turn on backups (paid tiers) or export the data regularly. The free tier has no automatic backups.
- Cloudinary keeps photos' original data, including location tags in some phone photos. Tell students this, or add image stripping before launch.
- Set up email (step 2b) — sign-up and password reset depend on it.
- Sign-up proves the person owns their college email, but the URN is still typed by the student. If every college address contains the roll number, the server can also check that the two match.
- Decide a retention period for complaints and uploads.
