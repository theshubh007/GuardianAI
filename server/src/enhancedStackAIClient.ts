// Enhanced StackAI client with support for multiple workflows

import { DecisionPackage, WorkflowType, WORKFLOW_IDS, LabResult } from './types.js';
import { Weights } from './learningLoop.js';

interface WorkflowInput {
  patientId: string;
  weights: Weights;
  urgentFinding?: {
    type: string;
    name: string;
    value: number;
    flag: string;
  };
  existingGaps?: Array<{
    type: string;
    priority: string;
    description?: string;
  }>;
  policyId?: string;
}

class EnhancedStackAIClient {
  private apiKey: string;
  private workflowIds: Record<WorkflowType, string>;
  private baseUrl: string;

  constructor() {
    this.apiKey = process.env.STACKAI_API_KEY || '';
    this.baseUrl = 'https://api.stack-ai.com/v1';

    // Multiple workflow IDs for different scenarios
    this.workflowIds = {
      [WORKFLOW_IDS.STANDARD_HANDOFF]: process.env.STACKAI_WORKFLOW_STANDARD || '',
      [WORKFLOW_IDS.URGENT_ASSESSMENT]: process.env.STACKAI_WORKFLOW_URGENT || '',
      [WORKFLOW_IDS.SAFETY_VERIFICATION]: process.env.STACKAI_WORKFLOW_SAFETY || ''
    };
  }

