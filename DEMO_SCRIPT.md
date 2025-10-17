# Guardian-Lite Demo Script

## Overview

This demo script walks through the core functionality of Guardian-Lite, demonstrating the AI-powered clinical handoff system with real-time safety monitoring, policy-grounded decision support, and adaptive learning.

**Duration:** 15-20 minutes  
**Audience:** Clinical administrators, IT stakeholders, nursing leadership  
**Prerequisites:** System running locally or in demo environment

---

## Pre-Demo Setup

### 1. Start the System

```bash
# Terminal 1: Start Controller API
cd server
npm install
node src/index.js

# Terminal 2: Start Web App
cd web
npm install
npm run dev
```

**Verify:**
- Controller running on http://localhost:3000
- Web App accessible at http://localhost:5173
- Console shows "Server listening on port 3000"
- No errors in either terminal

### 2. Verify Data Files

Ensure the following files exist and contain seed data:
- `data/patients.json` (10-15 patient records)
- `data/kb/seed_policy_1.json` (Pre-op checklist policy)
- `data/kb/seed_policy_2.json` (Allergy verification policy)
- `data/weights.json` (Initial learning weights)
- `data/logs/alerts_log.json` (Empty array)

### 3. Open Airia Dashboard

- Navigate to Airia console: https://app.airia.com (or your Airia instance)
- Log in with demo credentials
- Keep dashboard open in separate browser tab for governance demonstration

---

## Demo Flow

## Part 1: Handoff Initiation (Flow A)

**Objective:** Demonstrate AI-generated I-PASS summary with policy-grounded critical gap identification

### Steps

1. **Show Bed Board**
   - Point out 6 bed cards (Bed 10-15)
   - All beds show green status (🟢) - no active handoffs
   - Each card displays patient name and bed ID

2. **Initiate Handoff**
   - Click "Start Handoff" button on **Bed 12**
   - Bed card immediately changes to yellow (🟡) - handoff in progress

3. **Observe Live Feed**
   - Point to Live Feed panel on right side
   - Show real-time events appearing:
     - "Handoff started for bed-12" (timestamp)
     - "Agents running..." (timestamp)
   - Explain: "The system is now calling our multi-agent workflow in StackAI"

4. **Wait for Decision Package** (5-10 seconds)
   - Live Feed updates with:
     - "Decision made: PROCEED (confidence: 0.92)"
     - "Alert sent: Critical gaps identified"

5. **Patient Panel Opens Automatically**
   - Modal/slide-over appears with patient details
   - **I-PASS Summary Section:**
     - Point out structured summary:
       - Illness severity
       - Patient summary
       - Action list
       - Situation awareness
       - Contingency planning
   - **Critical Items Section:**
     - Show 2-3 identified gaps (e.g., "Allergy missing", "Labs pending")
     - Each item labeled with priority: CRITICAL, IMPORTANT, or ROUTINE
     - **Policy Citations** displayed under each item:
       - Title: "Preoperative Checklist"
       - Source URL: clickable link to policy document
   - **Countdown Timer:**
     - Timer starts at 05:00 (5 minutes)
     - Counts down in real-time (MM:SS format)

6. **Bed Status Update**
   - Bed 12 card now shows red (🔴) - critical gaps detected
   - Explain: "Red indicates critical items requiring attention before proceeding"

### Key Talking Points

- "The Analyst agent generated this I-PASS summary by processing the patient's full clinical record"
- "Critical gaps are prioritized using learning weights that adapt based on nurse feedback"
- "Every recommendation is grounded in hospital policy - notice the citations with source URLs"
- "All AI calls are routed through Airia for governance, which we'll see in a moment"

---

## Part 2: Lab Result Simulation (Flow B)

**Objective:** Demonstrate reactive event processing and urgent alert generation

### Steps

1. **Simulate Critical Lab Result**
   - Click "Simulate Lab Result" button on **Bed 12**
   - Modal appears with lab input form
   - Enter the following:
     - **Lab Name:** Troponin
     - **Value:** 2.8
     - **Unit:** ng/mL
     - **Flag:** critical
   - Click "Submit"

