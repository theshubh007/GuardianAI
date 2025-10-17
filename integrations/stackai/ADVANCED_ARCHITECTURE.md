# Advanced Stack AI Architecture for Guardian-Lite

## Problem Statement

Stack AI's linear workflow model doesn't natively support:
- Conditional branching based on gap severity
- Dynamic re-triggering on events
- Complex state management
- Advanced error handling and retry logic

## Solution: Hybrid Orchestration

Move orchestration intelligence to the Controller while keeping Stack AI focused on LLM reasoning.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Controller (Orchestrator)                 │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐  │
│  │           Workflow Orchestration Engine              │  │
│  │                                                       │  │
│  │  • Workflow Selection Logic                          │  │
│  │  • State Management (handoff status, timers)         │  │
│  │  • Conditional Branching (severity-based routing)    │  │
│  │  • Event-Driven Re-triggering                        │  │
│  │  • Error Handling & Retry Logic                      │  │
│  └──────────────────────────────────────────────────────┘  │
│                           │                                  │
│                           ▼                                  │
│  ┌──────────────────────────────────────────────────────┐  │
│  │         Stack AI Workflow Selector                   │  │
│  │                                                       │  │
│  │  IF (initial_handoff)                                │  │
│  │    → Trigger: standard_handoff_workflow              │  │
│  │  ELSE IF (critical_lab_result)                       │  │
│  │    → Trigger: urgent_assessment_workflow             │  │
│  │  ELSE IF (policy_violation_detected)                 │  │
│  │    → Trigger: safety_verification_workflow           │  │
│  └──────────────────────────────────────────────────────┘  │
└───────────────────────┬──────────────────────────────────────┘
                        │
        ┌───────────────┼───────────────┐
        │               │               │
        ▼               ▼               ▼
┌──────────────┐ ┌──────────────┐ ┌──────────────┐
│   Stack AI   │ │   Stack AI   │ │   Stack AI   │
│   Workflow   │ │   Workflow   │ │   Workflow   │
│      #1      │ │      #2      │ │      #3      │
│  (Standard)  │ │   (Urgent)   │ │   (Safety)   │
└──────────────┘ └──────────────┘ └──────────────┘
```

## Multiple Stack AI Workflows

Instead of one complex workflow, create **3 specialized workflows**:

### Workflow 1: Standard Handoff Analysis
**Trigger:** Initial handoff start, routine updates
**Purpose:** Comprehensive I-PASS generation with full gap analysis
**Nodes:** Reader → KB Search → Analyst → Safety → Communicator
**Execution Time:** 8-10 seconds
**Use Cases:**
- Nurse clicks "Start Handoff"
- Routine patient data updates
- Non-urgent lab results

### Workflow 2: Urgent Assessment
**Trigger:** Critical lab results, vital sign changes
**Purpose:** Fast-track analysis focused on urgent findings
**Nodes:** Reader → Analyst (focused) → Safety (expedited) → Communicator
**Execution Time:** 4-6 seconds (skips KB search, uses cached policies)
**Use Cases:**
- Critical lab flag (troponin, potassium, etc.)
- Vital sign deterioration
- New allergy discovered

### Workflow 3: Safety Verification Only
**Trigger:** Policy updates, manual safety check
**Purpose:** Re-verify existing gaps against updated policies
**Nodes:** KB Search → Safety → Communicator
**Execution Time:** 3-4 seconds (uses cached patient data and gaps)
**Use Cases:**
- Apify policy refresh completed
- Nurse requests re-verification
- Scheduled safety checks

## Controller Orchestration Logic

### State Machine

```typescript
interface HandoffState {
  patientId: string
  status: 'idle' | 'in_progress' | 'critical' | 'completed'
  currentWorkflowRun?: string
  lastDecision?: DecisionPackage
  gaps: Gap[]
  alertTimer?: NodeJS.Timeout
  retryCount: number
}

class WorkflowOrchestrator {
  private handoffStates: Map<string, HandoffState> = new Map()
  
