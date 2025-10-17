# Stack AI Workflow Setup - Complete Prompt

## Overview
This document provides the exact configuration needed to create the Guardian-Lite clinical handoff workflow in Stack AI. The workflow uses a **single linear pipeline** with one AI Assistant node that handles all reasoning tasks.

---

## Workflow Architecture

```
┌─────────────┐      ┌──────────────┐      ┌─────────────┐
│ User Message│ ───► │ AI Assistant │ ───► │   Output    │
│   (Input)   │      │  (OpenAI)    │      │  (Result)   │
└─────────────┘      └──────────────┘      └─────────────┘
```

**Node Flow:**
1. **User Message** - Receives input with patient data and weights
2. **AI Assistant** - Processes everything (I-PASS generation, gap analysis, safety verification, alert generation)
3. **Output** - Returns structured JSON decision package

---

## Node 1: Text Input (User Message)

### Configuration
- **Node Type:** Text Input
- **Node Name:** Text Input (or User Message)
- **Automatic Variable Name:** `Text Input` or `User Message`
- **Max Characters:** 5000

**Important:** Stack AI automatically assigns the variable name based on the node name. The default is `Text Input` or `User Message`.

### Input Format
The Controller will send a JSON string containing:

```json
{
  "patientId": "bed-12",
  "patient": {
    "demographics": {
      "name": "John Doe",
      "age": 67,
      "gender": "M"
    },
    "vitals": {
      "bp": "142/88",
      "hr": 92,
      "temp": 37.2,
      "spo2": 94
    },
    "meds": [
      {
        "name": "Metoprolol",
        "dose": "50mg",
        "route": "PO",
        "frequency": "BID"
      }
    ],
    "orders": [
      {
        "type": "surgery",
        "description": "Elective knee replacement",
        "scheduled": "2025-10-18T08:00:00Z"
      }
    ],
    "allergies": [],
    "history": "HTN, DM2, CAD s/p stent 2023",
    "labs": [
      {
        "name": "Troponin",
        "value": 2.8,
        "unit": "ng/mL",
        "flag": "critical",
        "timestamp": "2025-10-17T14:30:00Z"
      }
    ]
  },
  "weights": {
    "allergy_missing": 0.90,
    "pending_labs": 0.70,
    "code_status_outdated": 0.55
  },
  "policies": [
    {
      "title": "Preoperative Checklist",
      "source_url": "https://example-hospital.org/policies/pre-op",
      "text": "All patients scheduled for surgery must have documented allergies verified within 24 hours of procedure. Missing allergy documentation requires immediate verification with patient and family."
    },
    {
      "title": "Critical Lab Value Protocol",
      "source_url": "https://example-hospital.org/policies/critical-labs",
      "text": "Troponin values >0.5 ng/mL require immediate physician notification and ECG within 30 minutes. Surgery must be postponed pending cardiology clearance."
    }
  ]
}
```

---

## Node 2: AI Assistant (Core Reasoning)

### Configuration
- **Node Type:** AI Assistant (OpenAI)
- **Model:** GPT-4 or GPT-4-turbo
- **Temperature:** 0.1 (for consistency)
- **Max Tokens:** 2000
- **Input Variable:** `{{Text Input}}` or `{{User Message}}`

**Note:** Use the exact node name from your workflow. If your Text Input node is called "Text Input", use `{{Text Input}}`. If it's called "User Message", use `{{User Message}}`.

### System Instructions

```
You are a clinical decision support AI for the Guardian-Lite handoff system. Your role is to analyze patient data, generate I-PASS summaries, identify safety gaps, verify against hospital policies, and create actionable alerts.

You MUST follow these steps:

1. PARSE INPUT
   - Extract patient data, weights, and policies from the JSON input

2. GENERATE I-PASS SUMMARY
   - Illness Severity: Current acuity level and trajectory
   - Patient Summary: Key demographics, diagnosis, relevant history
   - Action List: Pending tasks, orders, medications to continue
   - Situation Awareness: Anticipated changes, watch-outs
   - Contingency Planning: If-then scenarios for deterioration

3. IDENTIFY GAPS
   - Check for these gap types:
     * allergy_missing: No allergies documented or empty allergy list
     * pending_labs: Critical lab results not acknowledged or labs ordered but not resulted
     * code_status_outdated: Code status not documented or >30 days old
   - Assign priority using weights:
     * If weight >= 0.80: CRITICAL
     * If weight >= 0.60: IMPORTANT
     * If weight < 0.60: ROUTINE

4. SAFETY VERIFICATION
   - Compare identified gaps against provided policies
   - Determine decision: PROCEED or HOLD
     * HOLD if any CRITICAL gap violates policy
     * PROCEED otherwise
   - Calculate confidence (0.0-1.0):
     * 0.90+ if clear policy match
     * 0.70-0.89 if partial match
     * <0.70 if ambiguous
   - Extract citations with exact policy title and source URL

5. GENERATE ACTION PACKAGE
   - Create alert text for each CRITICAL gap
   - Set severity: "critical", "warning", or "info"
   - Set timer_seconds:
     * 300 (5 min) for critical
     * 600 (10 min) for important
     * 1800 (30 min) for routine

OUTPUT FORMAT (JSON only, no markdown):
{
  "patientId": "bed-12",
  "ipass": {
    "illness_severity": "...",
    "patient_summary": "...",
    "action_list": "...",
    "situation_awareness": "...",
    "contingency_planning": "..."
  },
  "gaps": [
    {
      "type": "allergy_missing",
      "priority": "CRITICAL",
      "description": "No allergies documented in chart",
      "weight_used": 0.90
    }
  ],
  "decision": "HOLD",
  "confidence": 0.92,
  "citations": [
    {
      "title": "Preoperative Checklist",
      "source_url": "https://example-hospital.org/policies/pre-op",
      "excerpt": "All patients scheduled for surgery must have documented allergies..."
    }
  ],
  "action_package": {
    "severity": "critical",
    "alert_text": "CRITICAL: Missing allergy documentation for patient scheduled for surgery tomorrow. Verify allergies with patient and family immediately per pre-op protocol.",
    "timer_seconds": 300
  }
}
```

