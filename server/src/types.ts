// Shared types for the orchestration system

export interface HandoffState {
  patientId: string;
  status: 'idle' | 'in_progress' | 'critical' | 'completed';
  currentWorkflowRun?: string;
  lastDecision?: DecisionPackage;
  gaps: Gap[];
  alertTimer?: NodeJS.Timeout;
  retryCount: number;
  lastUpdated: string;
}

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

export interface LabResult {
  name: string;
  value: number;
  unit: string;
  flag: string;
  timestamp: string;
}

export interface OrchestratorEvent {
  type: 'handoff.start' | 'lab.result' | 'lab.result.critical' | 'kb.updated' | 'safety_check_required' | 'weights.updated';
  patientId: string;
  by?: string;
  ts?: string;
  lab?: LabResult;
  policyId?: string;
}

export interface Action {
  type: 'alert' | 'escalate' | 'log' | 'human_review_required' | 'flag_for_review';
  severity?: string;
  timer?: number;
  to?: string;
  reason?: string;
  message?: string;
  confidence?: number;
}

export const WORKFLOW_IDS = {
  STANDARD_HANDOFF: 'standard_handoff',
  URGENT_ASSESSMENT: 'urgent_assessment',
  SAFETY_VERIFICATION: 'safety_verification'
} as const;

export type WorkflowType = typeof WORKFLOW_IDS[keyof typeof WORKFLOW_IDS];