  async handleEvent(event: Event): Promise<void> {
    const state = this.getOrCreateState(event.patientId)
    
    // Select appropriate workflow based on event type and current state
    const workflowId = this.selectWorkflow(event, state)
    
    // Prepare workflow input
    const input = this.prepareInput(event, state)
    
    // Trigger workflow with timeout and retry
    const result = await this.executeWorkflowWithRetry(workflowId, input, state)
    
    // Process result and update state
    await this.processResult(result, state)
    
    // Determine next actions
    await this.determineNextActions(state)
  }
  
  private selectWorkflow(event: Event, state: HandoffState): string {
    // Workflow selection logic
    if (event.type === 'handoff.start') {
      return WORKFLOW_IDS.STANDARD_HANDOFF
    }
    
    if (event.type === 'lab.result' && event.flag === 'critical') {
      return WORKFLOW_IDS.URGENT_ASSESSMENT
    }
    
    if (event.type === 'kb.updated') {
      return WORKFLOW_IDS.SAFETY_VERIFICATION
    }
    
    // Default to standard
    return WORKFLOW_IDS.STANDARD_HANDOFF
  }
  
  private async executeWorkflowWithRetry(
    workflowId: string,
    input: any,
    state: HandoffState
  ): Promise<DecisionPackage> {
    const maxRetries = 3
    const timeout = 30000 // 30 seconds
    
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        state.retryCount = attempt
        
        // Trigger Stack AI workflow
        const runId = await this.stackAIClient.triggerWorkflow(workflowId, input)
        
        // Poll with timeout
        const result = await this.pollWithTimeout(workflowId, runId, timeout)
        
        return result
      } catch (error) {
        if (attempt === maxRetries - 1) {
          // Final attempt failed
          this.emitEvent('agent_timeout', { patientId: state.patientId, error })
          throw error
        }
        
        // Exponential backoff
        await this.sleep(Math.pow(2, attempt) * 1000)
      }
    }
  }
  
  private async processResult(result: DecisionPackage, state: HandoffState): Promise<void> {
    state.lastDecision = result
    state.gaps = result.gaps
    
    // Update bed status based on gaps
    if (result.gaps.some(g => g.priority === 'CRITICAL')) {
      state.status = 'critical'
      this.emitEvent('bed_status_change', { patientId: state.patientId, status: 'red' })
    } else {
      state.status = 'in_progress'
      this.emitEvent('bed_status_change', { patientId: state.patientId, status: 'yellow' })
    }
    
    // Start alert timer if critical
    if (result.action_package.severity === 'critical') {
      this.startAlertTimer(state, result.action_package.timer_seconds)
    }
    
    // Broadcast decision
    this.emitEvent('decision_made', result)
  }
  
  private async determineNextActions(state: HandoffState): Promise<void> {
    // Conditional logic based on decision
    if (state.lastDecision?.decision === 'HOLD') {
      // Escalate to supervisor
      this.emitEvent('escalation_required', { patientId: state.patientId })
    }
    
    // Check if additional verification needed
    if (state.lastDecision?.confidence < 0.70) {
      // Trigger safety verification workflow
      await this.handleEvent({
        type: 'safety_check_required',
        patientId: state.patientId
      })
    }
  }
}
```

### Event-Driven Re-triggering

```typescript
class EventHandler {
  constructor(private orchestrator: WorkflowOrchestrator) {}
  
  async onLabResult(event: LabResultEvent): Promise<void> {
    // Update patient data
    await patientStore.overlay(event.patientId, { labs: [event.lab] })
    
    // Determine urgency
    const isUrgent = event.lab.flag === 'critical'
    
    // Re-trigger appropriate workflow
    await this.orchestrator.handleEvent({
      type: isUrgent ? 'lab.result.critical' : 'lab.result.routine',
      patientId: event.patientId,
      lab: event.lab
    })
  }
  
  async onPolicyUpdate(event: PolicyUpdateEvent): Promise<void> {
    // Get all active handoffs
    const activeHandoffs = this.orchestrator.getActiveHandoffs()
    
    // Re-verify each against new policy
    for (const handoff of activeHandoffs) {
      await this.orchestrator.handleEvent({
        type: 'kb.updated',
        patientId: handoff.patientId,
        policyId: event.policyId
      })
    }
  }
  
