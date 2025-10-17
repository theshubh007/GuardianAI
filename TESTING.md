# Guardian-Lite Testing Guide

This document provides end-to-end testing procedures for the Guardian-Lite system.

## Prerequisites

Before testing, ensure:
- Controller API is running on `http://localhost:3000`
- Web App is running on `http://localhost:5173`
- StackAI workflow is configured and accessible
- Airia gateway is set up with API key
- Apify actor is configured (optional for KB refresh tests)

## Environment Setup

### Controller .env

```env
PORT=3000
STACKAI_API_KEY=your-stackai-api-key
STACKAI_WORKFLOW_ID=your-workflow-id
STACKAI_API_URL=https://api.stack-ai.com/v1
AIRIA_GATEWAY_URL=https://gateway.airia.com/v1/your-project-id
AIRIA_API_KEY=your-airia-api-key
APIFY_API_TOKEN=your-apify-token
```

### Web App .env

```env
VITE_API_URL=http://localhost:3000
```

## Test 1: Wire Controller to StackAI

**Objective:** Verify Controller can trigger StackAI workflow and receive decision package

### Steps

1. **Start Controller server:**
   ```bash
   cd server
   npm start
   ```

2. **Verify StackAI configuration:**
   - Check `.env` has `STACKAI_API_KEY` and `STACKAI_WORKFLOW_ID`
   - Verify StackAI workflow is published and active

3. **Test workflow trigger via API:**
   ```bash
   curl -X POST http://localhost:3000/events/handoff.start \
     -H "Content-Type: application/json" \
     -d '{
       "patientId": "bed-10",
       "by": "nurse.test",
       "ts": "2025-10-17T10:00:00Z"
     }'
   ```

4. **Expected response:**
   ```
   HTTP 202 Accepted
   ```

5. **Check Controller logs:**
   ```
   [POST /events/handoff.start] Received handoff request for bed-10
   [EventBus] Emitting handoff_started event
   [StackAIClient] Triggering workflow for bed-10
   [StackAIClient] Workflow started: run_id_12345
   [EventBus] Emitting agent_running event
   ```

6. **Wait for workflow completion (30-60 seconds)**

7. **Check for decision package in logs:**
   ```
   [StackAIClient] Workflow completed: run_id_12345
   [StackAIClient] Decision: PROCEED, Confidence: 0.85
   [EventBus] Emitting decision_made event
   [StreamManager] Broadcasting decision to 1 clients
   ```

8. **Verify decision package structure:**
   - Should contain: patientId, ipass, gaps, decision, confidence, citations, action_package
   - Should be appended to `data/logs/alerts_log.json`

### Success Criteria

- ✅ Controller successfully triggers StackAI workflow
- ✅ Workflow completes within 60 seconds
- ✅ Decision package received with all required fields
- ✅ Events emitted: handoff_started, agent_running, decision_made
- ✅ Decision logged to alerts_log.json



## Test 2: Handoff Flow End-to-End

**Objective:** Verify complete handoff flow from Web App through to Patient Panel display

### Steps

1. **Start both servers:**
   ```bash
   # Terminal 1
   cd server
   npm start

   # Terminal 2
   cd web
   npm run dev
   ```

2. **Open Web App:**
   - Navigate to `http://localhost:5173`
   - Verify connection indicator shows "Connected" (green dot)

3. **Verify Live Feed is empty:**
   - Should show "No events yet"

4. **Click "Start Handoff" on Bed 10:**
   - Click the "Start Handoff" button on bed-10 card
   - Bed status should change to yellow (processing)

5. **Monitor Live Feed:**
   - Should see events appear in real-time:
     1. 🏥 "Handoff started for bed-10"
     2. ⚙️ "Agent analyzing patient bed-10"
     3. ✓ "Decision made: PROCEED (Confidence: 85%)"
     4. ⚠️ "Alert sent to clinician"

6. **Verify Patient Panel opens:**
   - Panel should slide in from right
   - Should display patient name and bed ID

7. **Check I-PASS Summary:**
   - Should show structured I-PASS text with sections:
     - Illness severity
     - Patient summary
     - Action list
     - Situation awareness
     - Synthesis by receiver

8. **Check Critical Items:**
   - Should list identified gaps (e.g., "Allergy Missing")
   - Each item should have priority indicator
   - Should show policy citations with clickable links

