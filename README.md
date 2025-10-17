# Guardian-Lite

AI-powered clinical handoff system with real-time safety monitoring and decision support during patient transitions. Guardian-Lite uses event-driven architecture with StackAI multi-agent workflows, Airia governance, and Apify policy freshness to deliver intelligent, policy-grounded alerts that adapt through nurse feedback.

## Features

- **Bed Board Interface**: Visual dashboard showing patient status across beds 10-15
- **AI-Generated I-PASS Summaries**: Automated handoff summaries with critical gap identification
- **Policy-Grounded Safety**: Real-time verification against hospital policies with citations
- **Adaptive Learning**: System improves prioritization based on nurse feedback
- **Live Event Feed**: Real-time timeline of all system actions and decisions
- **Policy Freshness**: Automated crawling keeps knowledge base current

## Project Structure

```
guardian-lite/
├── web/                    # Frontend SPA (React + Vite + TypeScript + TailwindCSS)
├── server/                 # Controller API (Node.js + Express + TypeScript)
├── data/                   # Data stores (JSON files for demo)
│   ├── patients.json       # Synthetic patient records (Synthea-derived)
│   ├── kb/                 # Knowledge base (policy documents)
│   ├── logs/               # Alerts and feedback logs
│   └── weights.json        # Learning weights
├── integrations/
│   ├── stackai/            # StackAI workflow documentation
│   ├── airia/              # Airia configuration notes
│   └── apify/              # Apify actor configuration
└── .kiro/specs/            # Feature specifications
```

## Prerequisites

- **Node.js** 20+ and npm
- **StackAI Account**: For multi-agent workflow orchestration
- **Airia Account**: For AI governance and observability
- **Apify Account**: For policy crawling (optional for basic demo)

## Quick Start

### 1. Install Dependencies

Install web dependencies:
```bash
cd web
npm install
```

Install server dependencies:
```bash
cd server
npm install
```

### 2. Configure Environment Variables

#### Web App Configuration

Copy the example file:
```bash
cp web/.env.example web/.env
```

Edit `web/.env`:
```env
# URL of the Controller API
VITE_API_URL=http://localhost:3000
```

#### Server Configuration

Copy the example file:
```bash
cp server/.env.example server/.env
```

Edit `server/.env`:
```env
# Server port
PORT=3000

# StackAI Configuration
STACKAI_API_KEY=your_stackai_api_key_here
STACKAI_WORKFLOW_ID=your_workflow_id_here

# Airia Configuration
AIRIA_GATEWAY_URL=your_airia_gateway_url_here
```

**Environment Variable Details:**

| Variable | Description | Where to Get It |
|----------|-------------|-----------------|
| `VITE_API_URL` | Controller API endpoint | Use `http://localhost:3000` for local dev |
| `PORT` | Server port | Default: 3000 |
| `STACKAI_API_KEY` | StackAI API authentication | StackAI Dashboard → Settings → API Keys |
| `STACKAI_WORKFLOW_ID` | Workflow identifier | StackAI Dashboard → Your Workflow → ID in URL |
| `AIRIA_GATEWAY_URL` | Airia gateway endpoint | Airia Console → Gateway → Endpoint URL |

### 3. Set Up StackAI Workflow

See [integrations/stackai/README.md](integrations/stackai/README.md) for detailed workflow setup instructions.

**Quick Overview:**
1. Create a new workflow in StackAI
2. Add nodes: Reader (HTTP) → KB Search (HTTP) → Analyst (LLM) → Safety (LLM) → Communicator (LLM)
3. Configure each node to call Controller API endpoints
4. Route all LLM calls through Airia gateway
5. Copy the workflow ID to your `.env` file

### 4. Set Up Airia Gateway

See [integrations/airia/README.md](integrations/airia/README.md) for detailed Airia configuration.

**Quick Overview:**
1. Create an Airia account
2. Set up gateway with model routing rules
3. Configure PII redaction policies
4. Copy gateway URL to your `.env` file

### 5. Set Up Apify Actor (Optional)

See [integrations/apify/README.md](integrations/apify/README.md) for detailed Apify setup.

**Quick Overview:**
1. Create an Apify account
2. Create a Web Scraper actor
3. Configure to crawl policy URLs
4. Set webhook to `http://your-server/apify-hook`

### 6. Start the Application

Start the server (in one terminal):
```bash
cd server
npm run dev
```

Start the web app (in another terminal):
```bash
cd web
npm run dev
```

The web app will be available at `http://localhost:5173`

## Demo Script

### Smoke Test: Complete Handoff Flow

**1. Start a Handoff**
- Open the web app at `http://localhost:5173`
- Click "Start Handoff" on Bed 12
- Observe:
  - Bed card turns yellow (handoff in progress)
  - Live Feed shows "Handoff started" event
  - Live Feed shows "Agents running" event
  - Within 10 seconds, Patient Panel opens with I-PASS summary
  - Critical items list appears with policy citations
  - Countdown timer starts
  - Bed card turns red if critical gaps exist

**2. Simulate Lab Result**
- Click "Simulate Lab Result" on Bed 12
- Enter lab data:
  - Name: `Troponin`
  - Value: `2.8`
  - Unit: `ng/mL`
  - Flag: `critical`
- Click Submit
- Observe:
  - Live Feed shows "Lab result arrived" event
  - Workflow re-runs automatically
  - New urgent alert appears in Patient Panel
  - Bed status updates to red

**3. Acknowledge Alert**
- Click "Acknowledge" button in Patient Panel (within 60 seconds)
- Observe:
  - Live Feed shows "Alert acknowledged" with response time
  - Patient Panel closes
  - Live Feed shows "Weights updated" event
  - Weights Panel shows increased values

**4. Test Learning Loop**
- Start another handoff on Bed 13
- Observe:
  - Gap prioritization reflects updated weights
  - Previously acknowledged gap types appear higher in priority

**5. Policy Refresh (if Apify configured)**
- Trigger Apify actor run manually
- Observe:
  - Live Feed shows "Policy updated" event
  - Start new handoff
  - New citations appear in Patient Panel

### Expected Results

- **Handoff Start → I-PASS Display**: < 10 seconds
- **Lab Result → Alert**: < 5 seconds
- **SSE Event → UI Update**: < 2 seconds
- **Bed Status Colors**: Green (idle) → Yellow (processing) → Red (critical)
- **Learning**: Weights increase by 0.03 for fast acknowledgments
- **Policy Freshness**: New citations appear after KB update

## Architecture Overview

### System Components

```
┌─────────────┐
│   Nurse     │
│  (Browser)  │
└──────┬──────┘
       │
       ▼
┌─────────────────────────────────────────────────────────┐
│                      Web App (SPA)                       │
│  ┌──────────┐  ┌──────────────┐  ┌────────────────┐   │
│  │Bed Board │  │Patient Panel │  │  Live Feed     │   │
│  └──────────┘  └──────────────┘  └────────────────┘   │
└───────────────────────┬─────────────────────────────────┘
                        │ REST + SSE
                        ▼
┌─────────────────────────────────────────────────────────┐
│              Controller API (Node.js)                    │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐             │
│  │ Events   │  │ Patient  │  │ Learning │             │
│  │ Handler  │  │ Store    │  │ Loop     │             │
│  └──────────┘  └──────────┘  └──────────┘             │
└───────┬─────────────────────────────┬───────────────────┘
        │                             │
        │ Trigger Workflow            │ Query KB
        ▼                             ▼
┌──────────────────┐          ┌──────────────┐
│    StackAI       │          │   Apify  
