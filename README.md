# Aarambh - Your AI Co-Founder

**You bring the dream. We'll help you build it.**

Aarambh is a voice-friendly, multilingual GenAI co-founder for first-time, women and small-town entrepreneurs in India. It helps a founder test an idea, work out the money, write a plan, find government schemes, register, sell in new places and track growth, in simple words.

Built for **GHCI 27 - Problem Statement 1: Founder's Edge, GenAI for Equitable Entrepreneurship**.

**Team name:** InvictusX  
**Team members:** Sanjana Vikram Baid, Shreya Vikram Baid

## The problem

Many people with a good business idea have no one to ask. Advice is mostly in English, written for big companies, and hard to act on. Aarambh answers three questions for them: *Is my idea worth it? What do I do next? Where can I get help?*

## What it does

| Feature | What the founder gets |
| --- | --- |
| AI advisor | A chat that remembers the business and replies in the founder's language |
| Today's steps | Small daily tasks that fit the business, while testing an idea. Unfinished ones carry over, finished ones are saved, and progress notes shape the next ones |
| Journey | Four stages: idea, validating, registered, running. The idea stage is complete only after all its daily steps, 5 to 10 depending on the idea |
| Market research | Viability score, market size estimate, competitors and fatal flaws |
| Money planner | Pricing, break-even and cash flow, calculated by code and not guessed by AI. Questions are worded for food, service or product businesses |
| Business plan | Business plan, pitch and grant application drafts, after a few questions that fit the business |
| Schemes and registration | Matching government schemes, shown for a special group only when the founder may qualify, a compliance checklist and questions answered with sources |
| Mentors | Support organisations matched to the founder's state, stage and needs |
| Where to sell next | Towns across India within 500 km where the founder still earns after travel costs |
| Growth tracker | Monthly sales and costs, filled one month after another, with AI insights |
| Documents | Research, money and plan reports as PDF |

## Designed for low digital literacy

- English, Hindi, Gujarati and Marathi
- Speak instead of typing, with time to pause and think, and listen to answers
- Small, clear next steps
- Light and dark themes, and layouts for phones and computers
- Honest warnings when a number is only an estimate

## How a founder moves through Aarambh

```mermaid
flowchart TD
    A([Sign up]) --> B[Choose language and describe the business]
    B --> C{Current stage}
    C -->|Idea| D[Daily steps, market research and money plan]
    D --> E[Validating: daily steps with progress notes]
    E --> F[Business plan, schemes and mentors]
    F --> G[Registered: Udyam, GST or FSSAI as needed]
    G --> H[Running: monthly growth tracker]
    H --> I[Sell in new towns]
    C -->|Validating| E
    C -->|Registered| G
    C -->|Running| H
```

## Architecture

```mermaid
flowchart TD
    U([Entrepreneur]) -->|voice or text| W

    subgraph W[Web app: React and TypeScript]
        P[Pages: dashboard, research, finance, plan, schemes, mentors, expand, tracker]
        V[Voice input and read aloud]
        L[Translations: en, hi, gu, mr]
        C[API client]
        P --> C
    end

    C -->|REST with login token| R

    subgraph B[Backend: FastAPI]
        R[API routes]
        AG[AI agents: advisor, research, plan, finance, schemes, growth]
        EN[Rule engines: money, journey, compliance, scheme and mentor matching, location]
        RAG[Scheme question answering]
        PDF[PDF builders]
        R --> AG
        R --> EN
        R --> RAG
        R --> PDF
    end

    AG --> LLM[Groq LLM with 3 rotating keys]
    RAG --> LLM
    RAG --> VDB[(ChromaDB)]
    VDB --> KB[Verified scheme notes]
    EN --> DATA[Mentor directory and Indian towns]
    EN --> OSRM[OSRM road distances]
    R --> DB[(PostgreSQL)]
    P --> MAP[OpenStreetMap tiles]
```

## How AI is used

Aarambh uses an LLM (`openai/gpt-oss-120b` on Groq) where language and judgement help, and plain code where numbers and rules must be correct.

| Done by AI | Done by code |
| --- | --- |
| Advisor chat and daily steps | Pricing, break-even and cash flow |
| Market research and flaws | GST, FSSAI and compliance rules |
| Business plan, pitch and grant drafts | Scheme and mentor matching |
| Answers about schemes, from retrieved sources | Travel cost and profit per town |
| Growth insights | Journey stage and task carry over |

**Guardrails**

- Scheme answers use only the retrieved notes and show their source and the date checked
- AI replies are validated before they are shown or saved
- The advisor is told never to invent figures or promise a loan or approval
- If one Groq key hits its limit, the next one takes over

AI coding assistants were also used during development.

## Tech stack

| Layer | Tools |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, shadcn/ui, react-i18next, Recharts, Leaflet |
| Voice | Web Speech API |
| Backend | FastAPI, SQLAlchemy, Pydantic |
| AI | Groq, ChromaDB for retrieval |
| Data | PostgreSQL |
| Documents | fpdf2 with Noto fonts |
| Testing | pytest |

## Run it locally

You need Python 3.11 or newer, Node.js 22.12 or newer, Docker and at least one [Groq API key](https://console.groq.com/keys).

**1. Get the code and settings**

```bash
git clone https://github.com/SanjanaBaid/Aarambh-AI.git
cd Aarambh-AI
cp .env.example .env
```

In `.env`, set `GROQ_API_KEYS` (one key, or several separated by commas) and a long random `JWT_SECRET`.

**2. Start the database**

```bash
docker compose up -d
```

**3. Start the backend**

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

On Windows PowerShell, use `.venv\Scripts\Activate.ps1` instead of the `source` line.

**4. Start the frontend** in a second terminal

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The first scheme question takes longer because the search model is downloaded once.

**Run the tests**

```bash
cd backend
python -m pytest tests -q
```

## Project structure

```
backend/app/
  agents/        AI agents and daily step rules
  api/           Routes
  financial/     Money calculations
  location/      Towns, travel cost and profit
  mentors/       Mentor directory and matching
  rag/           Scheme knowledge and retrieval
  schemes/       Scheme matching and compliance
  documents/     PDF reports
frontend/src/
  pages/         Screens
  components/    Shared parts
  i18n/          Four languages
```

## Current limits

- Four languages so far
- Voice quality depends on the browser and device. Chrome and Edge work best
- Market research is an AI estimate, not a field survey
- Expansion suggestions do not know local demand, competitors or prices
- Scheme rules change, so founders should confirm on the official portal
- It needs an internet connection

## What comes next

**More languages**
- Tamil, Telugu, Bengali, Kannada, Malayalam, Punjabi, Odia and more

**Help to sell**
- Poster generation for offers and festivals, with the founder's product photo
- WhatsApp product cards and a UPI QR code
- AI-drafted replies to customer messages
- A simple digital storefront

**Help to run the business**
- Stock tracking with reorder reminders
- Sales and expense entry by voice, every day
- Reminders for GST, licence renewals and loan payments

**Reach more founders**
- A WhatsApp assistant, so no new app is needed
- An installable app that works on weak networks
- Login with phone OTP

**Better advice**
- State-level schemes and a larger, regularly verified mentor list
- Local price and demand data for market research and expansion

## Credits

- Place data from [GeoNames](https://www.geonames.org), CC BY 4.0
- Maps by [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors
- Road distances by [OSRM](https://project-osrm.org)

## Team InvictusX

- [Sanjana Vikram Baid](https://github.com/SanjanaBaid)
- Shreya Vikram Baid