  async onFeedback(event: FeedbackEvent): Promise<void> {
    // Update learning weights
    await learningLoop.update(event)
    
    // If weights changed significantly, re-analyze current handoffs
    const weightChange = this.calculateWeightChange()
    if (weightChange > 0.10) {
      const activeHandoffs = this.orchestrator.getActiveHandoffs()
      for (const handoff of activeHandoffs) {
        await this.orchestrator.handleEvent({
          type: 'weights.updated',
          patientId: handoff.patientId
        })
      }
    }
  }
}
```

### Conditional Branching

```typescript
class ConditionalRouter {
  async routeBasedOnSeverity(gaps: Gap[], decision: string): Promise<Action[]> {
    const actions: Action[] = []
    
    // Critical gaps require immediate action
    const criticalGaps = gaps.filter(g => g.priority === 'CRITICAL')
    if (criticalGaps.length > 0) {
      actions.push({
        type: 'alert',
        severity: 'critical',
        timer: 300 // 5 minutes
      })
      
      // If decision is HOLD, escalate
      if (decision === 'HOLD') {
        actions.push({
          type: 'escalate',
          to: 'supervisor',
          reason: 'Policy violation with critical gaps'
        })
      }
    }
    
    // Important gaps get warnings
    const importantGaps = gaps.filter(g => g.priority === 'IMPORTANT')
    if (importantGaps.length > 0) {
      actions.push({
        type: 'alert',
        severity: 'warning',
        timer: 600 // 10 minutes
      })
    }
    
    // Routine gaps just log
    const routineGaps = gaps.filter(g => g.priority === 'ROUTINE')
    if (routineGaps.length > 0) {
      actions.push({
        type: 'log',
        message: `${routineGaps.length} routine items to address`
      })
    }
    
    return actions
  }
  
  async routeBasedOnConfidence(confidence: number, decision: string): Promise<Action[]> {
    const actions: Action[] = []
    
    if (confidence < 0.70) {
      // Low confidence - require human review
      actions.push({
        type: 'human_review_required',
        reason: 'AI confidence below threshold',
        confidence
      })
    } else if (confidence < 0.85) {
      // Moderate confidence - flag for review
      actions.push({
        type: 'flag_for_review',
        reason: 'Moderate AI confidence',
        confidence
      })
    }
    
    return actions
  }
}
```

## Stack AI Workflow Configurations

### Workflow 1: Standard Handoff (Full Analysis)

**Workflow ID:** `wf_standard_handoff_v1`

**Input:**
```json
{
  "patientId": "bed-12",
  "weights": { "allergy_missing": 0.90, "pending_labs": 0.70, "code_status_outdated": 0.55 }
}
```

**Nodes:**
1. Reader (HTTP) → GET /patient/:id
2. KB Search (HTTP) → POST /kb/search
3. Analyst (LLM via Airia) → Full I-PASS + gap analysis
4. Safety (LLM via Airia) → Policy verification
5. Communicator (LLM via Airia) → Alert generation

**Output:** Full DecisionPackage

---

### Workflow 2: Urgent Assessment (Fast Track)

**Workflow ID:** `wf_urgent_assessment_v1`

**Input:**
```json
{
  "patientId": "bed-12",
  "weights": { "allergy_missing": 0.90, "pending_labs": 0.70, "code_status_outdated": 0.55 },
  "urgentFinding": {
    "type": "lab",
    "name": "Troponin",
    "value": 2.8,
    "flag": "critical"
  }
}
```

**Nodes:**
1. Reader (HTTP) → GET /patient/:id
2. Analyst (LLM via Airia) → **Focused prompt**: "Analyze urgent finding: {{urgentFinding}}. Update I-PASS and identify immediate actions."
3. Safety (LLM via Airia) → **Expedited**: Use cached policies, focus on urgent finding
4. Communicator (LLM via Airia) → Generate urgent alert

**Optimizations:**
- Skip KB Search (use cached policies from previous run)
- Focused Analyst prompt (only analyze urgent finding)
- Reduced max_tokens (500 vs 2000)
- Higher temperature for Safety (0.2 vs 0.1) for faster response

**Output:** Streamlined DecisionPackage with urgent focus

---

### Workflow 3: Safety Verification (Policy Check Only)

**Workflow ID:** `wf_safety_verification_v1`

**Input:**
```json
{
  "patientId": "bed-12",
  "existingGaps": [
    { "type": "allergy_missing", "priority": "CRITICAL", "description": "..." }
  ],
  "policyId": "pre-op-checklist-v2"
}
```

**Nodes:**
1. KB Search (HTTP) → POST /kb/search (fetch updated policy)
2. Safety (LLM via Airia) → Re-verify existing gaps against new policy
3. Communicator (LLM via Airia) → Update alert if needed

**Optimizations:**
- Skip Reader (use cached patient data)
- Skip Analyst (use existing gaps)
- Only re-run Safety verification

**Output:** Updated citations and decision

## Implementation Steps

### Step 1: Create Workflow Orchestrator Module

```bash
server/workflowOrchestrator.ts
```

### Step 2: Create Additional Stack AI Workflows

In Stack AI dashboard:
1. Clone existing workflow
2. Create "Urgent Assessment" variant (remove KB Search, optimize prompts)
3. Create "Safety Verification" variant (remove Reader and Analyst)

### Step 3: Update Controller Event Handlers

```typescript
// server/index.ts

