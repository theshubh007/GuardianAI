# Design Document

## Overview

Guardian-Lite is an event-driven clinical handoff system built on a three-tier architecture: a React-based frontend (Web App), a thin Node.js orchestration layer (Controller API), and an external multi-agent workflow (StackAI). The system integrates Airia for AI governance and Apify for policy freshness. Data flows through three primary loops: handoff initiation, reactive event processing, and policy refresh. The architecture prioritizes loose coupling, real-time updates via SSE, and simple file-based persistence for demo purposes.

## Architecture

### System Context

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
│    StackAI       │          │   Apify      │
│  Multi-Agent     │          │   Actor      │
│   Workflow       │          │  (Crawler)   │
└────────┬─────────┘          └──────┬───────┘
         │                           │
         │ All LLM calls             │ Webhook
         ▼                           ▼
    ┌─────────┐              ┌──────────────┐
    │  Airia  │              │ Knowledge    │
    │ Gateway │              │   Store      │
    └─────────┘              └──────────────┘
```

### Component Responsibilities

**Web App (Frontend)**
- Renders Bed Board, Patient Panel, Live Feed, and Weights Panel
- Sends user actions (Start Handoff, Simulate Lab, Acknowledge, Feedback)
- Consumes SSE stream for real-time UI updates
- No business logic; pure presentation layer

**Controller API (Backend)**
- Thin orchestration: routes events, triggers workflows, manages state
- Exposes REST endpoints for UI and StackAI nodes
- Maintains simple JSON stores (patients, KB, weights, logs)
- Publishes SSE stream for Live Feed updates
- No AI logic; delegates reasoning to StackAI

**StackAI Workflow**
- Multi-agent pipeline: Reader → Analyst → Safety → Communicator
- Calls Controller for data (patient, KB)
- Returns structured decision package
- All LLM calls routed through Airia

**Airia**
- AI gateway: routes, governs, and observes all LLM calls
- Applies PII redaction, model selection, cost policies
- Provides telemetry dashboards

**Apify**
- Crawls policy pages on schedule or trigger
- Posts extracted text to Controller webhook
- Keeps Knowledge Store fresh

## Components and Interfaces

### 1. Web App (React SPA)

**Technology:** React 18, Vite, TailwindCSS

**Views:**

*Bed Board*
- Grid of 6 cards (Bed 10-15)
- Each card: bed ID, patient name, status color, two buttons
- Status colors: 🟢 (idle), 🟡 (handoff in progress), 🔴 (critical gaps)

*Patient Panel (modal/slide-over)*
- I-PASS Summary (text block)
- Critical Items (list with citations)
- Acknowledge / Not useful buttons
- Countdown timer (MM:SS)

*Live Feed (right sidebar)*
- Scrollable timeline
- Event entries: timestamp, icon, message
- Auto-scrolls to latest

*Weights Panel (small widget)*
- Shows 3 weights: allergy_missing, pending_labs, code_status_outdated
- Updates in real-time

**State Management:**
- React Context or Zustand for global state
- SSE connection managed in custom hook

**API Client:**
```typescript
interface APIClient {
  startHandoff(patientId: string): Promise<void>
  simulateLabResult(patientId: string, lab: LabResult): Promise<void>
  submitFeedback(feedback: Feedback): Promise<void>
  connectStream(onEvent: (event: StreamEvent) => void): EventSource
}
```

### 2. Controller API (Node.js + Express)

**Technology:** Node.js 20, Express, simple JSON file I/O

**Endpoints:**

```typescript
// Event ingestion
POST /events/handoff.start
  Body: { patientId: string, by: string, ts: string }
  Response: 202 Accepted

POST /events/lab.result
  Body: { patientId: string, name: string, value: number, unit: string, flag: string, ts: string }
  Response: 202 Accepted

// Data access for StackAI
GET /patient/:id
  Response: { patientId, demographics, vitals, meds, orders, allergies, history }

POST /kb/search
  Body: { query: string }
  Response: { snippets: [{ source_url, title, text }] }

// External integrations
POST /apify-hook
  Body: { url: string, title: string, text: string, ts: string }
  Response: 200 OK

// Feedback
POST /feedback
  Body: { patientId: string, alertId: string, useful: boolean, ack_ms: number }
  Response: 200 OK

// Real-time stream
GET /stream
  Response: text/event-stream (SSE)
