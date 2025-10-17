import dotenv from 'dotenv';
import { Weights } from './learningLoop.js';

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

class StackAIClientMock {
  async triggerWorkflow(patientId: string, weights: Weights): Promise<DecisionPackage> {
    console.log(`[StackAI-Mock] Generating realistic response for ${patientId}`);

    // Simulate API delay (2-4 seconds)
    await new Promise(resolve => setTimeout(resolve, 2000 + Math.random() * 2000));

    // Get patient data
    const patientStore = (await import('./patientStore.js')).patientStore;
    const patient = patientStore.get(patientId);

    if (!patient) {
      throw new Error(`Patient ${patientId} not found`);
    }

    const decisionPackage = this.generateRealisticDecision(patient, weights);
    console.log(`[StackAI-Mock] Decision: ${decisionPackage.decision}, Gaps: ${decisionPackage.gaps.length}`);

    return decisionPackage;
  }

  private generateRealisticDecision(patient: any, weights: Weights): DecisionPackage {
    const { patientId, demographics, vitals, meds, orders, allergies, history } = patient;

    const hasAllergies = allergies && allergies.length > 0;
    const hasSurgery = orders.some((o: any) => o.type === 'surgery');
    const age = demographics.age;
    const hasMultipleMeds = meds.length >= 3;

    const gaps: Gap[] = [];

    if (!hasAllergies && hasSurgery) {
      gaps.push({
        type: 'allergy_missing',
        priority: 'CRITICAL',
        description: `No allergies documented for ${demographics.name} scheduled for ${orders.find((o: any) => o.type === 'surgery')?.description}`
      });
    }

    if (hasMultipleMeds && age > 65) {
      gaps.push({
        type: 'pending_labs',
        priority: 'IMPORTANT',
        description: 'Recent lab work needed for elderly patient on multiple medications'
      });
    }

    if (hasSurgery) {
      gaps.push({
        type: 'code_status_outdated',
        priority: 'ROUTINE',
        description: 'Code status documentation should be updated before surgery'
      });
    }

    const surgeryOrder = orders.find((o: any) => o.type === 'surgery');
    const ipass = {
      illness_severity: age > 65 ? 'Moderate; requires close monitoring due to age and comorbidities' : 'Stable with scheduled procedure',
      patient_summary: `${demographics.name}, ${age} years old, ${demographics.gender}. ${history}. Currently on ${meds.length} medication(s).`,
      action_list: `Continue current medications: ${meds.map((m: any) => `${m.name} ${m.dose} ${m.route} ${m.frequency}`).join(', ')}. ${surgeryOrder ? `Prepare for ${surgeryOrder.description} scheduled for ${new Date(surgeryOrder.scheduled).toLocaleDateString()}.` : ''}`,
      situation_awareness: `Monitor vital signs: BP ${vitals.bp}, HR ${vitals.hr}, SpO2 ${vitals.spo2}%. ${hasAllergies ? `Known allergies: ${allergies.map((a: any) => a.allergen).join(', ')}.` : 'No documented allergies - verify with patient.'}`,
      contingency_planning: gaps.length > 0 ? 'Address critical gaps before proceeding with scheduled procedures.' : 'Standard monitoring protocols apply.'
    };

    const hasCriticalGaps = gaps.some(g => g.priority === 'CRITICAL');
    const decision = hasCriticalGaps ? 'HOLD' : 'PROCEED';
    const confidence = hasCriticalGaps ? 0.92 : 0.88;

    const citations: Citation[] = [];
    if (gaps.some(g => g.type === 'allergy_missing')) {
      citations.push({
        title: 'Preoperative Checklist and Safety Protocol',
        source_url: 'https://example-hospital.org/policies/pre-op-checklist',
        excerpt: 'All known allergies MUST be documented in the patient chart before anesthesia administration.'
      });
    }

    const criticalGaps = gaps.filter(g => g.priority === 'CRITICAL');
    const action_package = {
      severity: criticalGaps.length > 0 ? 'critical' : gaps.length > 0 ? 'warning' : 'info',
      alert_text: criticalGaps.length > 0
        ? `CRITICAL: ${criticalGaps.map(g => g.description).join('. ')} Verify immediately per protocol.`
        : gaps.length > 0
          ? `${gaps.length} item(s) require attention before procedure.`
          : 'Handoff ready to proceed. All documentation complete.',
      timer_seconds: criticalGaps.length > 0 ? 300 : gaps.length > 0 ? 600 : 1800
    };

    return {
      patientId,
      ipass: `ILLNESS SEVERITY: ${ipass.illness_severity}\n\nPATIENT SUMMARY: ${ipass.patient_summary}\n\nACTION LIST: ${ipass.action_list}\n\nSITUATION AWARENESS: ${ipass.situation_awareness}\n\nCONTINGENCY PLANNING: ${ipass.contingency_planning}`,
      gaps,
      decision,
      confidence,
      citations,
      action_package
    };
  }

  isConfigured(): boolean {
    return true;
  }
}

export const stackaiClient = new StackAIClientMock();