  async triggerWorkflow(
    workflowType: WorkflowType,
    patientId: string,
    weights: Weights,
    options?: {
      urgentLab?: LabResult;
      existingGaps?: any[];
      policyId?: string;
    }
  ): Promise<DecisionPackage> {
    console.log(`[EnhancedStackAI] Triggering ${workflowType} workflow for ${patientId}`);

    const input = this.prepareInput(workflowType, patientId, weights, options);

    // Set timeout based on workflow type
    const timeout = this.getTimeout(workflowType);
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('WORKFLOW_TIMEOUT')), timeout);
    });

    try {
      const workflowPromise = this.executeWorkflow(workflowType, input);
      return await Promise.race([workflowPromise, timeoutPromise]);
    } catch (error) {
      if (error instanceof Error && error.message === 'WORKFLOW_TIMEOUT') {
        console.error(`[EnhancedStackAI] Timeout for ${workflowType} workflow (${patientId})`);
        throw error;
      }
      throw error;
    }
  }

  private prepareInput(
    workflowType: WorkflowType,
    patientId: string,
    weights: Weights,
    options?: {
      urgentLab?: LabResult;
      existingGaps?: any[];
      policyId?: string;
    }
  ): WorkflowInput {
    const input: WorkflowInput = {
      patientId,
      weights
    };

    // Add workflow-specific inputs
    if (workflowType === WORKFLOW_IDS.URGENT_ASSESSMENT && options?.urgentLab) {
      input.urgentFinding = {
        type: 'lab',
        name: options.urgentLab.name,
        value: options.urgentLab.value,
        flag: options.urgentLab.flag
      };
    }

    if (workflowType === WORKFLOW_IDS.SAFETY_VERIFICATION) {
      input.existingGaps = options?.existingGaps;
      input.policyId = options?.policyId;
    }

    return input;
  }

  private getTimeout(workflowType: WorkflowType): number {
    // Different timeouts for different workflow types
    switch (workflowType) {
      case WORKFLOW_IDS.STANDARD_HANDOFF:
        return 30000; // 30 seconds
      case WORKFLOW_IDS.URGENT_ASSESSMENT:
        return 20000; // 20 seconds (faster)
      case WORKFLOW_IDS.SAFETY_VERIFICATION:
        return 15000; // 15 seconds (fastest)
      default:
        return 30000;
    }
  }

  private async executeWorkflow(
    workflowType: WorkflowType,
    input: WorkflowInput
  ): Promise<DecisionPackage> {
    // TODO: Replace with actual StackAI API calls
    // For now, return mock data based on workflow type

    const baseDelay = this.getSimulatedDelay(workflowType);
    await new Promise(resolve => setTimeout(resolve, baseDelay));

    return this.generateMockDecision(workflowType, input);
  }

  private getSimulatedDelay(workflowType: WorkflowType): number {
    switch (workflowType) {
      case WORKFLOW_IDS.STANDARD_HANDOFF:
        return 2000; // 2 seconds
      case WORKFLOW_IDS.URGENT_ASSESSMENT:
        return 1000; // 1 second (faster)
      case WORKFLOW_IDS.SAFETY_VERIFICATION:
        return 800; // 0.8 seconds (fastest)
      default:
        return 2000;
    }
  }

  private generateMockDecision(
    workflowType: WorkflowType,
    input: WorkflowInput
  ): DecisionPackage {
    const { patientId, urgentFinding } = input;

    // Generate different responses based on workflow type
    if (workflowType === WORKFLOW_IDS.URGENT_ASSESSMENT && urgentFinding) {
      return {
        patientId,
        ipass: `URGENT UPDATE: ${urgentFinding.name} = ${urgentFinding.value} (${urgentFinding.flag})\n\nILLNESS SEVERITY: Elevated due to critical lab finding.\n\nPATIENT SUMMARY: Requires immediate attention.\n\nACTION LIST: 1) Notify attending physician 2) Repeat labs in 2 hours 3) Monitor closely\n\nSITUATION AWARENESS: Patient at increased risk.\n\nCONTINGENCY PLANNING: If values worsen, consider ICU transfer.`,
        gaps: [
          {
            type: 'pending_labs',
            priority: 'CRITICAL',
            description: `${urgentFinding.name} critically ${urgentFinding.flag} - requires immediate action`
          }
        ],
        decision: 'HOLD',
        confidence: 0.95,
        citations: [
          {
            title: 'Critical Lab Value Response Protocol',
            source_url: 'https://example-hospital.org/policies/critical-labs',
            excerpt: 'Critical lab values must be communicated to the attending physician within 15 minutes'
          }
        ],
        action_package: {
          severity: 'critical',
          alert_text: `🚨 URGENT: ${urgentFinding.name} critically ${urgentFinding.flag}. Notify attending immediately.`,
          timer_seconds: 180 // 3 minutes for urgent
        }
      };
    }

    if (workflowType === WORKFLOW_IDS.SAFETY_VERIFICATION) {
      return {
        patientId,
        ipass: 'Safety verification completed against updated policies.',
        gaps: input.existingGaps || [],
        decision: 'PROCEED',
        confidence: 0.88,
        citations: [
          {
            title: 'Updated Preoperative Checklist Policy',
            source_url: 'https://example-hospital.org/policies/pre-op-checklist-v2',
            excerpt: 'Policy updated: Allergy verification now requires dual confirmation'
          }
        ],
        action_package: {
          severity: 'info',
          alert_text: 'Policy verification complete. Updated requirements identified.',
          timer_seconds: 600
        }
      };
    }

    // Standard handoff workflow
    return {
      patientId,
      ipass: `ILLNESS SEVERITY: Patient scheduled for surgery with multiple comorbidities.\n\nPATIENT SUMMARY: ${patientId} requires preoperative assessment.\n\nACTION LIST: Verify allergies, review pending labs, confirm code status.\n\nSITUATION AWARENESS: Critical gaps identified in documentation.\n\nCONTINGENCY PLANNING: Hold procedure if critical items not resolved.`,
      gaps: [
        {
          type: 'allergy_missing',
          priority: 'CRITICAL',
          description: 'Allergy documentation incomplete'
        },
        {
          type: 'pending_labs',
          priority: 'IMPORTANT',
          description: 'Lab results pending review'
        },
        {
          type: 'code_status_outdated',
          priority: 'ROUTINE',
          description: 'Code status not documented within 24 hours'
        }
      ],
      decision: 'PROCEED',
      confidence: 0.85,
      citations: [
        {
          title: 'Preoperative Checklist and Safety Protocol',
          source_url: 'https://example-hospital.org/policies/pre-op-checklist',
          excerpt: 'All known allergies MUST be documented in the patient chart before anesthesia'
        }
      ],
      action_package: {
        severity: 'critical',
        alert_text: 'Critical gaps identified: Allergy documentation incomplete.',
        timer_seconds: 300
      }
    };
  }

  isConfigured(): boolean {
    return !!this.apiKey && Object.values(this.workflowIds).some(id => !!id);
  }

  getConfiguredWorkflows(): WorkflowType[] {
    return Object.entries(this.workflowIds)
      .filter(([_, id]) => !!id)
      .map(([type, _]) => type as WorkflowType);
  }
}

export const enhancedStackAIClient = new EnhancedStackAIClient();