### Prompt (User Message Variable)

In the AI Assistant node, under "Prompt" or "User Message", enter:

```
{{Text Input}}
```

**Or if your input node is named "User Message":**

```
{{User Message}}
```

**To verify the correct variable name:**
1. Click on your Text Input node
2. Look at the node name at the top
3. Use that exact name in double curly braces: `{{Node Name}}`

---

## Node 3: Output

### Configuration
- **Node Type:** Output
- **Format:** Text (JSON)
- **Variable Name:** `{{AI_Assistant.output}}`

### Expected Output Schema

```typescript
interface WorkflowOutput {
  patientId: string
  ipass: {
    illness_severity: string
    patient_summary: string
    action_list: string
    situation_awareness: string
    contingency_planning: string
  }
  gaps: Array<{
    type: "allergy_missing" | "pending_labs" | "code_status_outdated"
    priority: "CRITICAL" | "IMPORTANT" | "ROUTINE"
    description: string
    weight_used: number
  }>
  decision: "PROCEED" | "HOLD"
  confidence: number
  citations: Array<{
    title: string
    source_url: string
    excerpt: string
  }>
  action_package: {
    severity: "critical" | "warning" | "info"
    alert_text: string
    timer_seconds: number
  }
}
```

---

## Knowledge Base Configuration (Optional)

If you want to use Stack AI's built-in Knowledge Base instead of passing policies in the input:

### Setup
1. Create a Knowledge Base in Stack AI
2. Upload policy documents (PDF, TXT, or MD)
3. Add "Knowledge Base" node between User Message and AI Assistant

### Modified Flow
```
User Message → Knowledge Base Search → AI Assistant → Output
```

### Knowledge Base Node Config
- **Query:** "preoperative checklist allergy verification critical lab protocols"
- **Top K Results:** 5
- **Variable Name:** `kb_results`

### Modified AI Assistant Input
```
Patient Data: {{user_input}}

Relevant Policies: {{kb_results}}
```

---

## Testing the Workflow

### Test Input 1: Critical Gap (Missing Allergies)

```json
{
  "patientId": "bed-12",
  "patient": {
    "demographics": {"name": "Jane Smith", "age": 45, "gender": "F"},
    "vitals": {"bp": "120/80", "hr": 72, "temp": 36.8, "spo2": 98},
    "meds": [{"name": "Lisinopril", "dose": "10mg", "route": "PO", "frequency": "daily"}],
    "orders": [{"type": "surgery", "description": "Appendectomy", "scheduled": "2025-10-18T10:00:00Z"}],
    "allergies": [],
    "history": "HTN",
    "labs": []
  },
  "weights": {"allergy_missing": 0.90, "pending_labs": 0.70, "code_status_outdated": 0.55},
  "policies": [
    {
      "title": "Preoperative Checklist",
      "source_url": "https://example.org/pre-op",
      "text": "All surgical patients must have documented allergies verified within 24 hours."
    }
  ]
}
```

**Expected Output:**
- Decision: HOLD
- Gaps: 1 CRITICAL (allergy_missing)
- Alert: "Missing allergy documentation..."
- Timer: 300 seconds

### Test Input 2: Critical Lab Result