2. **Observe Reactive Processing**
   - Live Feed immediately shows:
     - "Lab result arrived: Troponin 2.8 ng/mL (critical)"
     - "Agents running..." (workflow re-triggered)
   - Explain: "The system automatically re-analyzes the patient with the new lab data"

3. **Updated Alert Appears** (3-5 seconds)
   - Patient Panel updates with new critical item:
     - "Elevated troponin detected - notify attending physician immediately"
     - Priority: CRITICAL
     - New citation: "Cardiac Event Protocol"
   - Bed 12 remains red (🔴)
   - Timer resets or shows urgency indicator

4. **Live Feed Updates**
   - "Decision made: HOLD (confidence: 0.95)"
   - "Alert sent: Urgent action required"

### Key Talking Points

- "The system reacts to clinical events in real-time - no manual refresh needed"
- "The Safety agent re-verified the updated patient data against policies"
- "Notice the decision changed from PROCEED to HOLD based on the critical lab"
- "This demonstrates how Guardian-Lite provides continuous monitoring, not just point-in-time checks"

---

## Part 3: Nurse Feedback & Learning Loop (Flow D)

**Objective:** Demonstrate adaptive learning through nurse feedback

### Steps

1. **Acknowledge Alert**
   - In Patient Panel, click "Acknowledge" button
   - Note the elapsed time on timer (e.g., 00:42 - 42 seconds)
   - Panel closes

2. **Observe Learning Update**
   - Live Feed shows:
     - "Feedback received: Acknowledged in 42s"
     - "Weights updated: allergy_missing, pending_labs"

3. **Check Weights Panel**
   - Point to Weights Panel (small widget, typically bottom-right)
   - Show updated values:
     - **allergy_missing:** 0.90 → 0.93 (+0.03)
     - **pending_labs:** 0.70 → 0.73 (+0.03)
     - **code_status_outdated:** 0.55 (unchanged)
   - Explain: "Fast acknowledgment signals this alert was useful, so weights increased"

4. **Demonstrate Negative Feedback (Optional)**
   - Start another handoff on **Bed 13**
   - When Patient Panel opens, click "Not useful" button
   - Live Feed shows: "Feedback received: Not useful"
   - Weights Panel updates with decreased values (e.g., 0.93 → 0.92)

5. **Show Impact on Next Handoff**
   - Start handoff on **Bed 14**
   - Point out that critical items are now re-prioritized based on updated weights
   - Higher-weight features appear first in the list

### Key Talking Points

- "Guardian-Lite learns from every interaction - no manual tuning required"
- "Fast acknowledgment increases feature weights; slow or negative feedback decreases them"
- "Weights are clamped between 0.3 and 1.0 to prevent over-fitting"
- "This creates a personalized prioritization system that adapts to your unit's needs"

---

## Part 4: Policy Refresh (Flow C)

**Objective:** Demonstrate automated knowledge base updates via Apify

### Steps

1. **Trigger Apify Actor** (Manual for demo)
   - Open Apify console: https://console.apify.com
   - Navigate to your Guardian-Lite actor
   - Click "Start" to run the actor
   - Show configured URLs (e.g., hospital policy pages)

2. **Monitor Webhook**
   - Return to Guardian-Lite Web App
   - Live Feed shows (within 30-60 seconds):
     - "Policy crawl started"
     - "Policy updated: Preoperative Checklist (3m ago)"

3. **Verify Knowledge Base Update**
   - Open `data/kb/` directory in file explorer
   - Show new or updated JSON file with `last_crawled` timestamp
   - Point out extracted policy text

4. **Test New Citation**
   - Start handoff on **Bed 15**
   - When Patient Panel opens, point to citations
   - Show that new/updated policy text is now referenced
   - Explain: "The Safety agent is now using the latest policy version"

### Key Talking Points

- "Apify automatically crawls policy pages on a schedule - daily, weekly, or on-demand"
- "No manual copy-paste required - policies stay fresh automatically"
- "The next handoff immediately uses the updated policy text"
- "This ensures compliance with the latest clinical guidelines"

---

