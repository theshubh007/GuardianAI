# Requirements Document

## Introduction

Guardian-Lite is an AI-powered clinical handoff system that provides real-time safety monitoring and decision support during patient transitions. The system uses event-driven architecture with StackAI multi-agent workflows, Airia governance, and Apify policy freshness to deliver intelligent, policy-grounded alerts that adapt through nurse feedback. It displays a bed board interface showing patient status, generates I-PASS summaries with critical gap identification, and maintains fresh knowledge through automated policy crawling.

## Requirements

### Requirement 1: Bed Board Interface

**User Story:** As a nurse, I want to view all active patient beds in a single dashboard, so that I can quickly assess status and initiate handoffs.

#### Acceptance Criteria

1. WHEN the application loads THEN the system SHALL display a bed board showing beds 10-15
2. WHEN displaying each bed card THEN the system SHALL show patient identifier and current status color (🟢/🟡/🔴)
3. WHEN a bed card is displayed THEN the system SHALL provide "Start Handoff" and "Simulate Lab Result" action buttons
4. WHEN bed status changes THEN the system SHALL update the card color within 2 seconds
5. IF no handoff is active THEN the bed SHALL display green status
6. IF handoff is in progress THEN the bed SHALL display yellow or red based on critical gaps

### Requirement 2: Handoff Initiation and I-PASS Generation

**User Story:** As a nurse, I want to start a patient handoff and receive an AI-generated I-PASS summary with critical gaps, so that I can ensure safe patient transitions.

#### Acceptance Criteria

1. WHEN "Start Handoff" is clicked THEN the system SHALL trigger the StackAI multi-agent workflow
2. WHEN the workflow executes THEN the Reader agent SHALL fetch patient snapshot from the Controller API
3. WHEN patient data is retrieved THEN the Analyst agent SHALL generate an I-PASS summary including illness severity, patient summary, action list, situation awareness, and contingency planning
4. WHEN the Analyst processes data THEN the system SHALL identify gaps and classify them as CRITICAL, IMPORTANT, or ROUTINE
5. WHEN gaps are identified THEN the system SHALL apply current learning weights to prioritize items
6. WHEN I-PASS is complete THEN the system SHALL display the summary in the Patient Panel within 10 seconds
7. WHEN critical gaps exist THEN the system SHALL update bed status to red and start escalation timer

### Requirement 3: Policy-Grounded Safety Verification

**User Story:** As a nurse, I want the system to verify handoff decisions against current hospital policies with citations, so that I can trust the recommendations and understand the rationale.

#### Acceptance Criteria

1. WHEN the Safety agent runs THEN the system SHALL query the Knowledge Store for relevant policy documents
2. WHEN policies are retrieved THEN the Safety agent SHALL verify identified gaps against policy requirements
3. WHEN verification completes THEN the system SHALL return a decision (PROCEED or HOLD) with confidence score
4. WHEN a decision is made THEN the system SHALL provide citations including policy title and source URL
5. IF a critical gap violates policy THEN the system SHALL recommend HOLD with specific citation
6. WHEN citations are generated THEN the system SHALL display them under each critical item in the Patient Panel
7. WHEN policy documents are updated THEN the next handoff SHALL use the latest policy text

### Requirement 4: Real-Time Event Processing

**User Story:** As a nurse, I want the system to automatically react to new lab results and clinical events, so that I receive timely alerts without manual intervention.

#### Acceptance Criteria

1. WHEN "Simulate Lab Result" is clicked THEN the system SHALL accept lab data including name, value, unit, and flag
2. WHEN a lab result arrives THEN the system SHALL update the patient snapshot immediately
3. WHEN patient data changes THEN the system SHALL re-invoke the StackAI workflow automatically
4. WHEN the workflow re-runs THEN the Analyst SHALL incorporate new lab data into gap analysis
5. WHEN critical lab values are detected THEN the Safety agent SHALL re-check policies and generate urgent actions
6. WHEN urgent actions are identified THEN the system SHALL push alerts to the Live Feed and update bed status to red
7. WHEN events occur THEN the system SHALL update the UI via server-sent events within 2 seconds

### Requirement 5: Live Feed and Activity Timeline

**User Story:** As a nurse, I want to see a real-time timeline of all system actions and decisions, so that I can understand what the system is doing and why.

#### Acceptance Criteria

1. WHEN the application loads THEN the system SHALL display a Live Feed panel
2. WHEN any event occurs THEN the system SHALL append an entry to the Live Feed with timestamp
3. WHEN a handoff starts THEN the system SHALL log "Handoff started" with patient ID
4. WHEN agents execute THEN the system SHALL log "Agents running" status
5. WHEN Safety completes THEN the system SHALL log decision and confidence score
6. WHEN alerts are sent THEN the system SHALL log alert text and severity
7. WHEN feedback is received THEN the system SHALL log acknowledgment and response time
8. WHEN policies update THEN the system SHALL log "Policy updated" with timestamp
9. WHEN weights change THEN the system SHALL log "Weights updated" with affected features

### Requirement 6: Nurse Feedback and Acknowledgment

**User Story:** As a nurse, I want to acknowledge alerts and provide feedback on usefulness, so that the system can learn and improve prioritization over time.

#### Acceptance Criteria

1. WHEN critical items are displayed THEN the system SHALL provide "Acknowledge" and "Not useful" buttons
2. WHEN an alert is shown THEN the system SHALL start a countdown timer
3. WHEN "Acknowledge" is clicked THEN the system SHALL record acknowledgment timestamp and calculate response time
4. WHEN "Not useful" is clicked THEN the system SHALL record negative feedback
5. WHEN feedback is submitted THEN the system SHALL send data to the Controller API
6. WHEN feedback is received THEN the system SHALL append to the alerts log
7. IF acknowledgment occurs within 120 seconds THEN the system SHALL treat it as positive signal

