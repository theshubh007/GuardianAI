// Workflow selection logic based on event type and context

import { OrchestratorEvent, HandoffState, WORKFLOW_IDS, WorkflowType } from './types.js';

class WorkflowSelector {
  selectWorkflow(event: OrchestratorEvent, state: HandoffState): WorkflowType {
    console.log(`[WorkflowSelector] Selecting workflow for event: ${event.type}, state: ${state.status}`);

    // Initial handoff - use standard workflow
    if (event.type === 'handoff.start') {
      console.log(`[WorkflowSelector] Selected: STANDARD_HANDOFF (initial handoff)`);
      return WORKFLOW_IDS.STANDARD_HANDOFF;
    }

    // Critical lab result - use urgent assessment
    if (event.type === 'lab.result' && event.lab?.flag === 'critical') {
      console.log(`[WorkflowSelector] Selected: URGENT_ASSESSMENT (critical lab: ${event.lab.name})`);
      return WORKFLOW_IDS.URGENT_ASSESSMENT;
    }

    // Routine lab result - use standard workflow
    if (event.type === 'lab.result') {
      console.log(`[WorkflowSelector] Selected: STANDARD_HANDOFF (routine lab update)`);
      return WORKFLOW_IDS.STANDARD_HANDOFF;
    }

    // Policy update - use safety verification only
    if (event.type === 'kb.updated') {
      console.log(`[WorkflowSelector] Selected: SAFETY_VERIFICATION (policy update)`);
      return WORKFLOW_IDS.SAFETY_VERIFICATION;
    }

    // Safety check required - use safety verification
    if (event.type === 'safety_check_required') {
      console.log(`[WorkflowSelector] Selected: SAFETY_VERIFICATION (manual safety check)`);
      return WORKFLOW_IDS.SAFETY_VERIFICATION;
    }

    // Weights updated - if significant change, re-analyze
    if (event.type === 'weights.updated') {
      console.log(`[WorkflowSelector] Selected: STANDARD_HANDOFF (weights updated)`);
      return WORKFLOW_IDS.STANDARD_HANDOFF;
    }

    // Default to standard workflow
    console.log(`[WorkflowSelector] Selected: STANDARD_HANDOFF (default)`);
    return WORKFLOW_IDS.STANDARD_HANDOFF;
  }

  shouldSkipWorkflow(event: OrchestratorEvent, state: HandoffState): boolean {
    // Skip if no active handoff and event is not handoff.start
    if (event.type !== 'handoff.start' && state.status === 'idle') {
      console.log(`[WorkflowSelector] Skipping workflow - no active handoff for ${event.patientId}`);
      return true;
    }

    // Skip if handoff is completed
    if (state.status === 'completed') {
      console.log(`[WorkflowSelector] Skipping workflow - handoff already completed for ${event.patientId}`);
      return true;
    }

    return false;
  }

  getWorkflowDescription(workflowType: WorkflowType): string {
    switch (workflowType) {
      case WORKFLOW_IDS.STANDARD_HANDOFF:
        return 'Full analysis with I-PASS generation and comprehensive gap identification';
      case WORKFLOW_IDS.URGENT_ASSESSMENT:
        return 'Fast-track urgent assessment focused on critical findings';
      case WORKFLOW_IDS.SAFETY_VERIFICATION:
        return 'Policy verification only - re-check existing gaps against updated policies';
      default:
        return 'Unknown workflow';
    }
  }
}

export const workflowSelector = new WorkflowSelector();