## Part 5: AI Governance with Airia

**Objective:** Demonstrate observability, cost control, and model routing

### Steps

1. **Switch to Airia Dashboard Tab**
   - Show main dashboard with today's metrics

2. **Point Out Key Metrics**
   - **Total Calls:** Show number of LLM calls made during demo (e.g., 12 calls)
   - **Cost:** Display total cost (e.g., $0.47)
   - **Latency:** Show average response time (e.g., 1.2s)
   - **Model Mix:** Pie chart showing distribution:
     - GPT-4: 40% (Safety node - high accuracy)
     - GPT-3.5-turbo: 60% (Analyst/Communicator - balanced)

3. **Show Call Details**
   - Click on recent call to expand details
   - Show:
     - Timestamp
     - Model used
     - Token count (input/output)
     - Latency
     - Cost
     - Request/response preview

4. **Demonstrate PII Redaction**
   - Find a call that processed patient data
   - Show that PII (names, dates, MRNs) are redacted in logs
   - Explain: "Airia automatically redacts sensitive data before logging"

5. **Show Routing Rules**
   - Navigate to Routing Rules section
   - Point out configured rules:
     - "If node_type = 'Safety' → route to GPT-4"
     - "If node_type = 'Analyst' → route to GPT-3.5-turbo"
   - Explain: "We use higher-accuracy models for safety-critical decisions"

### Key Talking Points

- "Every AI call goes through Airia - no direct model access"
- "This gives us complete visibility into costs, performance, and usage patterns"
- "PII redaction ensures compliance even if logs are compromised"
- "Model routing lets us balance accuracy and cost based on task criticality"

---

## Part 6: System Overview & Architecture

**Objective:** Tie everything together with architecture explanation

### Steps

1. **Show Architecture Diagram** (prepare slide or whiteboard)
   - Web App (React) → Controller API (Node.js) → StackAI Workflow
   - StackAI nodes: Reader → Analyst → Safety → Communicator
   - All LLM calls routed through Airia
   - Apify feeds Knowledge Store

2. **Explain Event-Driven Design**
   - "Controller is a thin orchestration layer - no AI logic"
   - "StackAI handles all clinical reasoning"
   - "SSE stream keeps UI updated in real-time"

3. **Highlight Key Differentiators**
   - **Multi-agent workflow:** Specialized agents for reading, analysis, safety, communication
   - **Policy-grounded:** Every recommendation backed by citations
   - **Adaptive learning:** System improves through nurse feedback
   - **Fresh knowledge:** Automated policy crawling
   - **Governed AI:** Complete observability and control via Airia

---

## Smoke Test Checklist

Use this checklist to verify system functionality before a demo:

### ✅ Handoff Flow
- [ ] Click "Start Handoff" on any bed
- [ ] Bed status changes to yellow (🟡)
- [ ] Live Feed shows "Handoff started" and "Agents running"
- [ ] Patient Panel opens within 10 seconds
- [ ] I-PASS summary is displayed
- [ ] Critical items list shows 1-3 gaps
- [ ] Each gap has policy citation with title and URL
- [ ] Countdown timer starts and counts down
- [ ] Bed status changes to red (🔴) if critical gaps exist

### ✅ Lab Result Flow
- [ ] Click "Simulate Lab Result" on active handoff bed
- [ ] Enter lab data: Troponin, 2.8, ng/mL, critical
- [ ] Live Feed shows "Lab result arrived"
- [ ] Workflow re-runs automatically
- [ ] Patient Panel updates with new critical item
- [ ] Bed status remains red (🔴)

### ✅ Feedback & Learning Flow
- [ ] Click "Acknowledge" in Patient Panel
- [ ] Panel closes
- [ ] Live Feed shows "Feedback received" with response time
- [ ] Live Feed shows "Weights updated"
- [ ] Weights Panel displays updated values (increased by 0.03)
- [ ] Start new handoff and verify priority ordering changed

### ✅ Policy Refresh Flow
- [ ] Trigger Apify actor run (manual or scheduled)
- [ ] Live Feed shows "Policy updated" within 60 seconds
- [ ] Check `data/kb/` directory for new/updated JSON file
- [ ] Start new handoff
- [ ] Verify new citation appears in Patient Panel

