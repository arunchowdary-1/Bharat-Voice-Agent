# 🇮🇳 Bharat Voice Agent

Find Indian government schemes and scholarships by speaking in your own language, see whether you may qualify, and prepare an application draft.

🌐 **Live app:** https://bharat-voice-agent.vercel.app

The backend runs on a free plan that sleeps when unused, so the first load after a break can take about a minute.

> ⚠️ This is not a government website and it does not submit applications. Always confirm eligibility and dates on the official portal before applying.

## ✨ Features

- 🎙️ **Voice assistant** in Hindi, Telugu, Tamil, Kannada, Malayalam, Marathi, Gujarati, Bengali and English, with spoken replies and follow-up questions.
- ✅ **Eligibility by fixed rules in code.** The AI only understands what you say and translates; it does not decide who qualifies.
- 📚 **15 schemes** in the catalogue, each with its source link and the date its rules were last checked. Closed schemes are hidden automatically.
- ⏳ **Deadlines** on every scheme card, with days left when a last date is recorded.
- 🔖 **My list:** save schemes, mark them as applied, and add a reminder to your own calendar.
- 📝 **Application draft** as a PDF.
- 📄 **Certificate reading** on your own device; the photo is not uploaded.
- 🔐 **Email and password login** with password reset.
- 📱 **Installable** on a phone's home screen.

## 🏗️ Architecture

```mermaid
flowchart LR
    U(["👤 User"]) <--> F["💻 Web app<br/>Next.js on Vercel"]
    F <-->|"log in"| A[("🗄️ Supabase<br/>Auth and Postgres")]
    F <-->|"HTTPS with login token"| B["⚙️ API<br/>FastAPI on Render"]
    B <-->|"check token, read and save data"| A
    B <-->|"speech to text, text to speech,<br/>understanding, translation"| G["🎙️ Gnani.ai"]
    B --> R["✅ Eligibility rules<br/>and scheme catalogue<br/>(in the code)"]
```

The browser never gets the database secret key or the Gnani key. Every API request carries the user's login token, which the backend checks with Supabase. Row Level Security is on, so the data tables can be reached only through the backend.

### 🗣️ What happens when you speak

```mermaid
sequenceDiagram
    actor U as User
    participant F as Web app
    participant B as API
    participant G as Gnani.ai
    participant D as Supabase
    U->>F: Speaks in their language
    F->>B: Recording (/stt)
    B->>G: Speech to text
    G-->>B: Transcript
    B->>D: Save transcript, Aadhaar numbers removed
    B-->>F: Transcript
    F->>B: Transcript (/profile/extract)
    B->>G: Pick out details such as age and state
    B->>D: Save profile
    B-->>F: Updated profile
    F->>B: Which schemes? (/schemes/discover)
    B->>B: Apply fixed rules, leave out closed schemes
    B->>G: Translate the reply
    B-->>F: Matches and the next question
    F->>B: Reply text (/tts)
    B->>G: Text to speech
    B-->>F: Audio
    F-->>U: Shows and speaks the answer
```

### 💡 Design choices

- ⚖️ **Rules decide, AI assists.** Eligibility comes from code that can be tested, so the same details give the same result.
- 🛡️ **Limits protect paid credits.** Requests are capped per person and overall.
- 🔒 **Sensitive data stays minimal.** Certificate photos are read in the browser and are not sent to the backend.

## 🧰 Technology

| Part | Technology | Hosted on |
|---|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS 4 | Vercel |
| Backend | FastAPI (Python) | Render |
| Login and database | Supabase (Postgres) | Supabase |
| Speech and AI | Gnani.ai (Sarvam and Groq can be selected instead) | |
| Certificate reading | Tesseract.js, in the browser | |

```
frontend/            web app
backend/app/api/     HTTP endpoints
backend/app/data/    scheme catalogue (schemes.py)
backend/app/services eligibility rules, translation, AI and voice clients
backend/tests/       eligibility tests
supabase/            database scripts
```

## 💻 Run it on your computer

You need Python 3.11 or newer, Node.js 20 or newer, a Supabase project and a Gnani API key.

### 1️⃣ Set up Supabase (once)

1. Create a project at [supabase.com](https://supabase.com).
2. In the SQL Editor, run these files:
   - `supabase/schema.sql` (profiles and chat sessions)
   - `supabase/usage_limits.sql` (daily limits that protect your credits)
   - `supabase/applications.sql` (the "My list" page)
3. Under **Authentication > Sign In / Providers**, keep **Email** on and **Anonymous sign-ins** off.
4. Under **Settings > API Keys**, copy the project URL, the publishable key and the secret key.

### 2️⃣ Start the backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
cp .env.example .env             # then fill it in
uvicorn main:app --reload --port 8000
```

### 3️⃣ Start the frontend

```bash
cd frontend
npm ci
cp .env.example .env.local       # then fill it in
npm run dev                      # http://localhost:3000
```

### 🧪 Tests

```bash
cd backend
python -m unittest discover tests
```

## ⚙️ Settings

**Backend** (`backend/.env`, or Render's Environment page)

| Variable | Purpose |
|---|---|
| `SUPABASE_URL` | Your Supabase project URL |
| `SUPABASE_SECRET_KEY` | Secret key; backend only |
| `GNANI_API_KEY` | Speech and AI |
| `VOICE_PROVIDER` | gnani |
| `LLM_PROVIDER` | gnani |
| `ALLOWED_ORIGINS` | Frontend addresses allowed to call the backend, comma separated, no trailing `/` |

**Frontend** (`frontend/.env.local`, or Vercel's Environment Variables)

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_API_URL` | Backend address, no trailing `/` |
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key |
| `NEXT_PUBLIC_PHONE_LOGIN` | `true` only after an SMS provider is set up in Supabase |

Never put the secret key in the frontend or commit a `.env` file.

## 🚀 Deploy

1. **Render** (backend): new Web Service, root directory `backend`, build `pip install -r requirements.txt`, start `uvicorn main:app --host 0.0.0.0 --port $PORT`. Add the backend variables and `PYTHON_VERSION=3.13.5`.
2. **Vercel** (frontend): import the repository, root directory `frontend`, add the frontend variables.
3. Set `ALLOWED_ORIGINS` on Render to the Vercel address.
4. In Supabase, under **Authentication > URL Configuration**, set the Site URL and Redirect URL to the Vercel address.

Both services redeploy when you push to `main`.

## 🔄 Updating schemes

Edit `backend/app/data/schemes.py` (details and dates) and the matching rules in `backend/app/services/eligibility.py`. A scheme is hidden the day after its `closes` date (India time) or when marked `no_new`. The app does not watch government portals, so check them regularly.

## 🔒 Privacy

- Recordings and text are sent to the speech and AI provider to be processed. Transcripts are stored in the database.
- If an Aadhaar number is mentioned, only its last four digits are saved in the profile. Please do not say it aloud.
- Certificate photos are read in the browser. Only the details you confirm are saved.

## 🚧 Known limits

- Some scheme details come from news and guide sites. The app labels these; confirm them on the portal.
- Screen labels are in English only.
- The PDF draft cannot display Indian scripts.
- Certificate reading handles printed English and Hindi, from JPG, PNG or WebP photos.
- Reminders are shown in the app or added to your calendar; no SMS or notifications are sent.
- Before opening to the public, turn on **Confirm email** in Supabase and add your own email (SMTP) server.

## 📜 License

MIT. See [LICENSE](LICENSE).
