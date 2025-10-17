// Conditional routing logic based on severity and confidence

import { Gap, Action } from './types.js';
import { eventBus } from './eventBus.js';

class ConditionalRouter {
  async routeBasedOnSeverity(
    patientId: string,
    gaps: Gap[],
    decision: string
  ): Promise<Action[]> {
    const actions: Action[] = [];

    // Critical gaps require immediate action
    const criticalGaps = gaps.filter(g => g.priority === 'CRITICAL');
    if (criticalGaps.length > 0) {
      actions.push({
        type: 'alert',
        severity: 'critical',
        timer: 300 // 5 minutes
      });

      console.log(`[ConditionalRouter] ${criticalGaps.length} critical gaps found for ${patientId}`);

      // If decision is HOLD, escalate
      if (decision === 'HOLD') {
        actions.push({
          type: 'escalate',
          to: 'supervisor',
          reason: 'Policy violation with critical gaps'
        });

        eventBus.publish({
          type: 'alert_sent',
          patientId,
          message: `🚨 ESCALATION REQUIRED: Policy violation with ${criticalGaps.length} critical gaps`,
          data: { escalated: true, criticalGaps },
          ts: new Date().toISOString()
        });
      }
    }

    // Important gaps get warnings
    const importantGaps = gaps.filter(g => g.priority === 'IMPORTANT');
    if (importantGaps.length > 0 && criticalGaps.length === 0) {
      actions.push({
        type: 'alert',
        severity: 'warning',
        timer: 600 // 10 minutes
      });

      console.log(`[ConditionalRouter] ${importantGaps.length} important gaps found for ${patientId}`);
    }

    // Routine gaps just log
    const routineGaps = gaps.filter(g => g.priority === 'ROUTINE');
    if (routineGaps.length > 0 && criticalGaps.length === 0 && importantGaps.length === 0) {
      actions.push({
        type: 'log',
        message: `${routineGaps.length} routine items to address`
      });

      console.log(`[ConditionalRouter] ${routineGaps.length} routine gaps found for ${patientId}`);
    }

    return actions;
  }

  async routeBasedOnConfidence(
    patientId: string,
    confidence: number,
    decision: string
  ): Promise<Action[]> {
    const actions: Action[] = [];

    if (confidence < 0.70) {
      // Low confidence - require human review
      actions.push({
        type: 'human_review_required',
        reason: 'AI confidence below threshold',
        confidence
      });

      eventBus.publish({
        type: 'alert_sent',
        patientId,
        message: `⚠️ HUMAN REVIEW REQUIRED: AI confidence ${(confidence * 100).toFixed(0)}% (below 70% threshold)`,
        data: { confidence, decision, requiresReview: true },
        ts: new Date().toISOString()
      });

      console.log(`[ConditionalRouter] Low confidence (${confidence}) for ${patientId} - human review required`);
    } else if (confidence < 0.85) {
      // Moderate confidence - flag for review
      actions.push({
        type: 'flag_for_review',
        reason: 'Moderate AI confidence',
        confidence
      });

      console.log(`[ConditionalRouter] Moderate confidence (${confidence}) for ${patientId} - flagged for review`);
    }

    return actions;
  }

  async determineNextActions(
    patientId: string,
    gaps: Gap[],
    decision: string,
    confidence: number
  ): Promise<Action[]> {
    const severityActions = await this.routeBasedOnSeverity(patientId, gaps, decision);
    const confidenceActions = await this.routeBasedOnConfidence(patientId, confidence, decision);

    return [...severityActions, ...confidenceActions];
  }
}

export const conditionalRouter = new ConditionalRouter();