9. **Verify Countdown Timer:**
   - Timer should be running (e.g., "01:58")
   - Should count down every second
   - Format: MM:SS

10. **Check Bed Status:**
    - Bed card should show appropriate color:
      - 🟢 Green: No critical issues (PROCEED)
      - 🔴 Red: Critical issues (HOLD)

### Success Criteria

- ✅ Handoff triggered from Web App
- ✅ SSE events appear in Live Feed in correct order
- ✅ Patient Panel opens with decision package
- ✅ I-PASS summary displays correctly
- ✅ Critical items list shows gaps with citations
- ✅ Countdown timer starts and updates
- ✅ Bed status updates based on decision
- ✅ All UI elements render without errors



## Test 3: Lab Result Flow

**Objective:** Verify system responds to new lab results with urgent alerts

### Steps

1. **Start with active handoff:**
   - Complete Test 2 first (handoff for bed-10)
   - Patient Panel should be open

2. **Click "Simulate Lab Result" on Bed 10:**
   - Click the "Simulate Lab Result" button
   - Lab result modal should open

3. **Enter critical lab values:**
   ```
   Name: Potassium
   Value: 6.8
   Unit: mEq/L
   Flag: CRITICAL
   ```

4. **Submit lab result:**
   - Click "Submit"
   - Modal should close

5. **Monitor Live Feed:**
   - Should see new events:
     1. 🧪 "Lab result arrived: Potassium 6.8 mEq/L (CRITICAL)"
     2. ⚙️ "Agent re-analyzing patient bed-10"
     3. ✓ "Decision made: HOLD (Confidence: 95%)"
     4. ⚠️ "Urgent alert sent"

6. **Verify Patient Panel updates:**
   - Should show updated decision package
   - Critical items should include "Pending Labs: Critical potassium"
   - Timer should reset

7. **Check Bed Status:**
   - Bed card should turn RED (🔴)
   - Indicates HOLD decision

8. **Verify workflow re-ran:**
   - Check Controller logs for second workflow trigger
   - Should show updated patient data with new lab result

### Test with Normal Lab Result

9. **Simulate normal lab:**
   ```
   Name: Hemoglobin
   Value: 13.5
   Unit: g/dL
   Flag: NORMAL
   ```

10. **Verify behavior:**
    - Workflow should re-run
    - Decision may remain PROCEED
    - Bed status stays green or yellow
    - Live Feed shows lab_arrived event

### Success Criteria

- ✅ Lab result triggers workflow re-run
- ✅ Patient data updated with new lab values
- ✅ Urgent alert generated for critical values
- ✅ Bed status changes to red for HOLD decision
- ✅ Patient Panel updates with new decision
- ✅ Timer resets on new alert
- ✅ Live Feed shows all events in sequence



## Test 4: Feedback and Learning Loop

**Objective:** Verify feedback system updates weights and affects future prioritization

### Part A: Positive Feedback (Quick Acknowledgment)

1. **Start handoff for bed-11:**
   - Click "Start Handoff" on bed-11
   - Wait for Patient Panel to open

2. **Note initial weights:**
   - Check Weights Panel on right side
   - Record current values (e.g., allergy_missing: 0.90)

3. **Acknowledge alert quickly (within 60 seconds):**
   - Click "Acknowledge" button
   - Note the elapsed time (should be < 60s)

4. **Monitor Live Feed:**
   - Should see: 👍 "Feedback received: Useful (Response time: 45s)"
   - Should see: ⚖️ "Learning weights updated"

5. **Check Weights Panel:**
   - Weight for acknowledged gap type should INCREASE by ~0.03
   - Example: allergy_missing: 0.90 → 0.93
   - Progress bars should animate to new values

6. **Verify persistence:**
   - Check `data/weights.json` file
   - Should contain updated values

### Part B: Negative Feedback (Slow Response)

7. **Start handoff for bed-12:**
   - Click "Start Handoff" on bed-12
   - Wait for Patient Panel to open

8. **Wait 2+ minutes before responding:**
   - Let timer run past 02:00
   - Click "Not Useful" button

9. **Monitor Live Feed:**
   - Should see: 👍 "Feedback received: Not useful (Response time: 125s)"
   - Should see: ⚖️ "Learning weights updated"

10. **Check Weights Panel:**
    - Weight for gap type should DECREASE by ~0.01
    - Example: pending_labs: 0.70 → 0.69
    - Should stay within bounds [0.3, 1.0]

