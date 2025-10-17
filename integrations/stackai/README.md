# StackAI Multi-Agent Workflow Documentation

## Overview

The Guardian-Lite StackAI workflow implements a multi-agent clinical reasoning pipeline that processes patient handoffs and generates safety-verified I-PASS summaries with policy-grounded critical gap identification. The workflow consists of five sequential nodes that collaborate to analyze patient data, verify against hospital policies, and produce actionable alerts.

## Workflow Architecture

```
┌─────────┐    ┌──────────┐    ┌──────────┐    ┌────────┐    ┌──────────────┐
│ Reader  │───▶│ KB Search│───▶│ Analyst  │───▶│ Safety │───▶│ Communicator │
└─────────┘    └──────────┘    └──────────┘    └────────┘    └──────────────┘
     │              │                │              │                │
     ▼              ▼                ▼              ▼                ▼
patient_json   policy_snippets   ipass + gaps   decision +      action_package
                                                 citations
```

## Workflow Input Variables

The workflow accepts the following input variables when triggered:

```json
{
  "patientId": "bed-12",
  "weights": {
    "allergy_missing": 0.90,
    "pending_labs": 0.70,
    "code_status_outdated": 0.55
  }
}
```

**Input Contract:**
- `patientId` (string, required): Patient identifier in format "bed-XX"
- `weights` (object, required): Current learning weights for gap prioritization
  - `allergy_missing` (number, 0.3-1.0): Weight for allergy documentation gaps
  - `pending_labs` (number, 0.3-1.0): Weight for pending laboratory results
  - `code_status_outdated` (number, 0.3-1.0): Weight for code status documentation

## Node Descriptions

### Node 1: Reader (HTTP Tool)

**Purpose:** Fetches the current patient snapshot from the Controller API.

**Configuration:**
- **Node Type:** HTTP Tool
- **Method:** GET
- **URL:** `{{CONTROLLER_URL}}/patient/{{patientId}}`
- **Headers:** 
  ```json
  {
    "Content-Type": "application/json"
  }
  ```

**Input Variables:**
- `patientId`: From workflow input

**Output Variable:** `patient_json`

**Output Schema:**
```json
{
  "patientId": "bed-12",
  "demographics": {
    "name": "John Doe",
    "age": 67,
    "gender": "M"
  },
  "vitals": {
    "bp": "142/88",
    "hr": 78,
    "temp": 37.2,
    "spo2": 96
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
  "allergies": [
    {
      "allergen": "Penicillin",
      "reaction": "Rash",
      "severity": "Moderate"
    }
  ],
  "history": "HTN, DM2, CAD s/p stent 2023",
  "labs": [
    {
      "name": "Hemoglobin",
      "value": 11.2,
      "unit": "g/dL",
      "flag": "low",
      "timestamp": "2025-10-17T06:30:00Z"
    }
  ]
}
```

**Error Handling:**
- Returns 404 if patient not found
- Workflow should abort gracefully and emit error event

---

### Node 2: KB Search (HTTP Tool)

**Purpose:** Retrieves relevant hospital policy documents from the Knowledge Store.

**Configuration:**
- **Node Type:** HTTP Tool
- **Method:** POST
- **URL:** `{{CONTROLLER_URL}}/kb/search`
- **Headers:**
  ```json
  {
    "Content-Type": "application/json"
  }
  ```
- **Body:**
  ```json
  {
    "query": "pre-op checklist allergy verification code status"
  }
  ```

**Input Variables:**
- None (uses static query)

**Output Variable:** `policy_snippets`

**Output Schema:**
```json
{
  "snippets": [
    {
      "source_url": "https://example-hospital.org/policies/pre-op-checklist",
      "title": "Preoperative Checklist Policy",
      "text": "All allergies must be verified and documented in the patient chart at least 24 hours before surgery. The attending physician must review and sign off on the allergy list..."
    },
    {
      "source_url": "https://example-hospital.org/policies/code-status",
      "title": "Code Status Documentation Requirements",
      "text": "Code status must be confirmed within 48 hours of any surgical procedure. Documentation must include patient or proxy signature..."
    }
  ]
}
```