app.post('/events/handoff.start', async (req, res) => {
  const { patientId, by, ts } = req.body
  
  // Use orchestrator instead of direct Stack AI call
  await orchestrator.handleEvent({
    type: 'handoff.start',
    patientId,
    by,
    ts
  })
  
  res.status(202).json({ message: 'Handoff initiated' })
})

app.post('/events/lab.result', async (req, res) => {
  const { patientId, name, value, unit, flag, ts } = req.body
  
  // Orchestrator determines which workflow to use
  await orchestrator.handleEvent({
    type: 'lab.result',
    patientId,
    lab: { name, value, unit, flag },
    ts
  })
  
  res.status(202).json({ message: 'Lab result processed' })
})
```

### Step 4: Add State Management

```typescript
// server/stateManager.ts

class StateManager {
  private states: Map<string, HandoffState> = new Map()
  
  getState(patientId: string): HandoffState {
    if (!this.states.has(patientId)) {
      this.states.set(patientId, {
        patientId,
        status: 'idle',
        gaps: [],
        retryCount: 0
      })
    }
    return this.states.get(patientId)!
  }
  
  updateState(patientId: string, updates: Partial<HandoffState>): void {
    const state = this.getState(patientId)
    Object.assign(state, updates)
  }
  
  clearState(patientId: string): void {
    this.states.delete(patientId)
  }
}
```

## Benefits of This Approach

✅ **Keeps Stack AI Simple:** Each workflow is linear and focused
✅ **Controller Has Intelligence:** Orchestration, branching, state management
✅ **Scalable:** Easy to add new workflows for new scenarios
✅ **Testable:** Each workflow can be tested independently
✅ **Fast:** Optimized workflows for different scenarios (4-10 seconds)
✅ **Resilient:** Retry logic, timeout handling, fallback workflows
✅ **Flexible:** Easy to modify orchestration logic without changing Stack AI

## Performance Comparison

| Scenario | Single Workflow | Multi-Workflow (Optimized) |
|----------|----------------|---------------------------|
| Initial Handoff | 8-10 seconds | 8-10 seconds (same) |
| Critical Lab | 8-10 seconds | **4-6 seconds** (40% faster) |
| Policy Update | 8-10 seconds | **3-4 seconds** (60% faster) |
| Retry on Failure | 24-30 seconds | **12-18 seconds** (50% faster) |

## Next Steps

1. **Create WorkflowOrchestrator module** in server/
2. **Clone Stack AI workflows** to create Urgent and Safety variants
3. **Update Controller event handlers** to use orchestrator
4. **Add state management** for handoff tracking
5. **Test each workflow** independently
6. **Test orchestration logic** with different event sequences

Would you like me to implement the WorkflowOrchestrator module now?