### Part C: Verify Priority Changes

11. **Start new handoff for bed-13:**
    - Click "Start Handoff" on bed-13
    - Wait for decision package

12. **Check gap prioritization:**
    - Gaps should be ordered by updated weights
    - Higher weight gaps appear first in Critical Items
    - Confidence scores should reflect new weights

13. **Compare with initial handoff:**
    - Gap ordering may have changed
    - System learned from previous feedback

### Part D: Verify Feedback Logging

14. **Check alerts log:**
    ```bash
    cat data/logs/alerts_log.json
    ```

15. **Verify entries contain:**
    - patientId
    - alertId
    - useful (true/false)
    - ack_ms (response time in milliseconds)
    - timestamp

### Success Criteria

- ✅ Acknowledge button sends feedback to Controller
- ✅ Feedback logged to alerts_log.json
- ✅ Weights updated based on feedback rules:
  - Useful + quick (< 120s): weight += 0.03
  - Not useful OR slow (>= 120s): weight -= 0.01
- ✅ Weights clamped to [0.3, 1.0] range
- ✅ Weights Panel updates in real-time
- ✅ Updated weights persisted to weights.json
- ✅ New handoffs use updated weights for prioritization
- ✅ Live Feed shows weights_updated events



## Test 5: Policy Refresh Flow

**Objective:** Verify Apify actor updates knowledge base and new policies appear in citations

### Prerequisites

- Apify actor configured with webhook to Controller
- At least one policy URL configured in actor

### Steps

1. **Check current knowledge base:**
   ```bash
   ls -la data/kb/
   ```
   - Note existing policy files

2. **Trigger Apify actor:**
   - Option A: Manual run from Apify Console
   - Option B: API trigger:
     ```bash
     curl -X POST https://api.apify.com/v2/acts/YOUR_ACTOR_ID/runs \
       -H "Authorization: Bearer YOUR_APIFY_TOKEN" \
       -d '{"input": {...}}'
     ```

3. **Monitor Controller logs:**
   ```
   [POST /apify-hook] Received webhook from Apify
   [POST /apify-hook] Processing 3 policy updates
   [KnowledgeStore] Upserting policy: Pre-Operative Checklist Policy
   [KnowledgeStore] Upserting policy: Allergy Verification Protocol
   [KnowledgeStore] Upserting policy: Code Status Documentation
   [EventBus] Emitting kb_updated event
   [StreamManager] Broadcasting kb_updated to clients
   ```

4. **Check Live Feed in Web App:**
   - Should see: 📚 "Knowledge base updated: 3 policies refreshed"
   - Event should appear in real-time

5. **Verify new policy files:**
   ```bash
   ls -la data/kb/
   ```
   - Should see new files with current timestamp
   - Example: `policy_pre-op-checklist_20251017.json`

6. **Check policy content:**
   ```bash
   cat data/kb/policy_pre-op-checklist_20251017.json
   ```
   - Should contain: id, title, source_url, text, last_crawled

7. **Test KB search with new policies:**
   ```bash
   curl -X POST http://localhost:3000/kb/search \
     -H "Content-Type: application/json" \
     -d '{"query": "pre-operative checklist"}'
   ```
   - Should return newly scraped policy in results

8. **Start new handoff to verify citations:**
   - Click "Start Handoff" on any bed
   - Wait for Patient Panel

9. **Check Critical Items citations:**
   - Policy citations should reference newly scraped policies
   - Source URLs should match Apify scraped URLs
   - Citation text should be from new policy content

10. **Verify citation links:**
    - Click on policy source URL
    - Should open actual policy page in new tab

### Test with Updated Policy Content

11. **Modify policy on source website** (if possible)
    - Update policy text on hospital website

12. **Re-run Apify actor:**
    - Trigger another scrape

13. **Verify updated content:**
    - Check new policy file has updated text
    - Start handoff and verify citations reflect changes

### Success Criteria

- ✅ Apify actor successfully scrapes policy pages
- ✅ Webhook delivered to Controller /apify-hook endpoint
- ✅ New policy files created in data/kb/
- ✅ kb_updated event appears in Live Feed
- ✅ KB search returns new policies
- ✅ New handoffs cite updated policies
- ✅ Citation links work correctly
- ✅ System handles multiple policy updates in single run