**Alternative Configuration:**
- Can use StackAI's built-in RAG node instead of HTTP tool
- If using RAG, configure with Knowledge Base containing policy documents

---

### Node 3: Analyst (LLM via Airia)

**Purpose:** Generates I-PASS handoff summary and identifies clinical gaps with priority weighting.

**Configuration:**
- **Node Type:** LLM Node
- **Model Endpoint:** `{{AIRIA_GATEWAY_URL}}`
- **Model Selection:** Routed by Airia (typically GPT-4 or Claude)
- **Temperature:** 0.3 (for consistency)
- **Max Tokens:** 2000

**Input Variables:**
- `patient_json`: From Reader node
- `weights`: From workflow input

**Prompt Template:**
```
You are a clinical AI assistant helping with patient handoffs. Generate a comprehensive I-PASS summary and identify any critical gaps in the patient record.

PATIENT DATA:
{{patient_json}}

CURRENT LEARNING WEIGHTS:
{{weights}}

INSTRUCTIONS:
1. Generate an I-PASS summary with the following sections:
   - Illness Severity: Current clinical status and acuity
   - Patient Summary: Key demographics, diagnosis, and relevant history
   - Action List: Pending tasks, orders, and interventions
   - Situation Awareness: Anticipated issues and contingencies
   - Contingency Planning: What to do if patient deteriorates

2. Identify gaps in the patient record. Check for:
   - allergy_missing: Incomplete or missing allergy documentation
   - pending_labs: Critical lab results pending or abnormal values requiring action
   - code_status_outdated: Missing or outdated code status documentation

3. For each identified gap, assign a priority level (CRITICAL, IMPORTANT, or ROUTINE) based on:
   - Clinical urgency
   - Policy requirements
   - The learning weights provided (higher weight = higher priority)

4. Return your response as valid JSON in this exact format:
{
  "ipass": "Illness severity: [text]\n\nPatient summary: [text]\n\nAction list: [text]\n\nSituation awareness: [text]\n\nContingency planning: [text]",
  "gaps": [
    {
      "type": "allergy_missing",
      "priority": "CRITICAL",
      "description": "Peanut allergy mentioned in history but not documented in current allergy list"
    },
    {
      "type": "pending_labs",
      "priority": "CRITICAL",
      "description": "Troponin elevated at 2.8, cardiology consult pending"
    }
  ]
}

IMPORTANT: Return ONLY the JSON object, no additional text.
```

**Output Variable:** `analyst_result`

**Output Schema:**
```json
{
  "ipass": "Illness severity: Moderate. Patient stable but requires close monitoring.\n\nPatient summary: 67M with HTN, DM2, CAD s/p stent scheduled for elective knee replacement tomorrow 08:00. Currently on Metoprolol 50mg BID. Known penicillin allergy.\n\nAction list: 1) Verify all allergies documented 2) Review pending troponin result 3) Confirm code status 4) NPO after midnight\n\nSituation awareness: Patient at moderate cardiac risk given history. Recent hemoglobin 11.2 may require transfusion consideration.\n\nContingency planning: If chest pain develops, obtain EKG and notify cardiology. If hemoglobin drops further, type and cross 2 units.",
  "gaps": [
    {
      "type": "allergy_missing",
      "priority": "CRITICAL",
      "description": "Patient history mentions peanut allergy but not in current allergy list"
    },
    {
      "type": "pending_labs",
      "priority": "IMPORTANT",
      "description": "Hemoglobin 11.2 (low) - may need pre-op optimization"
    },
    {
      "type": "code_status_outdated",
      "priority": "ROUTINE",
      "description": "Code status last documented 6 months ago, requires reconfirmation"
    }
  ]
}
```

---

### Node 4: Safety (LLM via Airia)

**Purpose:** Verifies identified gaps against hospital policies and provides safety decision with citations.

**Configuration:**
- **Node Type:** LLM Node
- **Model Endpoint:** `{{AIRIA_GATEWAY_URL}}`
- **Model Selection:** Routed by Airia to high-accuracy model (GPT-4)
- **Temperature:** 0.1 (for maximum consistency and safety)
- **Max Tokens:** 1500

