# Bharat_Voice_Agent
Bharat-Voice-Agent India's voice operating system for public services—discover, understand, and apply for schemes, scholarships, and opportunities through conversation.

## 🚀 n8n Form Filling Automation Integration

To automate step-by-step form filling on official government portals (handling navigation, user profile entry, and portal workflow orchestration), you can import the custom n8n workflow defined in the project:

### How to Onboard the n8n Workflow:
1. Open your **n8n Editor Console** (`http://localhost:5678`).
2. Click on the **Menu (Top Right)** -> **Import from File**.
3. Select [n8n_workflow.json](file:///D:/college/sem-5/Bharat_Voice_Agent/n8n_workflow.json) from the project root directory.
4. **Configure Webhook**:
   * The Webhook trigger node is configured to listen at `/webhook/draft-application`. Ensure your n8n active webhook URL matches `settings.N8N_WEBHOOK_URL` in `backend/app/core/config.py`.
5. **Puppeteer Node (Browser Automation)**:
   * The Code node utilizes `puppeteer` to spin up a browser, navigate to the official portal `source_url`, trigger caseworker login alerts (to handle CAPTCHA/OTP entries manually if needed), and auto-fill details step-by-step using the received `user_profile` payload.
6. Click **Active** to activate the workflow. Now, clicking "Draft Application" in the Voice Caseworker Assistant UI will route the workflow directly through n8n!

## Set up Supabase (once)

1. Create a project at supabase.com.
2. SQL Editor: run `supabase/schema.sql`.
3. SQL Editor: run `supabase/usage_limits.sql` (daily limits that protect your credits).
- Also run `supabase/applications.sql` (the "My list" page).
3. Authentication > Sign In / Providers: keep **Email** on and **Anonymous sign-ins** off.
   For local testing you can turn **Confirm email** off. Before real customers sign up, turn it on and add your
   own SMTP server under Authentication: Supabase's built-in sender only mails your project team.
4. Settings > API Keys: copy the project URL, the publishable key and the secret key.

The secret key goes only in `backend/.env`. Never put it in the frontend or commit it.

## Run locally

Needs Python 3.11+, Node 20+, a Supabase project, and a Gnani API key.
To switch back, set `VOICE_PROVIDER=sarvam` or `LLM_PROVIDER=groq` in `backend/.env` and add that key.

```bash
# Terminal 1 - backend
cd backend
pip install -r requirements.txt
cp .env.example .env              # then fill it in
uvicorn main:app --reload --port 8000

# Terminal 2 - frontend
cd frontend
npm ci
cp .env.example .env.local        # then fill it in
npm run dev                       # http://localhost:3000
```

## Phone and documents

- **Install on a phone:** open the deployed (https) site, then use "Add to Home screen" (Chrome) or Share > "Add to Home Screen" (iPhone).
- **Certificate reading:** happens in the browser with Tesseract. The photo is not uploaded. The reader is downloaded from a public CDN (jsDelivr) the first time. English and Hindi print only; JPG, PNG or WebP.
- **Phone login (off by default):** add an SMS provider in Supabase (Authentication > Sign In / Providers > Phone), which is paid and in India needs DLT registration. Then set `NEXT_PUBLIC_PHONE_LOGIN=true` in the frontend environment.
- **Deadline reminders:** shown in the app, or added to the person's own calendar. The app does not send SMS or notifications.
