// Main workflow orchestration engine

import { OrchestratorEvent, DecisionPackage, HandoffState } from './types.js';
import { stateManager } from './stateManager.js';
import { workflowSelector } from './workflowSelector.js';
import { conditionalRouter } from './conditionalRouter.js';
import { stackaiClient } from './stackAIClientMock.js'; // Using mock for demo
import { learningLoop } from './learningLoop.js';
import { eventBus } from './eventBus.js';

class WorkflowOrchestrator {
  private maxRetries = 3;
  private retryDelayBase = 1000; // 1 second base delay

  async handleEvent(event: OrchestratorEvent): Promise<void> {
    console.log(`[Orchestrator] Handling event: ${event.type} for ${event.patientId}`);

    try {
      // Get or create state
      const state = stateManager.getState(event.patientId);

      // Check if we should skip workflow execution
      if (workflowSelector.shouldSkipWorkflow(event, state)) {
        return;
      }

      // Select appropriate workflow
      const workflowType = workflowSelector.selectWorkflow(event, state);
      const workflowDesc = workflowSelector.getWorkflowDescription(workflowType);

      // Emit workflow selection event
      eventBus.publish({
        type: 'agent_running',
        patientId: event.patientId,
        message: `AI agents analyzing ${event.patientId} using ${workflowType} workflow`,
        data: { workflowType, description: workflowDesc },
        ts: new Date().toISOString()
      });

      // Prepare workflow input
      const input = this.prepareInput(event, state);

      // Execute workflow with retry logic
      const result = await this.executeWorkflowWithRetry(
        workflowType,
        event.patientId,
        input,
        state
      );

      // Process result and update state
      await this.processResult(result, state);

      // Determine and execute next actions
      await this.determineNextActions(state);

    } catch (error) {
      console.error(`[Orchestrator] Error handling event for ${event.patientId}:`, error);
      this.handleError(event.patientId, error);
    }
  }

  private prepareInput(event: OrchestratorEvent, state: HandoffState): any {
    const weights = learningLoop.getWeights();

    const input: any = {
      weights
    };

    // Add event-specific data
    if (event.lab) {
      input.urgentLab = event.lab;
    }

    if (event.policyId) {
      input.policyId = event.policyId;
      input.existingGaps = state.gaps;
    }

    return input;
  }

  private async executeWorkflowWithRetry(
    workflowType: string,
    patientId: string,
    input: any,
    state: HandoffState
  ): Promise<DecisionPackage> {
    for (let attempt = 0; attempt < this.maxRetries; attempt++) {
      try {
        state.retryCount = attempt;
        stateManager.updateState(patientId, { retryCount: attempt });

        if (attempt > 0) {
          console.log(`[Orchestrator] Retry attempt ${attempt + 1}/${this.maxRetries} for ${patientId}`);
          eventBus.publish({
            type: 'agent_running',
            patientId,
            message: `Retrying workflow (attempt ${attempt + 1}/${this.maxRetries})...`,
            data: { attempt: attempt + 1, maxRetries: this.maxRetries },
            ts: new Date().toISOString()
          });
        }

        // Trigger workflow using the single Stack AI workflow
        const result = await stackaiClient.triggerWorkflow(patientId, input.weights);

        // Success - reset retry count
        state.retryCount = 0;
        return result;

      } catch (error) {
        const isLastAttempt = attempt === this.maxRetries - 1;

        if (error instanceof Error && error.message === 'WORKFLOW_TIMEOUT') {
          console.error(`[Orchestrator] Workflow timeout for ${patientId} (attempt ${attempt + 1})`);

          if (isLastAttempt) {
            // Final attempt failed
            eventBus.publish({
              type: 'agent_running',
              patientId,
              message: `System unavailable - workflow timeout after ${this.maxRetries} attempts`,
              data: { error: 'timeout', attempts: this.maxRetries },
              ts: new Date().toISOString()
            });
            throw new Error('WORKFLOW_TIMEOUT_FINAL');
          }
        } else {
          console.error(`[Orchestrator] Workflow error for ${patientId}:`, error);

          if (isLastAttempt) {
            throw error;
          }
        }

        // Exponential backoff before retry
        const delay = this.retryDelayBase * Math.pow(2, attempt);
        await this.sleep(delay);
      }
    }

    throw new Error('Max retries exceeded');
  }

