import dotenv from 'dotenv';
import { Weights } from './learningLoop.js';

// Ensure .env is loaded
dotenv.config();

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

class StackAIClient {
  constructor() { }

  private get apiKey(): string {
    // This is the Bearer token from Stack AI
    return process.env.STACKAI_API_KEY || '';
  }

  private get workflowId(): string {
    return process.env.STACKAI_WORKFLOW_ID || '';
  }

  private get projectId(): string {
    // Extract from the API URL: /run/{project_id}/{workflow_id}
    return process.env.STACKAI_PROJECT_ID || 'ceed4b59-d562-4bb8-9ead-31ed22b8b55f';
  }

  private getApiUrl(): string {
    // Stack AI format: https://api.stack-ai.com/inference/v0/run/{project_id}/{workflow_id}
    return `https://api.stack-ai.com/inference/v0/run/${this.projectId}/${this.workflowId}`;
  }

  async triggerWorkflow(patientId: string, weights: Weights): Promise<DecisionPackage> {
    console.log(`[StackAI] Triggering workflow for ${patientId} with weights:`, weights);

    // Set 30-second timeout
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('StackAI workflow timeout after 30 seconds')), 30000);
    });

    try {
      const workflowPromise = this.executeWorkflow(patientId, weights);
      return await Promise.race([workflowPromise, timeoutPromise]);
    } catch (error) {
      if (error instanceof Error && error.message.includes('timeout')) {
        console.error(`[StackAI] Timeout for ${patientId}`);
        throw new Error('WORKFLOW_TIMEOUT');
      }
      throw error;
    }
  }

  private async executeWorkflow(patientId: string, weights: Weights): Promise<DecisionPackage> {
    try {
      // Get patient data and policies from the controller
      const patientStore = (await import('./patientStore.js')).patientStore;
      const knowledgeStore = (await import('./knowledgeStore.js')).knowledgeStore;

      const patient = patientStore.get(patientId);
      if (!patient) {
        console.error(`[StackAI] Patient ${patientId} not found in store`);
        throw new Error(`Patient ${patientId} not found`);
      }

      const policies = knowledgeStore.search('preoperative allergy verification critical lab');
      console.log(`[StackAI] Found ${policies.length} policies for ${patientId}`);

      // Build the input payload for Stack AI
      const input = {
        patientId,
        patient,
        weights,
        policies
      };

      const apiUrl = this.getApiUrl();
      console.log(`[StackAI] Calling workflow for ${patientId}`);
      console.log(`[StackAI] API URL: ${apiUrl}`);
      console.log(`[StackAI] API Key configured: ${this.apiKey ? 'Yes' : 'No'}`);

      // Stack AI expects the input in a specific format
      // The input node name is "Text Input" or "User Message"
      const payload = {
        "user_id": patientId,
        "in-0": JSON.stringify(input)  // "in-0" is the default input field name
      };

      console.log(`[StackAI] Payload:`, JSON.stringify(payload, null, 2));

      // Call Stack AI API
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      console.log(`[StackAI] Response status: ${response.status} ${response.statusText}`);

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`[StackAI] API error response:`, errorText);
        throw new Error(`Stack AI API error: ${response.status} ${response.statusText} - ${errorText}`);
      }

      const result = await response.json();
      console.log(`[StackAI] Workflow response:`, JSON.stringify(result, null, 2));

      // Parse the output
      // Stack AI inference API returns: { "outputs": { "out-0": "..." } }
      let decisionPackage: DecisionPackage;
      try {
        let outputText: string;

        // Handle different response formats
        if (result.outputs && typeof result.outputs === 'object') {
          // Format: { "outputs": { "out-0": "..." } }
          if (result.outputs['out-0']) {
            outputText = result.outputs['out-0'];
            console.log(`[StackAI] Extracted output from outputs['out-0']`);
          } else if (Array.isArray(result.outputs) && result.outputs.length > 0) {
            // Format: { "outputs": [ { "output": "..." } ] }
            outputText = result.outputs[0].output;
            console.log(`[StackAI] Extracted output from outputs array`);
          } else {
            // Try first key in outputs object
            const firstKey = Object.keys(result.outputs)[0];
            outputText = result.outputs[firstKey];
            console.log(`[StackAI] Extracted output from outputs['${firstKey}']`);
          }
        } else if (result.output) {
          // Format: { "output": "..." }
          outputText = result.output;
          console.log(`[StackAI] Using direct output field`);
        } else if (typeof result === 'string') {
          // Format: direct string
          outputText = result;
          console.log(`[StackAI] Using result as string`);
        } else {
          console.error(`[StackAI] Unexpected response format:`, result);
          throw new Error('Unexpected Stack AI response format - no output field found');
        }

        // Parse the JSON output from the AI
        if (typeof outputText === 'string') {
          // Remove markdown code blocks if present
          let cleanedOutput = outputText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

          // Remove any BOM or invisible characters
          cleanedOutput = cleanedOutput.replace(/^\uFEFF/, '').replace(/^\s+/, '');

          // Log first few characters for debugging
          console.log(`[StackAI] First 50 chars:`, cleanedOutput.substring(0, 50));
          console.log(`[StackAI] Char codes at start:`, cleanedOutput.substring(0, 5).split('').map(c => c.charCodeAt(0)));

          decisionPackage = JSON.parse(cleanedOutput);
        } else {
          decisionPackage = outputText as any;
        }

        console.log(`[StackAI] Successfully parsed decision package for ${patientId}`);
        console.log(`[StackAI] Decision: ${decisionPackage.decision}, Gaps: ${decisionPackage.gaps.length}`);
      } catch (error) {
        console.error(`[StackAI] Failed to parse output:`, error);
        console.error(`[StackAI] Raw result:`, result);
        throw new Error('Failed to parse Stack AI workflow output');
      }

      console.log(`[StackAI] Workflow completed for ${patientId}`);
      return decisionPackage;
    } catch (error) {
      console.error(`[StackAI] Error in executeWorkflow for ${patientId}:`, error);
      throw error;
    }
  }

  private async pollWorkflowResult(runId: string, patientId: string): Promise<DecisionPackage> {
    const maxAttempts = 30; // 30 attempts
    const pollInterval = 1000; // 1 second

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      await new Promise(resolve => setTimeout(resolve, pollInterval));

      try {
        const response = await fetch(`https://www.stack-ai.com/api/v1/workflows/runs/${runId}`, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json'
          }
        });

        if (!response.ok) {
          console.error(`[StackAI] Poll error: ${response.status}`);
          continue;
        }

        const result = await response.json();
        console.log(`[StackAI] Poll attempt ${attempt + 1}: status = ${result.status}`);

        if (result.status === 'completed') {
          console.log(`[StackAI] Workflow completed, parsing output`);

          let decisionPackage: DecisionPackage;
          if (typeof result.output === 'string') {
            decisionPackage = JSON.parse(result.output);
          } else if (result.output && typeof result.output === 'object') {
            decisionPackage = result.output;
          } else {
            throw new Error('No output in completed workflow');
          }

          return decisionPackage;
        } else if (result.status === 'failed') {
          throw new Error(`Workflow failed: ${result.error || 'Unknown error'}`);
        }
      } catch (error) {
        console.error(`[StackAI] Poll attempt ${attempt + 1} error:`, error);
        if (attempt === maxAttempts - 1) {
          throw error;
        }
      }
    }

    throw new Error('Workflow polling timeout - max attempts reached');
  }

  isConfigured(): boolean {
    return !!this.apiKey && !!this.workflowId;
  }
}

export const stackaiClient = new StackAIClient();