### ✅ Airia Governance
- [ ] Open Airia dashboard
- [ ] Verify calls appear in real-time during demo
- [ ] Check cost, latency, and model mix metrics
- [ ] Expand call details to see token counts
- [ ] Verify PII redaction in logs
- [ ] Show routing rules configuration

### ✅ UI/UX
- [ ] All 6 bed cards visible and responsive
- [ ] Live Feed auto-scrolls to latest event
- [ ] Patient Panel modal/slide-over opens smoothly
- [ ] Timer updates every second
- [ ] Weights Panel updates in real-time
- [ ] No console errors in browser dev tools

---

## Troubleshooting

### Issue: Workflow times out (> 30s)
**Solution:** Check StackAI workflow status in console. Verify Airia gateway is reachable. Restart Controller if needed.

### Issue: Patient Panel doesn't open
**Solution:** Check browser console for errors. Verify SSE connection in Network tab. Ensure Controller is running.

### Issue: Live Feed not updating
**Solution:** Check SSE connection status. Look for "Reconnecting..." banner. Refresh page to re-establish connection.

### Issue: Apify webhook not received
**Solution:** Verify webhook URL in Apify actor settings. Check Controller logs for POST /apify-hook requests. Ensure Controller is publicly accessible or use ngrok for local testing.

### Issue: Weights not updating
**Solution:** Check `data/weights.json` file permissions. Verify feedback payload in Controller logs. Ensure LearningLoop module is loaded.

---

## Screenshots Guide

### Screenshot 1: Bed Board - Initial State
**Capture:** Full bed board with all 6 beds showing green status  
**Highlight:** Clean interface, patient names, action buttons

### Screenshot 2: Handoff in Progress
**Capture:** Bed 12 yellow, Live Feed showing events  
**Highlight:** Real-time event stream, bed status change

### Screenshot 3: Patient Panel with I-PASS
**Capture:** Full Patient Panel with I-PASS summary and critical items  
**Highlight:** Structured I-PASS format, policy citations, countdown timer

### Screenshot 4: Critical Alert
**Capture:** Bed 12 red, Patient Panel with urgent critical item  
**Highlight:** Red status, urgent alert text, HOLD decision

### Screenshot 5: Live Feed Timeline
**Capture:** Live Feed with 10-15 events from complete demo flow  
**Highlight:** Event variety, timestamps, auto-scroll

### Screenshot 6: Weights Panel
**Capture:** Weights Panel showing updated values after feedback  
**Highlight:** Before/after values, learning in action

### Screenshot 7: Airia Dashboard - Overview
**Capture:** Airia main dashboard with today's metrics  
**Highlight:** Total calls, cost, latency, model mix pie chart

### Screenshot 8: Airia Dashboard - Call Details
**Capture:** Expanded call detail view  
**Highlight:** Token counts, model used, PII redaction, cost breakdown

### Screenshot 9: Airia Dashboard - Routing Rules
**Capture:** Routing rules configuration page  
**Highlight:** Safety → GPT-4 rule, Analyst → GPT-3.5 rule

### Screenshot 10: Policy Refresh
**Capture:** Live Feed showing "Policy updated" event  
**Highlight:** Timestamp, automatic update, no manual intervention

---

## Demo Script Summary

**Total Time:** 15-20 minutes

1. **Handoff Initiation** (5 min) - Show AI-generated I-PASS with policy citations
2. **Lab Result** (3 min) - Demonstrate reactive processing and urgent alerts
3. **Feedback & Learning** (4 min) - Show adaptive weight updates
4. **Policy Refresh** (3 min) - Demonstrate automated knowledge updates
5. **Airia Governance** (3 min) - Show observability and cost control
6. **Wrap-up** (2 min) - Architecture overview and Q&A

**Key Messages:**
- AI-powered clinical decision support with policy grounding
- Real-time monitoring and reactive alerts
- Adaptive learning from nurse feedback
- Automated policy freshness
- Complete AI governance and observability
