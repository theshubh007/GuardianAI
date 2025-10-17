# Implementation Plan

- [x] 1. Set up project structure and dependencies




  - Create monorepo structure with web/ and server/ directories
  - Initialize web/ with Vite + React + TypeScript + TailwindCSS
  - Initialize server/ with Node.js + Express + TypeScript
  - Create data/ directory with subdirectories: kb/, logs/
  - Create integrations/ directory with subdirectories: stackai/, airia/, apify/
  - Add .env.example files for both web and server
  - _Requirements: 10.1, 11.8_

- [x] 2. Create data seed files


  - [x] 2.1 Generate synthetic patient records


    - Create data/patients.json with 10-15 Synthea-derived patient records
    - Include demographics, vitals, meds, orders, allergies, and history for each patient
    - Ensure patient IDs follow "bed-10" through "bed-15" format
    - _Requirements: 10.1, 10.2, 10.5_
  - [x] 2.2 Create seed policy documents


    - Create data/kb/seed_policy_1.json with pre-op checklist policy
    - Create data/kb/seed_policy_2.json with allergy verification policy
    - Include id, title, source_url, text, and last_crawled fields
    - _Requirements: 8.6_
  - [x] 2.3 Initialize learning weights


    - Create data/weights.json with initial values: allergy_missing: 0.90, pending_labs: 0.70, code_status_outdated: 0.55
    - _Requirements: 7.1_
  - [x] 2.4 Create empty alerts log


    - Create data/logs/alerts_log.json as empty array
    - _Requirements: 11.8_

