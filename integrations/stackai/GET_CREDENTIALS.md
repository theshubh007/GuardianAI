# How to Get Stack AI Credentials

## You Already Have:
✅ `STACKAI_API_KEY=sk_vD-4eYhWOMsj_VWJ3nb3MkJwZe9sxevibnpQhCk1X5gt`

## What You Need:
❌ `STACKAI_WORKFLOW_ID` - Your workflow's unique identifier

---

## Step 1: Get Your Workflow ID

### Method A: From Workflow URL (Easiest)

1. Open your Stack AI workflow in the browser
2. Look at the URL in your address bar:
   ```
   https://www.stack-ai.com/dashboard/workflows/[WORKFLOW_ID]/edit
   ```
3. Copy the `WORKFLOW_ID` part (it's between `/workflows/` and `/edit`)

**Example:**
- URL: `https://www.stack-ai.com/dashboard/workflows/abc123def456/edit`
- Workflow ID: `abc123def456`

### Method B: From Workflow Settings

1. Open your workflow in Stack AI
2. Click the **Settings** icon (gear icon) in the top right
3. Look for "Workflow ID" or "API Configuration"
4. Copy the ID shown

### Method C: From API Tab

1. Open your workflow in Stack AI
2. Click the **"API"** tab at the top
3. You'll see example code like:
   ```javascript
   fetch('https://www.stack-ai.com/api/v1/workflows/run', {
     body: JSON.stringify({
       workflow_id: "abc123def456",  // <-- This is your Workflow ID
       ...
     })
   })
   ```
4. Copy the `workflow_id` value

---

## Step 2: Update Your .env File

Once you have the Workflow ID, update `server/.env`:

```bash
# Replace this line:
STACKAI_WORKFLOW_ID=your_workflow_id_here

# With your actual ID:
STACKAI_WORKFLOW_ID=abc123def456
```

**Since you're using ONE workflow (not multiple), you only need to set:**
- `STACKAI_WORKFLOW_ID` (the main one)

You can ignore these for now:
- `STACKAI_WORKFLOW_STANDARD` (optional - for multi-workflow setup)
- `STACKAI_WORKFLOW_URGENT` (optional - for multi-workflow setup)
- `STACKAI_WORKFLOW_SAFETY` (optional - for multi-workflow setup)

---

## Step 3: Verify Your Credentials

### Test with cURL:

```bash
curl -X POST https://www.stack-ai.com/api/v1/workflows/run \
  -H "Authorization: Bearer sk_vD-4eYhWOMsj_VWJ3nb3MkJwZe9sxevibnpQhCk1X5gt" \
  -H "Content-Type: application/json" \
  -d '{
    "workflow_id": "YOUR_WORKFLOW_ID_HERE",
    "input": "test"
  }'
```

**Expected Response:**
```json
{
  "run_id": "run_xyz123",
  "status": "running"
}
```

### Test from Node.js:

Create a test file `server/test-stackai.js`:

```javascript
require('dotenv').config()

async function testStackAI() {
  const response = await fetch('https://www.stack-ai.com/api/v1/workflows/run', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.STACKAI_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      workflow_id: process.env.STACKAI_WORKFLOW_ID,
      input: JSON.stringify({
        patientId: "test-bed",
        patient: { demographics: { name: "Test Patient" } },
        weights: { allergy_missing: 0.9 },
        policies: []
      })
    })
  })

  const result = await response.json()
  console.log('Stack AI Response:', result)
}

testStackAI()
```

Run it:
```bash
node server/test-stackai.js
```

---

## Common Issues

### Issue 1: "Invalid API Key"
**Solution:** Double-check your `STACKAI_API_KEY` in `.env` - make sure there are no extra spaces

### Issue 2: "Workflow not found"
**Solution:** Verify the Workflow ID is correct. Make sure the workflow is published (not in draft mode)

### Issue 3: "Unauthorized"
**Solution:** Check that your API key has permission to run workflows. Go to Stack AI Settings → API Keys → verify permissions

### Issue 4: Workflow runs but returns error
**Solution:** Check that:
- The Text Input node is properly connected to AI Assistant
- The AI Assistant has the system instructions from the prompt document
- The Output node is connected to the AI Assistant

---

## Your Current Setup

Based on your `.env` file:

```bash
✅ STACKAI_API_KEY = sk_vD-4eYhWOMsj_VWJ3nb3MkJwZe9sxevibnpQhCk1X5gt
❌ STACKAI_WORKFLOW_ID = your_workflow_id_here  # <-- UPDATE THIS
✅ AIRIA_GATEWAY_URL = https://gateway.airia.ai
✅ AIRIA_API_KEY = agk-NjUxMjc5MTh8MTc2MDczNTA0MDk5OHx0aS1NREU1T1dZek1XTXRPVGczTWkwM01XSTNMVGt4TnpBdE5USTROalUxTkdWbU4yTXp8MXwzMzEwMjAyMSAg
✅ WEB_APP_URL = http://localhost:5173
```

**Next Step:** Just get your Workflow ID and replace `your_workflow_id_here`!

---

## Quick Reference

| Credential | Where to Find | Status |
|------------|---------------|--------|
| STACKAI_API_KEY | Stack AI Dashboard → Settings → API Keys | ✅ You have it |
| STACKAI_WORKFLOW_ID | Workflow URL or API tab | ❌ Need to get |
| AIRIA_GATEWAY_URL | Airia Dashboard | ✅ You have it |
| AIRIA_API_KEY | Airia Dashboard → API Keys | ✅ You have it |

---

## After Getting Workflow ID

1. Update `server/.env` with your Workflow ID
2. Restart your server: `npm run dev` or `node server/index.js`
3. Test the workflow by starting a handoff in the UI
4. Check the console logs for Stack AI API calls

Done! 🎉