**Input Variables:**
- `analyst_result.ipass`: I-PASS summary from Analyst
- `analyst_result.gaps`: Identified gaps from Analyst
- `policy_snippets`: Policy documents from KB Search

**Prompt Template:**
```
You are a clinical safety verification AI. Your role is to verify identified gaps against hospital policies and make a safety decision.

I-PASS SUMMARY:
{{analyst_result.ipass}}

IDENTIFIED GAPS:
{{analyst_result.gaps}}

RELEVANT HOSPITAL POLICIES:
{{policy_snippets}}

INSTRUCTIONS:
1. Review each identified gap against the provided hospital policies
2. Determine if any gap represents a policy violation or safety concern
3. Make a decision:
   - PROCEED: Safe to continue with handoff, gaps are acceptable or can be addressed during care
   - HOLD: Critical policy violation or safety concern requires immediate resolution

4. Assign a confidence score (0.0 to 1.0) based on:
   - Clarity of policy guidance
   - Severity of gaps
   - Completeness of patient data

5. For each gap that relates to a policy, provide a citation with:
   - Policy title
   - Source URL
   - Brief excerpt explaining the requirement

6. Return your response as valid JSON in this exact format:
{
  "decision": "PROCEED",
  "confidence": 0.92,
  "citations": [
    {
      "title": "Preoperative Checklist Policy",
      "source_url": "https://example-hospital.org/policies/pre-op-checklist",
      "excerpt": "All allergies must be verified and documented in the patient chart at least 24 hours before surgery"
    }
  ]
}

IMPORTANT: 
- Be conservative with safety decisions
- If in doubt, recommend HOLD
- Return ONLY the JSON object, no additional text
```

**Output Variable:** `safety_result`

**Output Schema:**
```json
{
  "decision": "PROCEED",
  "confidence": 0.92,
  "citations": [
    {
      "title": "Preoperative Checklist Policy",
      "source_url": "https://example-hospital.org/policies/pre-op-checklist",
      "excerpt": "All allergies must be verified and documented in the patient chart at least 24 hours before surgery. The attending physician must review and sign off on the allergy list."
    },
    {
      "title": "Code Status Documentation Requirements",
      "source_url": "https://example-hospital.org/policies/code-status",
      "excerpt": "Code status must be confirmed within 48 hours of any surgical procedure."
    }
  ]
}
```

**Decision Logic:**
- `PROCEED`: Gaps identified but not critical policy violations, can be addressed during care
- `HOLD`: Critical policy violation requiring immediate resolution before proceeding
- Confidence > 0.85: High confidence in decision
- Confidence 0.70-0.85: Moderate confidence, may need human review
- Confidence < 0.70: Low confidence, recommend human review

---

### Node 5: Communicator (LLM or Function Node)

**Purpose:** Generates user-facing alert text with appropriate severity and timing.

**Configuration:**
- **Node Type:** LLM Node or Function Node
- **Model Endpoint:** `{{AIRIA_GATEWAY_URL}}` (if LLM)
- **Model Selection:** Routed by Airia to balanced model
- **Temperature:** 0.5 (for natural language generation)
- **Max Tokens:** 500

**Input Variables:**
- `analyst_result.gaps`: Identified gaps
- `safety_result.decision`: Safety decision
- `safety_result.citations`: Policy citations

**Prompt Template:**
```
You are generating a clinical alert for nursing staff. Create clear, actionable alert text.

IDENTIFIED GAPS:
{{analyst_result.gaps}}

SAFETY DECISION:
{{safety_result.decision}}

POLICY CITATIONS:
{{safety_result.citations}}

INSTRUCTIONS:
1. Generate concise alert text that:
   - Clearly states the issue
   - Provides specific action needed
   - References relevant policy if applicable
   - Uses professional but accessible language

2. Assign severity level:
   - critical: Immediate action required, potential patient safety issue
   - warning: Important but not immediately life-threatening
   - info: Routine documentation or process reminder

3. Set timer duration (in seconds):
   - critical: 300 seconds (5 minutes)
   - warning: 600 seconds (10 minutes)
   - info: 900 seconds (15 minutes)

4. Return your response as valid JSON in this exact format:
{
  "severity": "critical",
  "alert_text": "⚠️ ALLERGY VERIFICATION REQUIRED: Patient history mentions peanut allergy but not documented in current allergy list. Verify and update allergy documentation before proceeding with surgery per Pre-op Checklist Policy.",
  "timer_seconds": 300
}

IMPORTANT: Return ONLY the JSON object, no additional text.
```