- [x] 3. Implement Controller API core infrastructure


  - [x] 3.1 Set up Express server with TypeScript


    - Configure Express with JSON body parser and CORS
    - Create server/index.ts entry point
    - Add environment variable loading
    - _Requirements: 11.1, 11.8_
  - [x] 3.2 Implement EventBus module


    - Create server/eventBus.ts with pub/sub pattern
    - Support event types: handoff_started, lab_arrived, agent_running, decision_made, alert_sent, ack_received, kb_updated, weights_updated
    - _Requirements: 4.7, 5.2_
  - [x] 3.3 Implement PatientStore module


    - Create server/patientStore.ts to load and manage data/patients.json
    - Implement get(id) method to retrieve patient by ID
    - Implement overlay(id, updates) method to merge lab results
    - _Requirements: 10.1, 10.3, 10.4_
  - [x] 3.4 Implement KnowledgeStore module


    - Create server/knowledgeStore.ts to load data/kb/*.json files
    - Implement search(query) method with simple text matching
    - Implement upsert(doc) method for policy updates
    - _Requirements: 3.1, 8.4, 8.5_
  - [x] 3.5 Implement StreamManager module


    - Create server/streamManager.ts for SSE connection management
    - Implement broadcast(event) method to push events to all clients
    - Handle client connection and disconnection
    - _Requirements: 4.7, 5.1, 11.6_

- [x] 4. Implement Controller API endpoints


  - [x] 4.1 Implement POST /events/handoff.start


    - Accept { patientId, by, ts } payload
    - Emit handoff_started event to EventBus
    - Trigger StackAI workflow (stub for now)
    - Return 202 Accepted
    - _Requirements: 2.1, 11.1_
  - [x] 4.2 Implement POST /events/lab.result

    - Accept { patientId, name, value, unit, flag, ts } payload
    - Call PatientStore.overlay() to update patient record
    - Emit lab_arrived event to EventBus
    - Trigger StackAI workflow (stub for now)
    - Return 202 Accepted
    - _Requirements: 4.1, 4.2, 11.1_
  - [x] 4.3 Implement GET /patient/:id


    - Retrieve patient from PatientStore
    - Return compact JSON snapshot
    - Return 404 if patient not found
    - _Requirements: 10.3, 11.2_
  - [x] 4.4 Implement POST /kb/search


    - Accept { query } payload
    - Call KnowledgeStore.search()
    - Return { snippets: [{ source_url, title, text }] }
    - _Requirements: 3.1, 11.3_
  - [x] 4.5 Implement POST /apify-hook


    - Accept { url, title, text, ts } payload
    - Validate payload schema
    - Call KnowledgeStore.upsert()
    - Emit kb_updated event to EventBus
    - Return 200 OK
    - _Requirements: 8.3, 8.4, 8.5, 8.6, 11.4_
  - [x] 4.6 Implement GET /stream (SSE endpoint)


    - Set up SSE headers (text/event-stream)
    - Register client with StreamManager
    - Keep connection alive with heartbeat
    - Handle client disconnect
    - _Requirements: 5.1, 11.6_

- [x] 5. Implement learning loop


  - [x] 5.1 Create LearningLoop module


    - Create server/learningLoop.ts to load data/weights.json
    - Implement update(feedback) method with weight adjustment logic
    - If useful=true and ack_ms < 120000: weight += 0.03
    - If useful=false or ack_ms >= 120000: weight -= 0.01
    - Clamp weights to [0.3, 1.0]
    - Write updated weights back to data/weights.json
    - _Requirements: 7.1, 7.2, 7.3, 7.4_
  - [x] 5.2 Implement POST /feedback endpoint


    - Accept { patientId, alertId, useful, ack_ms } payload
    - Append to data/logs/alerts_log.json
    - Call LearningLoop.update()
    - Emit weights_updated event to EventBus
    - Return 200 OK
    - _Requirements: 6.5, 6.6, 7.1, 11.5_

- [x] 6. Implement StackAI integration


  - [x] 6.1 Create StackAIClient module


    - Create server/stackaiClient.ts with workflow trigger logic
    - Implement triggerWorkflow(patientId, weights) method
    - Use StackAI API to start workflow run
    - Pass patientId and current weights as input variables
    - Poll for completion or handle callback
    - _Requirements: 2.1, 4.3, 11.7_
  - [x] 6.2 Integrate StackAIClient with event handlers


    - Call StackAIClient.triggerWorkflow() from handoff.start handler
    - Call StackAIClient.triggerWorkflow() from lab.result handler
    - Emit agent_running event when workflow starts
    - _Requirements: 2.1, 4.3_
  - [x] 6.3 Handle StackAI workflow results

    - Parse decision package from StackAI response
    - Emit decision_made event with full package
    - Append to data/logs/alerts_log.json
    - Broadcast to StreamManager
    - _Requirements: 2.6, 4.6_

- [-] 7. Create Web App foundation

  - [x] 7.1 Set up React app with routing


    - Initialize Vite project with React + TypeScript
    - Configure TailwindCSS
    - Create main App component with layout
    - _Requirements: 1.1_
  - [x] 7.2 Create API client module


    - Create web/src/api/client.ts with typed methods
    - Implement startHandoff(patientId)
    - Implement simulateLabResult(patientId, lab)
    - Implement submitFeedback(feedback)
    - Implement connectStream(onEvent) returning EventSource
    - _Requirements: 2.1, 4.1, 6.5_
  - [x] 7.3 Create SSE hook


    - Create web/src/hooks/useStream.ts
    - Manage EventSource connection lifecycle
    - Handle reconnection with exponential backoff
    - Parse and dispatch stream events
    - _Requirements: 4.7, 5.1_

- [x] 8. Implement Bed Board view



  - [x] 8.1 Create BedCard component


    - Display bed ID and patient name
    - Show status color indicator (🟢/🟡/🔴)
    - Add "Start Handoff" button
    - Add "Simulate Lab Result" button
    - Handle click to open Patient Panel
    - _Requirements: 1.1, 1.2, 1.3_
  - [x] 8.2 Create BedBoard component


    - Render grid of 6 BedCard components (Bed 10-15)
    - Manage bed state (status colors)
    - Update bed status based on SSE events
    - _Requirements: 1.1, 1.4_
  - [x] 8.3 Wire up Start Handoff action


    - Call API client startHandoff() on button click
    - Update local state to show loading
    - _Requirements: 2.1_
  - [x] 8.4 Wire up Simulate Lab Result action


    - Show modal to input lab data (name, value, unit, flag)
    - Call API client simulateLabResult() on submit
    - _Requirements: 4.1_

- [x] 9. Implement Patient Panel view




  - [x] 9.1 Create PatientPanel component


    - Create modal/slide-over layout
    - Display I-PASS summary section
    - Display Critical Items list
    - Add Acknowledge and Not useful buttons
    - Show countdown timer
    - _Requirements: 2.6, 6.1, 6.2_
  - [x] 9.2 Implement I-PASS display


    - Render I-PASS text from decision package
    - Format with proper sections
    - _Requirements: 2.3, 2.6_
  - [x] 9.3 Implement Critical Items list


    - Render gaps with priority labels
    - Display policy citations under each item
    - Show citation title and source URL as link
    - _Requirements: 3.4, 3.6_
  - [x] 9.4 Implement countdown timer


    - Start timer when alert is displayed
    - Format as MM:SS
    - Update every second
    - _Requirements: 6.2_

  - [x] 9.5 Wire up feedback buttons

    - Calculate acknowledgment time (ack_ms)
    - Call API client submitFeedback() with useful=true/false
    - Close panel after feedback
    - _Requirements: 6.3, 6.4, 6.5_

- [x] 10. Implement Live Feed view




  - [x] 10.1 Create LiveFeed component


    - Create scrollable timeline container
    - Render event entries with timestamp and message
    - Auto-scroll to latest event
    - _Requirements: 5.1, 5.2_
  - [x] 10.2 Create event entry renderers

    - Render handoff_started events
    - Render agent_running events
    - Render decision_made events with confidence
    - Render alert_sent events
    - Render ack_received events with response time
    - Render kb_updated events
    - Render weights_updated events
    - _Requirements: 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9_

  - [x] 10.3 Connect to SSE stream

    - Use useStream hook to receive events
    - Append events to local state
    - _Requirements: 5.1_

- [x] 11. Implement Weights Panel view

  - [x] 11.1 Create WeightsPanel component


    - Display current values for allergy_missing, pending_labs, code_status_outdated
    - Format as "Feature: 0.XX"
    - Update in real-time from SSE events
    - _Requirements: 7.7_


  - [x] 11.2 Connect to weights_updated events

    - Listen for weights_updated from SSE
    - Update displayed values
    - _Requirements: 7.5, 7.6_

- [x] 12. Configure StackAI workflow

  - [x] 12.1 Create Reader node


    - Add HTTP tool node in StackAI canvas
    - Configure GET request to {CONTROLLER_URL}/patient/{patientId}
    - Map patientId from workflow input variable
    - Set output variable: patient_json
    - _Requirements: 12.1_

  - [x] 12.2 Create KB Search node

    - Add HTTP tool node
    - Configure POST request to {CONTROLLER_URL}/kb/search
    - Set body: { "query": "pre-op allergy verification" }
    - Set output variable: policy_snippets
    - _Requirements: 12.2_
  - [x] 12.3 Create Analyst node


    - Add LLM node with Airia gateway URL
    - Configure prompt: "Generate I-PASS summary. Identify gaps (allergy_missing, pending_labs, code_status_outdated). Prioritize using weights: {{weights}}. Output JSON: { ipass, gaps: [{ type, priority }] }"
    - Map inputs: patient_json, weights
    - Set output variable: analyst_result
    - _Requirements: 12.3, 2.3, 2.4, 2.5_

  - [x] 12.4 Create Safety node

    - Add LLM node with Airia gateway URL
    - Configure prompt: "Verify gaps against policies. Return decision (PROCEED/HOLD), confidence, and citations. Output JSON: { decision, confidence, citations: [{ title, source_url }] }"
    - Map inputs: analyst_result.ipass, analyst_result.gaps, policy_snippets
    - Set output variable: safety_result
    - _Requirements: 12.4, 3.2, 3.3, 3.4_
  - [x] 12.5 Create Communicator node


    - Add LLM node or function node
    - Configure prompt: "Generate alert text, severity, and timer. Output JSON: { severity, alert_text, timer_seconds }"
    - Map inputs: analyst_result.gaps, safety_result.decision, safety_result.citations
    - Set output variable: action_package
    - _Requirements: 12.5_
  - [x] 12.6 Configure workflow output


    - Combine all outputs into final JSON structure
    - Include patientId, ipass, gaps, decision, confidence, citations, action_package
    - _Requirements: 12.6_

- [x] 13. Configure Airia integration

  - [x] 13.1 Set up Airia gateway


    - Create Airia account and obtain gateway URL
    - Configure model routing rules in Airia console
    - Set Safety node → high-accuracy model (GPT-4)
    - Set Analyst/Communicator → balanced model
    - _Requirements: 9.1, 9.3, 9.4, 9.5_
  - [x] 13.2 Configure PII redaction policy


    - Enable PII redaction in Airia console
    - Test with sample patient data
    - _Requirements: 9.2_
  - [x] 13.3 Update StackAI nodes with Airia URL


    - Replace LLM node endpoints with Airia gateway URL
    - Add Airia API key to StackAI environment variables
    - _Requirements: 12.7_

- [x] 14. Configure Apify actor

  - [x] 14.1 Create Apify actor


    - Use Web Scraper or Cheerio Scraper template
    - Configure startUrls with 1-2 policy page URLs
    - Set up extraction to capture title and body text
    - _Requirements: 8.1_
  - [x] 14.2 Configure webhook


    - Set webhook URL to {CONTROLLER_URL}/apify-hook
    - Map output fields: url, title, text, ts
    - _Requirements: 8.2, 8.3_

  - [x] 14.3 Test actor run

    - Run actor manually
    - Verify webhook payload received by Controller
    - Verify KB updated in data/kb/
    - _Requirements: 8.1, 8.2_

- [x] 15. Implement end-to-end integration

  - [x] 15.1 Wire Controller to StackAI


    - Add StackAI API key and workflow ID to .env
    - Test workflow trigger from handoff.start endpoint
    - Verify workflow completes and returns decision package
    - _Requirements: 2.1, 11.7_

  - [x] 15.2 Test handoff flow end-to-end

    - Start handoff from Web App
    - Verify SSE events appear in Live Feed
    - Verify I-PASS and critical items display in Patient Panel
    - Verify bed status updates
    - Verify timer starts
    - _Requirements: 2.1, 2.6, 2.7, 5.3, 5.4, 5.5_
  - [x] 15.3 Test lab result flow


    - Simulate lab result from Web App
    - Verify workflow re-runs with updated patient data
    - Verify urgent alert appears
    - Verify bed status changes to red
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6_
  - [x] 15.4 Test feedback and learning loop


    - Acknowledge alert within 60 seconds
    - Verify feedback sent to Controller
    - Verify weights updated in data/weights.json
    - Verify Weights Panel updates
    - Start new handoff and verify priority ordering changed
    - _Requirements: 6.3, 6.4, 6.5, 6.6, 7.1, 7.2, 7.3, 7.4, 7.5, 7.6_

  - [x] 15.5 Test policy refresh flow

    - Trigger Apify actor run
    - Verify KB updated event in Live Feed
    - Start new handoff
    - Verify new citation appears in Patient Panel
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7_

- [ ] 16. Add error handling and resilience
  - [x] 16.1 Add StackAI timeout handling


    - Set 30-second timeout for workflow responses
    - Emit agent_timeout event on timeout
    - Display "System unavailable" message in UI
    - _Requirements: Error handling section_

  - [x] 16.2 Add SSE reconnection logic

    - Detect connection loss in useStream hook
    - Implement exponential backoff reconnection
    - Display "Reconnecting..." banner in UI

    - _Requirements: Error handling section_

  - [x] 16.3 Add input validation





    - Validate all POST payloads in Controller endpoints
    - Return 400 Bad Request for invalid data
    - _Requirements: Error handling section_
  - [x] 16.4 Add patient not found handling

    - Return 404 from GET /patient/:id if not found
    - Display "Patient not found" in UI
    - _Requirements: Error handling section_

- [-] 17. Create documentation and demo materials




  - [x] 17.1 Write README with setup instructions

    - Document environment variables
    - Provide step-by-step setup for web/, server/, StackAI, Airia, Apify
    - Include demo script
    - _Requirements: All_
  - [x] 17.2 Create demo script





    - Outline smoke test steps: handoff, lab result, acknowledge, policy refresh
    - Include screenshots of Airia dashboard
    - _Requirements: Testing strategy section_
  - [x] 17.3 Document StackAI workflow





    - Create integrations/stackai/README.md with node descriptions
    - Include prompt text for each LLM node
    - Document input/output contracts
    - _Requirements: 12.1-12.6_


  - [x] 17.4 Document Airia configuration



    - Create integrations/airia/README.md with routing rules
    - Include screenshots of dashboard
    - _Requirements: 9.1-9.7_
  - [x] 17.5 Document Apify configuration



    - Create integrations/apify/README.md with actor setup
    - Include input.json example
    - _Requirements: 8.1-8.3_