  private async processResult(result: DecisionPackage, state: HandoffState): Promise<void> {
    const { patientId } = result;

    // Update state with decision
    stateManager.updateState(patientId, {
      lastDecision: result,
      gaps: result.gaps
    });

    // Determine bed status based on gaps
    const hasCriticalGaps = result.gaps.some(g => g.priority === 'CRITICAL');
    const newStatus = hasCriticalGaps ? 'critical' : 'in_progress';

    stateManager.updateState(patientId, { status: newStatus });

    // Emit decision made event
    eventBus.publish({
      type: 'decision_made',
      patientId,
      message: `Decision: ${result.decision} (confidence: ${(result.confidence * 100).toFixed(0)}%)`,
      data: result,
      ts: new Date().toISOString()
    });

    // Start alert timer if critical
    if (result.action_package.severity === 'critical') {
      this.startAlertTimer(state, result.action_package.timer_seconds);
    }

    // Emit alert
    eventBus.publish({
      type: 'alert_sent',
      patientId,
      message: result.action_package.alert_text,
      data: {
        severity: result.action_package.severity,
        timer_seconds: result.action_package.timer_seconds,
        gaps: result.gaps,
        citations: result.citations
      },
      ts: new Date().toISOString()
    });

    console.log(`[Orchestrator] Processed result for ${patientId}: ${result.decision} with ${result.gaps.length} gaps`);
  }

  private async determineNextActions(state: HandoffState): Promise<void> {
    if (!state.lastDecision) return;

    const { patientId, decision, confidence, gaps } = state.lastDecision;

    // Get conditional actions based on severity and confidence
    const actions = await conditionalRouter.determineNextActions(
      patientId,
      gaps,
      decision,
      confidence
    );

    // Execute actions
    for (const action of actions) {
      await this.executeAction(patientId, action);
    }

    // Check if additional verification needed
    if (confidence < 0.70) {
      console.log(`[Orchestrator] Low confidence (${confidence}) - may trigger safety verification`);
      // Could trigger safety verification workflow here
    }

    // Check if escalation needed
    if (decision === 'HOLD') {
      console.log(`[Orchestrator] HOLD decision for ${patientId} - escalation may be required`);
    }
  }

  private async executeAction(patientId: string, action: any): Promise<void> {
    console.log(`[Orchestrator] Executing action for ${patientId}:`, action.type);

    switch (action.type) {
      case 'alert':
        // Alert already sent in processResult
        break;

      case 'escalate':
        eventBus.publish({
          type: 'alert_sent',
          patientId,
          message: `Escalating to ${action.to}: ${action.reason}`,
          data: { escalated: true, to: action.to, reason: action.reason },
          ts: new Date().toISOString()
        });
        break;

      case 'log':
        console.log(`[Orchestrator] ${patientId}: ${action.message}`);
        break;

      case 'human_review_required':
      case 'flag_for_review':
        // Already handled in conditionalRouter
        break;
    }
  }

  private startAlertTimer(state: HandoffState, seconds: number): void {
    // Clear existing timer if any
    if (state.alertTimer) {
      clearTimeout(state.alertTimer);
    }

    // Start new timer
    state.alertTimer = setTimeout(() => {
      console.log(`[Orchestrator] Alert timer expired for ${state.patientId}`);
      eventBus.publish({
        type: 'alert_sent',
        patientId: state.patientId,
        message: `⏰ Alert timer expired (${seconds}s) - no acknowledgment received`,
        data: { timerExpired: true, seconds },
        ts: new Date().toISOString()
      });
    }, seconds * 1000);

    stateManager.updateState(state.patientId, { alertTimer: state.alertTimer });
  }

  private handleError(patientId: string, error: any): void {
    if (error instanceof Error && error.message === 'WORKFLOW_TIMEOUT_FINAL') {
      eventBus.publish({
        type: 'agent_running',
        patientId,
        message: 'System unavailable - please try again later',
        data: { error: 'timeout' },
        ts: new Date().toISOString()
      });
    } else {
      eventBus.publish({
        type: 'agent_running',
        patientId,
        message: 'Error processing workflow - please contact support',
        data: { error: error.message },
        ts: new Date().toISOString()
      });
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Public methods for external use

  getActiveHandoffs(): HandoffState[] {
    return stateManager.getAllActiveHandoffs();
  }

  getHandoffState(patientId: string): Partial<HandoffState> {
    return stateManager.getStateSnapshot(patientId);
  }

  async handlePolicyUpdate(policyId: string): Promise<void> {
    console.log(`[Orchestrator] Policy updated: ${policyId}`);

    // Get all active handoffs
    const activeHandoffs = this.getActiveHandoffs();

    // Re-verify each against new policy
    for (const handoff of activeHandoffs) {
      await this.handleEvent({
        type: 'kb.updated',
        patientId: handoff.patientId,
        policyId
      });
    }
  }

  async handleWeightsUpdate(): Promise<void> {
    console.log('[Orchestrator] Learning weights updated');

    // Get all active handoffs
    const activeHandoffs = this.getActiveHandoffs();

    // Re-analyze if weights changed significantly
    for (const handoff of activeHandoffs) {
      await this.handleEvent({
        type: 'weights.updated',
        patientId: handoff.patientId
      });
    }
  }
}

export const workflowOrchestrator = new WorkflowOrchestrator();