**Output Variable:** `action_package`

**Output Schema:**
```json
{
  "severity": "critical",
  "alert_text": "⚠️ ALLERGY VERIFICATION REQUIRED: Patient history mentions peanut allergy but not documented in current allergy list. Verify and update allergy documentation before proceeding with surgery per Pre-op Checklist Policy.",
  "timer_seconds": 300
}
```

**Severity Guidelines:**
- `critical`: Policy violation, patient safety risk, immediate action required
- `warning`: Important gap, should be addressed soon, not immediately critical
- `info`: Routine documentation, process reminder, no immediate risk

---

## Final Workflow Output

The workflow combines all node outputs into a single decision package:

```json
{
  "patientId": "bed-12",
  "ipass": "Illness severity: Moderate. Patient stable but requires close monitoring.\n\nPatient summary: 67M with HTN, DM2, CAD s/p stent scheduled for elective knee replacement tomorrow 08:00...",
  "gaps": [
    {
      "type": "allergy_missing",
      "priority": "CRITICAL",
      "description": "Patient history mentions peanut allergy but not in current allergy list"
    },
    {
      "type": "pending_labs",
      "priority": "IMPORTANT",
      "description": "Hemoglobin 11.2 (low) - may need pre-op optimization"
    }
  ],
  "decision": "PROCEED",
  "confidence": 0.92,
  "citations": [
    {
      "title": "Preoperative Checklist Policy",
      "source_url": "https://example-hospital.org/policies/pre-op-checklist",
      "excerpt": "All allergies must be verified and documented in the patient chart at least 24 hours before surgery"
    }
  ],
  "action_package": {
    "severity": "critical",
    "alert_text": "⚠️ ALLERGY VERIFICATION REQUIRED: Patient history mentions peanut allergy but not documented in current allergy list. Verify and update allergy documentation before proceeding with surgery per Pre-op Checklist Policy.",
    "timer_seconds": 300
  }
}
```

## Airia Integration

All LLM nodes (Analyst, Safety, Communicator) route through the Airia AI Gateway for governance and observability.

**Configuration:**
1. Set LLM node endpoint to: `{{AIRIA_GATEWAY_URL}}`
2. Add Airia API key to StackAI environment variables: `AIRIA_API_KEY`
3. Configure Airia routing rules in Airia console:
   - Safety node → High-accuracy model (GPT-4)
   - Analyst node → Balanced model (GPT-4 or Claude)
   - Communicator node → Balanced or cost-optimized model

**Airia Features Applied:**
- **PII Redaction:** Automatically redacts patient names, MRNs, and other PHI
- **Model Routing:** Intelligent routing based on node requirements
- **Cost Control:** Tracks token usage and applies budget limits
- **Latency Monitoring:** Tracks response times for each node
- **Audit Logging:** Complete audit trail of all LLM calls

## Environment Variables

Configure these variables in StackAI workflow settings:

```bash
CONTROLLER_URL=https://your-controller-api.com
AIRIA_GATEWAY_URL=https://gateway.airia.com/v1/chat/completions
AIRIA_API_KEY=your-airia-api-key
```

## Triggering the Workflow

The workflow is triggered by the Controller API via StackAI REST API:

```bash
POST https://api.stack-ai.com/v1/workflows/{workflow_id}/run
Authorization: Bearer {STACKAI_API_KEY}
Content-Type: application/json

{
  "input": {
    "patientId": "bed-12",
    "weights": {
      "allergy_missing": 0.90,
      "pending_labs": 0.70,
      "code_status_outdated": 0.55
    }
  }
}
```

**Response:**
```json
{
  "run_id": "run_abc123",
  "status": "running"
}
```

**Polling for Results:**
```bash
GET https://api.stack-ai.com/v1/workflows/{workflow_id}/runs/{run_id}
Authorization: Bearer {STACKAI_API_KEY}
```