```json
{
  "patientId": "bed-15",
  "patient": {
    "demographics": {"name": "Bob Johnson", "age": 72, "gender": "M"},
    "vitals": {"bp": "145/92", "hr": 88, "temp": 37.1, "spo2": 95},
    "meds": [],
    "orders": [],
    "allergies": [{"allergen": "Penicillin", "reaction": "Rash", "severity": "Moderate"}],
    "history": "CAD",
    "labs": [
      {"name": "Troponin", "value": 3.2, "unit": "ng/mL", "flag": "critical", "timestamp": "2025-10-17T15:00:00Z"}
    ]
  },
  "weights": {"allergy_missing": 0.90, "pending_labs": 0.70, "code_status_outdated": 0.55},
  "policies": [
    {
      "title": "Critical Lab Protocol",
      "source_url": "https://example.org/critical-labs",
      "text": "Troponin >0.5 requires immediate physician notification and ECG within 30 minutes."
    }
  ]
}
```

**Expected Output:**
- Decision: HOLD
- Gaps: 1 CRITICAL (pending_labs)
- Alert: "Critical troponin requires immediate action..."
- Timer: 300 seconds

### Test Input 3: No Critical Gaps

```json
{
  "patientId": "bed-10",
  "patient": {
    "demographics": {"name": "Alice Brown", "age": 55, "gender": "F"},
    "vitals": {"bp": "118/76", "hr": 68, "temp": 36.9, "spo2": 99},
    "meds": [{"name": "Metformin", "dose": "500mg", "route": "PO", "frequency": "BID"}],
    "orders": [],
    "allergies": [{"allergen": "Sulfa", "reaction": "Hives", "severity": "Mild"}],
    "history": "DM2",
    "labs": [{"name": "Glucose", "value": 142, "unit": "mg/dL", "flag": "normal", "timestamp": "2025-10-17T08:00:00Z"}]
  },
  "weights": {"allergy_missing": 0.90, "pending_labs": 0.70, "code_status_outdated": 0.55},
  "policies": []
}
```

**Expected Output:**
- Decision: PROCEED
- Gaps: 0 or ROUTINE only
- Alert: "Handoff ready to proceed"
- Timer: 1800 seconds

---

## Integration with Controller

### Controller Triggers Workflow

```typescript
// server/src/stackAIClient.ts

async function triggerWorkflow(patientId: string): Promise<DecisionPackage> {
  // 1. Fetch patient data
  const patient = patientStore.get(patientId)
  
  // 2. Fetch current weights
  const weights = learningLoop.getWeights()
  
  // 3. Fetch relevant policies
  const policies = knowledgeStore.search("preoperative allergy critical lab")
  
  // 4. Build input payload
  const input = {
    patientId,
    patient,
    weights,
    policies
  }
  
  // 5. Call Stack AI API
  const response = await fetch('https://www.stack-ai.com/api/v1/workflows/run', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.STACKAI_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      workflow_id: process.env.STACKAI_WORKFLOW_ID,
      input: JSON.stringify(input)
    })
  })
  
  const result = await response.json()
  
  // 6. Parse and return
  return JSON.parse(result.output)
}
```

---

## Variable Names Reference

| Component | Variable Name | Type | Description |
|-----------|--------------|------|-------------|
| Input Node | `{{Text Input}}` or `{{User Message}}` | string | JSON string with patient, weights, policies |
| AI Assistant | `{{OpenAI}}` or `{{AI Assistant}}` | string | JSON string with decision package |
| Output Node | `{{OpenAI}}` or `{{AI Assistant}}` | string | Final workflow result (references AI node) |

**Important:** Stack AI uses the node name as the variable name. Check your actual node names and use them exactly (case-sensitive, including spaces).

---

## Troubleshooting

### Issue: Output is not valid JSON
**Solution:** Add to system instructions: "Return ONLY valid JSON. Do not include markdown code blocks or explanations."

### Issue: Missing citations
**Solution:** Ensure policies array is populated in input. Add instruction: "You MUST extract citations from the provided policies array."

### Issue: Incorrect priority assignment
**Solution:** Verify weights are passed correctly. Add instruction: "Use the exact weight values provided in the input to determine priority."

### Issue: Timeout (>30 seconds)
**Solution:** Reduce max_tokens to 1500 or use GPT-4-turbo instead of GPT-4.

---

## Performance Optimization

1. **Use GPT-4-turbo** for faster response (4-6 seconds vs 8-10 seconds)
2. **Set max_tokens to 1500** to reduce generation time
3. **Cache policies** in Controller instead of passing full text every time
4. **Use streaming** if Stack AI supports it for real-time updates

---

## Next Steps

1. Create workflow in Stack AI dashboard
2. Copy system instructions exactly as written above
3. Test with all 3 test inputs
4. Copy Workflow ID to `.env` file: `STACKAI_WORKFLOW_ID=your_workflow_id`
5. Update Controller to call workflow with correct input format
6. Verify output matches expected schema

---

## Support

If you encounter issues:
- Check Stack AI logs for error messages
- Verify input JSON is valid (use JSONLint)
- Test AI Assistant node independently with sample input
- Ensure API key has correct permissions