### Requirement 7: Adaptive Learning and Weight Updates

**User Story:** As a system administrator, I want the system to automatically adjust priority weights based on nurse feedback, so that alert relevance improves over time.

#### Acceptance Criteria

1. WHEN feedback is received THEN the system SHALL update learning weights in the Learning Store
2. IF feedback is positive and acknowledgment is fast THEN the system SHALL increase weights for triggered features by 0.03
3. IF feedback is negative or acknowledgment is slow THEN the system SHALL decrease weights for triggered features by 0.01
4. WHEN weights are updated THEN the system SHALL enforce minimum value of 0.3 and maximum value of 1.0
5. WHEN weights change THEN the system SHALL push update notification to the Live Feed
6. WHEN the next handoff occurs THEN the Analyst SHALL use updated weights for gap prioritization
7. WHEN weights are displayed THEN the system SHALL show current values for allergy_missing, pending_labs, and code_status_outdated

### Requirement 8: Policy Freshness via Automated Crawling

**User Story:** As a clinical administrator, I want hospital policies to be automatically refreshed from authoritative sources, so that the system always uses current guidelines.

#### Acceptance Criteria

1. WHEN the Apify Actor runs THEN the system SHALL crawl configured policy URLs
2. WHEN crawling completes THEN the Actor SHALL extract title, text, and source URL
3. WHEN policy data is extracted THEN the Actor SHALL POST to the Controller webhook endpoint
4. WHEN the webhook receives data THEN the system SHALL normalize and upsert into the Knowledge Store
5. WHEN a policy is updated THEN the system SHALL record last_crawled timestamp
6. WHEN new policy text is stored THEN the system SHALL push "KB updated" event to Live Feed
7. WHEN the next Safety check runs THEN the system SHALL use the latest policy text and potentially return different citations

### Requirement 9: AI Governance and Observability

**User Story:** As a system administrator, I want all LLM calls routed through Airia with guardrails and telemetry, so that I can ensure compliance, control costs, and monitor performance.

#### Acceptance Criteria

1. WHEN any StackAI node makes an LLM call THEN the system SHALL route it through the Airia gateway
2. WHEN Airia processes a request THEN the system SHALL apply PII redaction policies
3. WHEN routing decisions are made THEN Airia SHALL apply model selection rules based on node type
4. IF the node is "Safety" THEN Airia SHALL route to higher-accuracy models
5. IF the node is "Analyst" or "Communicator" THEN Airia SHALL route to balanced or cheaper models
6. WHEN calls complete THEN Airia SHALL log latency, token count, and cost
7. WHEN administrators access Airia THEN the system SHALL display dashboards showing model mix, cost, and latency metrics

### Requirement 10: Patient Data Management

**User Story:** As a developer, I want a simple patient data store with synthetic records, so that the system can demonstrate realistic clinical scenarios without real PHI.

#### Acceptance Criteria

1. WHEN the system initializes THEN the Controller SHALL load 10-15 synthetic patient records
2. WHEN patient data is stored THEN each record SHALL include patient ID, demographics, vitals, medications, orders, allergies, and history
3. WHEN the Reader agent requests data THEN the Controller SHALL return a compact JSON snapshot
4. WHEN lab results arrive THEN the system SHALL overlay updates onto the base patient record
5. WHEN patient data is accessed THEN the system SHALL use Synthea-derived realistic clinical data

### Requirement 11: Controller API Orchestration

**User Story:** As a system integrator, I want a thin Controller API that orchestrates events and state, so that components remain loosely coupled and independently deployable.

#### Acceptance Criteria

1. WHEN events arrive THEN the Controller SHALL accept POST requests for handoff.start and lab.result
2. WHEN StackAI needs data THEN the Controller SHALL provide GET /patient/:id endpoint
3. WHEN Safety needs policies THEN the Controller SHALL provide POST /kb/search endpoint
4. WHEN Apify completes crawling THEN the Controller SHALL accept POST /apify-hook
5. WHEN nurses provide feedback THEN the Controller SHALL accept POST /feedback
6. WHEN UI needs updates THEN the Controller SHALL provide GET /stream endpoint with SSE or WebSocket
7. WHEN StackAI workflow is triggered THEN the Controller SHALL invoke the workflow with patient ID
8. WHEN the Controller manages state THEN the system SHALL use simple JSON files for patients, knowledge base, weights, and logs

### Requirement 12: StackAI Multi-Agent Workflow

**User Story:** As a workflow designer, I want a visual multi-agent pipeline in StackAI, so that I can compose and modify the clinical reasoning process without code.

#### Acceptance Criteria

1. WHEN the workflow is triggered THEN the Reader node SHALL call GET /patient/:id and output patient_json
2. WHEN patient data is retrieved THEN the KB Search node SHALL call /kb/search or use built-in RAG and output policy_snippets
3. WHEN inputs are ready THEN the Analyst node SHALL process patient_json and weights to output ipass and gaps with priority labels
4. WHEN gaps are identified THEN the Safety node SHALL process ipass, gaps, and policy_snippets to output decision, confidence, and citations
5. WHEN Safety completes THEN the Communicator node SHALL generate action_package with alert text, timers, and severity
6. WHEN the workflow completes THEN the system SHALL return structured JSON to the Controller
7. WHEN LLM nodes execute THEN all calls SHALL route through Airia gateway URL