**Completed Response:**
```json
{
  "run_id": "run_abc123",
  "status": "completed",
  "output": {
    "patientId": "bed-12",
    "ipass": "...",
    "gaps": [...],
    "decision": "PROCEED",
    "confidence": 0.92,
    "citations": [...],
    "action_package": {...}
  }
}
```

## Error Handling

**Node Failures:**
- If Reader fails (404): Workflow aborts, Controller emits error event
- If KB Search returns empty: Safety proceeds with "No policy found" citation
- If Analyst fails: Retry once, then abort with error
- If Safety fails: Critical error, abort workflow
- If Communicator fails: Use default alert text

**Timeout Handling:**
- Controller sets 30-second timeout for workflow completion
- If timeout exceeded: Controller emits `agent_timeout` event
- UI displays "System unavailable" message

**Retry Logic:**
- LLM nodes: 2 retries with exponential backoff
- HTTP nodes: 3 retries with 1-second delay

## Testing the Workflow

### Manual Testing in StackAI

1. Open workflow in StackAI canvas
2. Click "Test Run" button
3. Provide test input:
```json
{
  "patientId": "bed-12",
  "weights": {
    "allergy_missing": 0.90,
    "pending_labs": 0.70,
    "code_status_outdated": 0.55
  }
}
```
4. Verify each node executes successfully
5. Check final output matches expected schema

### Integration Testing

1. Start Controller API locally
2. Trigger workflow via Controller endpoint:
```bash
curl -X POST http://localhost:3000/events/handoff.start \
  -H "Content-Type: application/json" \
  -d '{"patientId": "bed-12", "by": "Nurse Smith", "ts": "2025-10-17T10:00:00Z"}'
```
3. Monitor Controller logs for workflow trigger
4. Verify decision package received and broadcast via SSE
5. Check Web App displays I-PASS and critical items

### Airia Dashboard Verification

1. Log into Airia console
2. Navigate to "API Calls" dashboard
3. Verify all LLM calls appear with:
   - Correct model routing (Safety → GPT-4)
   - PII redaction applied
   - Latency < 5 seconds per call
   - Token counts within expected ranges

## Performance Optimization

**Caching:**
- Enable StackAI response caching for identical patient snapshots
- Cache KB search results for 5 minutes

**Parallel Execution:**
- Reader and KB Search can run in parallel (configure in StackAI)
- Reduces total workflow time by ~2 seconds

**Model Selection:**
- Use faster models for Communicator (GPT-3.5 or Claude Instant)
- Reserve GPT-4 for Safety node only

**Expected Performance:**
- Total workflow execution: 6-10 seconds
- Reader: 0.5-1 second
- KB Search: 0.5-1 second
- Analyst: 2-4 seconds
- Safety: 2-4 seconds
- Communicator: 1-2 seconds

## Troubleshooting

**Issue: Workflow times out**
- Check Controller API is reachable from StackAI
- Verify Airia gateway is responding
- Check StackAI logs for node failures

**Issue: Invalid JSON output from LLM nodes**
- Review prompt templates for clarity
- Increase temperature slightly (0.1-0.2)
- Add JSON schema validation in StackAI

**Issue: Citations not appearing**
- Verify KB Search returns results
- Check policy documents have required fields (title, source_url)
- Review Safety node prompt for citation formatting

**Issue: Incorrect gap prioritization**
- Verify weights are passed correctly to Analyst
- Check Analyst prompt includes weight consideration
- Review learning loop weight updates

## Requirements Coverage

This workflow implementation satisfies the following requirements:

- **12.1**: Reader node fetches patient data via HTTP GET
- **12.2**: KB Search node retrieves policy documents via HTTP POST
- **12.3**: Analyst node generates I-PASS and identifies gaps with priority weighting
- **12.4**: Safety node verifies gaps against policies and provides citations
- **12.5**: Communicator node generates alert text with severity and timing
- **12.6**: Workflow output combines all results into structured decision package

## Additional Resources

- [StackAI Documentation](https://docs.stack-ai.com)
- [Airia Gateway Setup](https://docs.airia.com/gateway)
- [I-PASS Handoff Framework](https://www.ipassinstitute.com)
- [Clinical Decision Support Best Practices](https://www.ahrq.gov/cds)