```

**Internal Modules:**

*EventBus*
- In-memory pub/sub for internal events
- Events: handoff_started, lab_arrived, agent_running, decision_made, alert_sent, ack_received, kb_updated, weights_updated

*PatientStore*
- Loads data/patients.json on startup
- Provides get(id) and overlay(id, updates)
- Synthea-derived records with realistic clinical data

*KnowledgeStore*
- Loads data/kb/*.json on startup
- Provides search(query) using simple text matching or embeddings
- Upsert(doc) for Apify updates

*LearningLoop*
- Loads data/weights.json
- Updates weights based on feedback
- Formula: if useful && ack_ms < 120000 then weight += 0.03 else weight -= 0.01
- Clamps weights to [0.3, 1.0]

*StackAIClient*
- Triggers workflow runs via StackAI API
- Passes { patientId, weights } as input
- Polls or receives callback with decision package

*StreamManager*
- Manages SSE connections
- Broadcasts events to all connected clients

**Data Files:**

```
data/
  patients.json          # Array of 10-15 patient records
  kb/
    seed_policy_1.json   # { id, title, source_url, text, last_crawled }
    seed_policy_2.json
    ...
  weights.json           # { allergy_missing: 0.90, pending_labs: 0.70, ... }
  logs/
    alerts_log.json      # Array of { alertId, patientId, ts, gaps, decision, useful, ack_ms }
```

### 3. StackAI Workflow

**Nodes:**

*1. Reader (HTTP Tool)*
- Method: GET
- URL: {CONTROLLER_URL}/patient/{patientId}
- Output: patient_json

*2. KB Search (HTTP Tool or RAG)*
- Method: POST
- URL: {CONTROLLER_URL}/kb/search
- Body: { query: "pre-op allergy verification" }
- Output: policy_snippets (array)

*3. Analyst (LLM via Airia)*
- Model: GPT-4 or Claude (routed by Airia)
- Input: patient_json, weights (from workflow variables)
- Prompt: "Generate I-PASS summary. Identify gaps (allergy_missing, pending_labs, code_status_outdated). Prioritize using weights: {weights}. Output JSON: { ipass, gaps: [{ type, priority }] }"
- Output: { ipass: string, gaps: Gap[] }

*4. Safety (LLM via Airia)*
- Model: GPT-4 (higher accuracy)
- Input: ipass, gaps, policy_snippets
- Prompt: "Verify gaps against policies. Return decision (PROCEED/HOLD), confidence, and citations. Output JSON: { decision, confidence, citations: [{ title, source_url }] }"
- Output: { decision: string, confidence: number, citations: Citation[] }

*5. Communicator (LLM or Function)*
- Input: gaps, decision, citations
- Prompt: "Generate alert text, severity, and timer. Output JSON: { severity, alert_text, timer_seconds }"
- Output: { severity: string, alert_text: string, timer_seconds: number }

*Final Output (combined):*
```json
{
  "patientId": "bed-12",
  "ipass": "Illness severity: moderate...",
  "gaps": [
    { "type": "allergy_missing", "priority": "CRITICAL" },
    { "type": "labs_pending", "priority": "CRITICAL" }
  ],
  "decision": "PROCEED",
  "confidence": 0.92,
  "citations": [
    { "title": "Pre-op Checklist", "source_url": "https://..." }
  ],
  "action_package": {
    "severity": "critical",
    "alert_text": "Peanut allergy not in current chart; verify before anesthesia.",
    "timer_seconds": 300
  }
}
```

**Airia Integration:**
- All LLM nodes configured with Airia gateway URL
- Airia applies routing rules:
  - Safety → high-accuracy model
  - Analyst/Communicator → balanced model
- Airia logs all calls for telemetry

### 4. Apify Actor

**Actor Type:** Web Scraper (Cheerio or Puppeteer)

**Configuration:**
```json
{
  "startUrls": [
    "https://example-hospital.org/policies/pre-op-checklist",
    "https://example-hospital.org/policies/allergy-verification"
  ],
  "pageFunction": "extract title, body text",
  "webhook": "https://{CONTROLLER_URL}/apify-hook"
}
```

**Output Format:**
```json
{
  "url": "https://...",
  "title": "Preoperative Checklist",
  "text": "Allergies must be verified...",
  "ts": "2025-10-17T10:30:00Z"
}
```

**Trigger:** Manual or scheduled (daily)

## Data Models

### Patient Record
```typescript
interface Patient {
  patientId: string          // e.g., "bed-12"
  demographics: {
    name: string
    age: number
    gender: string
  }
  vitals: {
    bp: string
    hr: number
    temp: number
    spo2: number
  }
  meds: Medication[]
  orders: Order[]
  allergies: Allergy[]
  history: string
  labs?: LabResult[]         // Overlayed dynamically
}

