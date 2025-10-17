// Simplified Stack AI client - single workflow for all scenarios

import { Weights } from './learningLoop.js';
import { LabResult } from './types.js';

export interface DecisionPackage {
  patientId: string;
  ipass: string;
  gaps: Gap[];
  decision: 'PROCEED' | 'HOLD';
  confidence: number;
  citations: Citation[];
  action_package: ActionPackage;
}

export interface Gap {
  type: string;
  priority: 'CRITICAL' | 'IMPORTANT' | 'ROUTINE';
  description?: string;
}

export interface Citation {
  title: string;
  source_url: string;
  excerpt?: string;
}

export interface ActionPackage {
  severity: string;
  alert_text: string;
  timer_seconds: number;
}

interface WorkflowInput {
  patientId: string;
  scenario: 'handoff_start' | 'lab_result' | 'safety_check';
  patient: any;
  weights: Weights;
  urgentFinding?: {
    type: string;
    name: string;
    value: number;
    flag: string;
  };
}

class SimpleStackAIClient {
  private apiKey: string;
  private workflowId: string;
  private baseUrl: string;
  private timeout: number = 30000; // 30 seconds

  constructor() {
    this.apiKey = process.env.STACKAI_API_KEY || '';
    this.workflowId = process.env.STACKAI_WORKFLOW_ID || '';
    this.baseUrl = process.env.STACKAI_BASE_URL || 'https://www.stack-ai.com/api/v1';
  }

  async triggerWorkflow(
    patientId: string,
    scenario: 'handoff_start' | 'lab_result' | 'safety_check',
    patientData: any,
    weights: Weights,
    urgentLab?: LabResult
  ): Promise<DecisionPackage> {
    console.log(`[SimpleStackAI] Triggering workflow for ${patientId}, scenario: ${scenario}`);

    // Prepare input
    const input = this.prepareInput(patientId, scenario, patientData, weights, urgentLab);

    // Set timeout
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('WORKFLOW_TIMEOUT')), this.timeout);
    });

    try {
      const workflowPromise = this.executeWorkflow(input);
      return await Promise.race([workflowPromise, timeoutPromise]);
    } catch (error) {
      if (error instanceof Error && error.message === 'WORKFLOW_TIMEOUT') {
        console.error(`[SimpleStackAI] Timeout for ${patientId}`);
        throw error;
      }
      throw error;
    }
  }

  private prepareInput(
    patientId: string,
    scenario: 'handoff_start' | 'lab_result' | 'safety_check',
    patientData: any,
    weights: Weights,
    urgentLab?: LabResult
  ): WorkflowInput {
    const input: WorkflowInput = {
      patientId,
      scenario,
      patient: patientData,
      weights
    };

    // Add urgent finding if present
    if (urgentLab && urgentLab.flag === 'critical') {
      input.urgentFinding = {
        type: 'lab',
        name: urgentLab.name,
        value: urgentLab.value,
        flag: urgentLab.flag
      };
    }

    return input;
  }

  private async executeWorkflow(input: WorkflowInput): Promise<DecisionPackage> {
    // Check if configured
    if (!this.isConfigured()) {
      console.warn('[SimpleStackAI] Not configured - using mock data');
      return this.generateMockDecision(input);
    }

    try {
      // Format input as JSON string for Stack AI "User Message" input
      const userMessage = JSON.stringify(input, null, 2);

      // Trigger Stack AI workflow
      const response = await fetch(`${this.baseUrl}/workflows/${this.workflowId}/run`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          inputs: {
            'User Message': userMessage
          }
        })
      });

      if (!response.ok) {
        throw new Error(`Stack AI API error: ${response.status} ${response.statusText}`);
      }

      const result = await response.json();
      const runId = result.run_id;

      // Poll for result
      const decision = await this.pollForResult(runId);

      console.log(`[SimpleStackAI] Workflow completed for ${input.patientId}`);
      return decision;

    } catch (error) {
      console.error('[SimpleStackAI] Error executing workflow:', error);
      // Fallback to mock data on error
      return this.generateMockDecision(input);
    }
  }

  private async pollForResult(runId: string): Promise<DecisionPackage> {
    const maxAttempts = 30; // 30 attempts
    const pollInterval = 1000; // 1 second

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      await new Promise(resolve => setTimeout(resolve, pollInterval));

      const response = await fetch(`${this.baseUrl}/workflows/${this.workflowId}/runs/${runId}`, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`
        }
      });

      if (!response.ok) {
        throw new Error(`Stack AI polling error: ${response.status}`);
      }

      const result = await response.json();

      if (result.status === 'completed') {
        // Parse the output JSON
        const output = result.outputs?.Output || result.outputs?.['AI Assistant'];
        return JSON.parse(output);
      }

      if (result.status === 'failed') {
        throw new Error('Stack AI workflow failed');
      }

      // Continue polling if status is 'running' or 'pending'
    }

    throw new Error('WORKFLOW_TIMEOUT');
  }

  private generateMockDecision(input: WorkflowInput): DecisionPackage {
    const { patientId, scenario, urgentFinding } = input;

    // Generate different responses based on scenario
    if (scenario === 'lab_result' && urgentFinding) {
      return {
        patientId,
        ipass: `🚨 URGENT UPDATE: ${urgentFinding.name} = ${urgentFinding.value} (${urgentFinding.flag})\n\nILLNESS SEVERITY: Elevated due to critical lab finding.\n\nPATIENT SUMMARY: Requires immediate attention.\n\nACTION LIST:\n1. Notify attending physician immediately\n2. Repeat labs in 2 hours\n3. Monitor closely\n\nSITUATION AWARENESS: Patient at increased risk.\n\nCONTINGENCY PLANNING: If values worsen, consider ICU transfer.`,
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
          timer_seconds: 180
        }
      };
    }

    // Standard handoff
    return {
      patientId,
      ipass: `ILLNESS SEVERITY: Patient scheduled for surgery with multiple comorbidities.\n\nPATIENT SUMMARY: ${patientId} requires preoperative assessment.\n\nACTION LIST:\n1. Verify allergies\n2. Review pending labs\n3. Confirm code status\n\nSITUATION AWARENESS: Critical gaps identified in documentation.\n\nCONTINGENCY PLANNING: Hold procedure if critical items not resolved.`,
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
    return !!this.apiKey && !!this.workflowId;
  }
}

export const simpleStackAIClient = new SimpleStackAIClient();
