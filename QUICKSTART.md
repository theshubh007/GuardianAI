# Guardian-Lite Quick Start Guide

## ✅ Current Status

**Backend (Server):**
- ✅ Running on port 3000
- ✅ 6 patients loaded
- ✅ 2 policy documents loaded
- ✅ Learning weights initialized
- ✅ Stack AI configured

**Frontend (Web App):**
- ⏳ Ready to start

---

## Step 1: Start the Frontend

Open a **NEW terminal** (keep the server running) and run:

```bash
cd web
npm install
npm run dev
```

**Expected Output:**
```
VITE v5.0.8  ready in 500 ms

➜  Local:   http://localhost:5173/
➜  Network: use --host to expose
```

---

## Step 2: Open the Application

1. Open your browser
2. Go to: **http://localhost:5173**
3. You should see the Guardian-Lite Bed Board with 6 beds

---

## Step 3: Test the Workflow

### Test 1: Start a Handoff

1. Click **"Start Handoff"** on any bed (e.g., Bed 10)
2. Watch the Live Feed (right side) for events
3. Wait 5-10 seconds for Stack AI to process
4. The Patient Panel should open with:
   - I-PASS Summary
   - Critical Items (if any gaps found)
   - Citations from policies
   - Acknowledge buttons

### Test 2: Simulate a Lab Result

1. Click **"Simulate Lab Result"** on a bed
2. Enter lab data (e.g., Troponin: 2.8, flag: critical)
3. Watch the workflow re-trigger automatically
4. New alerts should appear in the Patient Panel

### Test 3: Provide Feedback

1. When an alert appears, click **"Acknowledge"**
2. Watch the Live Feed show "Feedback received"
3. Check the Weights Panel - weights should update
4. Start another handoff to see updated prioritization

---

## What You Should See

### Bed Board
```
┌─────────────┐  ┌─────────────┐  ┌─────────────┐
│   Bed 10    │  │   Bed 11    │  │   Bed 12    │
│  🟢 Ready   │  │  🟢 Ready   │  │  🟢 Ready   │
│ Start       │  │ Start       │  │ Start       │
│ Simulate    │  │ Simulate    │  │ Simulate    │
└─────────────┘  └─────────────┘  └─────────────┘
```

### Live Feed (Right Sidebar)
```
📋 Handoff started for bed-10
🤖 Agents running...
✅ Decision: PROCEED (confidence: 0.92)
🔔 Alert sent: Missing allergy documentation
👍 Feedback received: Acknowledged in 42s
📊 Weights updated: allergy_missing 0.90 → 0.93
```

### Patient Panel (Modal)
```
I-PASS SUMMARY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Illness Severity: Moderate, stable
Patient Summary: 67M with HTN, DM2, scheduled for...
Action List: Continue metoprolol, monitor vitals...

CRITICAL ITEMS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔴 Missing allergy documentation
   Citation: Preoperative Checklist
   Source: https://example.org/pre-op

[Acknowledge] [Not useful]  ⏱️ 04:58
```

---

## Troubleshooting

### Issue: Frontend won't start
```bash
cd web
rm -rf node_modules package-lock.json
npm install
npm run dev
```

### Issue: "Cannot connect to server"
- Check server is running on port 3000
- Check `web/.env` or `web/vite.config.ts` has correct API URL
- Try: `curl http://localhost:3000/health`

### Issue: Stack AI workflow not triggering
1. Check server logs for errors
2. Verify `.env` has correct `STACKAI_WORKFLOW_ID`
3. Test Stack AI directly:
   ```bash
   curl -X POST https://www.stack-ai.com/api/v1/workflows/run \
     -H "Authorization: Bearer sk_vD-4eYhWOMsj_VWJ3nb3MkJwZe9sxevibnpQhCk1X5gt" \
     -H "Content-Type: application/json" \
     -d '{"workflow_id":"68f2bcd067422ebfcd4dc677","input":"test"}'
   ```

### Issue: Workflow returns error
- Check Stack AI workflow has all nodes connected
- Verify AI Assistant node has system instructions
- Check AI Assistant prompt uses `{{Text Input}}` or `{{User Message}}`

---

## Architecture Overview

```
┌─────────────────┐
│   Browser       │  http://localhost:5173
│  (React App)    │
└────────┬────────┘
         │ REST + SSE
         ▼
┌─────────────────┐
│   Server        │  http://localhost:3000
│  (Node.js API)  │
└────────┬────────┘
         │ HTTP POST
         ▼
┌─────────────────┐
│   Stack AI      │  Workflow ID: 68f2bcd067422ebfcd4dc677
│  (Multi-Agent)  │
└─────────────────┘
```

---

## Available Endpoints

### Server API (http://localhost:3000)

**Events:**
- `POST /events/handoff.start` - Start a handoff
- `POST /events/lab.result` - Simulate lab result

**Data:**
- `GET /patient/:id` - Get patient data
- `POST /kb/search` - Search knowledge base

**Feedback:**
- `POST /feedback` - Submit nurse feedback

**Real-time:**
- `GET /stream` - SSE stream for live updates

**Health:**
- `GET /health` - Check server status

---

## Next Steps

1. ✅ Start frontend: `cd web && npm run dev`
2. ✅ Open browser: http://localhost:5173
3. ✅ Test handoff workflow
4. ✅ Test lab result simulation
5. ✅ Test feedback loop
6. 📊 Check Stack AI logs for workflow runs
7. 📊 Check Airia dashboard for LLM telemetry

---

## Development Tips

### Watch Server Logs
The server logs show all events:
```
[Server] Loading data stores...
[PatientStore] Loaded 6 patients
[KnowledgeStore] Loaded 2 policy documents
[LearningLoop] Loaded weights
[EventBus] Event: handoff_started
[StackAI] Triggering workflow: 68f2bcd067422ebfcd4dc677
[StackAI] Workflow completed in 8.2s
[EventBus] Event: decision_made
```

### Hot Reload
- Server: Auto-reloads on file changes (tsx watch)
- Frontend: Auto-reloads on file changes (Vite HMR)

### Data Files
All data is stored in `server/data/`:
- `patients.json` - Patient records
- `kb/*.json` - Policy documents
- `weights.json` - Learning weights
- `logs/alerts_log.json` - Feedback history

---

## Demo Scenario

**Scenario: Pre-op Patient with Missing Allergies**

1. Start handoff for Bed 12 (patient scheduled for surgery)
2. Stack AI detects missing allergy documentation
3. Safety agent checks pre-op policy
4. Decision: HOLD (critical gap)
5. Alert: "Verify allergies before surgery"
6. Nurse acknowledges within 60 seconds
7. Weight for `allergy_missing` increases
8. Next handoff prioritizes allergy checks higher

**Result:** System learns that allergy verification is critical for pre-op patients

---

## Success Criteria

✅ Bed board displays 6 beds
✅ Start handoff triggers Stack AI workflow
✅ I-PASS summary appears in Patient Panel
✅ Critical items show policy citations
✅ Live Feed shows real-time events
✅ Acknowledge updates learning weights
✅ Lab simulation re-triggers workflow
✅ Bed status changes color based on gaps

---

## Support

If you encounter issues:
1. Check both terminal windows for errors
2. Check browser console (F12) for frontend errors
3. Verify Stack AI workflow is published (not draft)
4. Test Stack AI API directly with cURL
5. Check `.env` file has all required credentials

Happy testing! 🚀