interface Medication {
  name: string
  dose: string
  route: string
  frequency: string
}

interface Order {
  type: string               // e.g., "surgery", "imaging"
  description: string
  scheduled: string
}

interface Allergy {
  allergen: string
  reaction: string
  severity: string
}

interface LabResult {
  name: string
  value: number
  unit: string
  flag: string               // "normal", "critical"
  timestamp: string
}
```

### Gap
```typescript
interface Gap {
  type: string               // "allergy_missing", "pending_labs", "code_status_outdated"
  priority: string           // "CRITICAL", "IMPORTANT", "ROUTINE"
  description?: string
}
```

### Decision Package
```typescript
interface DecisionPackage {
  patientId: string
  ipass: string
  gaps: Gap[]
  decision: "PROCEED" | "HOLD"
  confidence: number
  citations: Citation[]
  action_package: {
    severity: string
    alert_text: string
    timer_seconds: number
  }
}

interface Citation {
  title: string
  source_url: string
  excerpt?: string
}
```

### Feedback
```typescript
interface Feedback {
  patientId: string
  alertId: string
  useful: boolean
  ack_ms: number             // Time to acknowledge in milliseconds
  ts: string
}
```

### Stream Event
```typescript
interface StreamEvent {
  type: string               // "handoff_started", "agent_running", "decision_made", etc.
  patientId?: string
  message: string
  data?: any
  ts: string
}
```

### Weights
```typescript
interface Weights {
  allergy_missing: number    // 0.3 - 1.0
  pending_labs: number
  code_status_outdated: number
}
```

## Data Flow

### Flow A: Handoff Start (Primary)

1. Nurse clicks "Start Handoff" on Bed 12
2. Web App → Controller: `POST /events/handoff.start { patientId: "bed-12" }`
3. Controller:
   - Emits `handoff_started` event to EventBus
   - Pushes to SSE stream
   - Triggers StackAI workflow with `{ patientId: "bed-12", weights: {...} }`
4. StackAI Reader → Controller: `GET /patient/bed-12`
5. Controller returns patient JSON
6. StackAI KB Search → Controller: `POST /kb/search { query: "pre-op allergy" }`
7. Controller returns policy snippets
8. StackAI Analyst (via Airia):
   - Processes patient + weights
   - Generates I-PASS + gaps with priorities
9. StackAI Safety (via Airia):
   - Verifies gaps against policies
   - Returns decision + citations
10. StackAI Communicator:
    - Generates action package
11. StackAI → Controller: Returns full decision package
12. Controller:
    - Emits `decision_made` event
    - Pushes to SSE stream with decision data
    - Logs to alerts_log.json
13. Web App (via SSE):
    - Updates Bed 12 card to 🔴
    - Opens Patient Panel with I-PASS + critical items + citations
    - Starts countdown timer
    - Appends events to Live Feed

### Flow B: Lab Result (Reactive)

1. Nurse clicks "Simulate Lab Result" on Bed 12
2. Web App → Controller: `POST /events/lab.result { patientId: "bed-12", name: "Troponin", value: 2.8, flag: "critical" }`
3. Controller:
   - Overlays lab result onto patient record
   - Emits `lab_arrived` event
   - Pushes to SSE stream
   - Re-triggers StackAI workflow (same flow as A)
4. StackAI re-runs with updated patient data
5. Safety detects critical lab + policy violation
6. Communicator generates urgent action: "Notify attending; postpone surgery"
7. Controller pushes new alert to SSE
8. Web App updates Bed 12 to 🔴, adds urgent item to panel, updates Live Feed

### Flow C: Policy Refresh

1. Apify Actor runs (scheduled or manual)
2. Actor crawls policy pages, extracts text
3. Apify → Controller: `POST /apify-hook { url, title, text, ts }`
4. Controller:
   - Normalizes text
   - Upserts into data/kb/{id}.json with last_crawled timestamp
   - Emits `kb_updated` event
   - Pushes to SSE stream
5. Web App appends "Policy updated 3m ago" to Live Feed
6. Next handoff: Safety uses new policy text, potentially returns different citation

### Flow D: Learning Loop

1. Nurse clicks "Acknowledge" in Patient Panel (after 42 seconds)
2. Web App → Controller: `POST /feedback { patientId: "bed-12", alertId: "a-123", useful: true, ack_ms: 42000 }`
3. Controller:
   - Appends to data/logs/alerts_log.json
   - Calls LearningLoop.update(feedback)
4. LearningLoop:
   - Identifies triggered features (e.g., allergy_missing, pending_labs)
   - Since useful=true and ack_ms < 120000: allergy_missing += 0.03, pending_labs += 0.03
   - Clamps to [0.3, 1.0]
   - Writes updated weights to data/weights.json
   - Emits `weights_updated` event
5. Controller pushes to SSE stream
6. Web App updates Weights Panel: allergy_missing 0.90 → 0.93
7. Next handoff: Analyst receives new weights, re-prioritizes gaps

## Error Handling

### StackAI Workflow Failures
- Controller sets timeout (30s) for workflow response
- If timeout: emit `agent_timeout` event, display "System unavailable" in UI
- Retry logic: exponential backoff (3 attempts)

### Airia Gateway Failures
- Airia provides failover routing
- If primary model unavailable, routes to backup
- Controller receives error response: log and display generic message

### Apify Webhook Failures
- Controller validates webhook payload schema
- If invalid: log error, return 400, do not update KB
- If Apify unreachable: KB uses stale data, no impact on handoffs

### Patient Data Missing
- If GET /patient/:id returns 404: display "Patient not found" in UI
- Workflow aborts gracefully

### KB Search Empty Results
- Safety node proceeds with "No policy found" citation
- Decision defaults to PROCEED with low confidence

### SSE Connection Loss
- Web App detects disconnect, attempts reconnect (exponential backoff)
- Displays "Reconnecting..." banner
- On reconnect, fetches latest state via REST

## Testing Strategy

### Unit Tests

**Controller API**
- EventBus: pub/sub correctness
- PatientStore: get, overlay operations
- KnowledgeStore: search, upsert
- LearningLoop: weight update formulas, clamping

**Web App**
- Component rendering (Bed Board, Patient Panel, Live Feed)
- SSE hook: connection, reconnection, event handling
- API client: request formatting

### Integration Tests

**End-to-End Flows**
- Flow A: Start handoff → I-PASS displayed
- Flow B: Lab result → urgent alert
- Flow C: Apify webhook → KB updated → new citation
- Flow D: Acknowledge → weights updated → next handoff re-prioritized

**StackAI Workflow**
- Mock Controller endpoints
- Verify node sequence: Reader → Analyst → Safety → Communicator
- Validate output schema

**Airia Integration**
- Verify all LLM calls routed through Airia
- Check PII redaction (mock patient data with PII)
- Validate model selection (Safety → high-accuracy)

### Manual Testing

**Smoke Tests**
- Start handoff → I-PASS appears, bed color changes, timer starts
- Simulate lab → urgent alert, bed turns red
- Acknowledge within 60s → weights increase
- Run Apify → new citation appears

**Governance Demo**
- Show Airia dashboard with today's calls
- Display cost, latency, model mix

**Freshness Demo**
- Update policy text via Apify
- Start handoff → verify new citation

### Performance Targets
- Handoff start → I-PASS displayed: < 10s
- Lab result → alert: < 5s
- SSE event → UI update: < 2s
- Apify webhook → KB update: < 1s

## Deployment

### Local Development
```
guardian-lite/
  web/          → npm run dev (Vite dev server, port 5173)
  server/       → node index.js (Express, port 3000)
  data/         → seeded on first run
```

### Demo Environment
- Frontend: Static build deployed to Vercel/Netlify
- Backend: Node.js on Render/Railway
- StackAI: Cloud-hosted workflow
- Airia: SaaS gateway
- Apify: Cloud-hosted actor

### Environment Variables
```
# Controller
STACKAI_API_KEY=...
STACKAI_WORKFLOW_ID=...
AIRIA_GATEWAY_URL=...
PORT=3000

# Web App
VITE_API_URL=http://localhost:3000
```

## Security Considerations

- No real PHI: all patient data is synthetic (Synthea-derived)
- Airia PII redaction: additional safety layer
- No authentication required for demo
- CORS: Controller allows Web App origin
- Input validation: Controller validates all POST payloads

## Future Enhancements

- Persistent database (PostgreSQL) instead of JSON files
- Real-time collaboration (multiple nurses viewing same handoff)
- Mobile app (React Native)
- Voice input for handoff notes
- Integration with real EHR systems (HL7 FHIR)
- Advanced learning (reinforcement learning instead of simple bandit)
