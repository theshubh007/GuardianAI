// State management for handoff tracking

import { HandoffState } from './types.js';

class StateManager {
  private states: Map<string, HandoffState> = new Map();

  getState(patientId: string): HandoffState {
    if (!this.states.has(patientId)) {
      this.states.set(patientId, {
        patientId,
        status: 'idle',
        gaps: [],
        retryCount: 0,
        lastUpdated: new Date().toISOString()
      });
    }
    return this.states.get(patientId)!;
  }

  updateState(patientId: string, updates: Partial<HandoffState>): void {
    const state = this.getState(patientId);
    Object.assign(state, updates, { lastUpdated: new Date().toISOString() });
    console.log(`[StateManager] Updated state for ${patientId}:`, {
      status: state.status,
      gapCount: state.gaps.length,
      retryCount: state.retryCount
    });
  }

  clearState(patientId: string): void {
    const state = this.states.get(patientId);
    if (state?.alertTimer) {
      clearTimeout(state.alertTimer);
    }
    this.states.delete(patientId);
    console.log(`[StateManager] Cleared state for ${patientId}`);
  }

  getAllActiveHandoffs(): HandoffState[] {
    return Array.from(this.states.values()).filter(
      state => state.status === 'in_progress' || state.status === 'critical'
    );
  }

  getStateSnapshot(patientId: string): Partial<HandoffState> {
    const state = this.getState(patientId);
    return {
      patientId: state.patientId,
      status: state.status,
      gaps: state.gaps,
      lastDecision: state.lastDecision,
      lastUpdated: state.lastUpdated
    };
  }

  hasActiveHandoff(patientId: string): boolean {
    const state = this.states.get(patientId);
    return state?.status === 'in_progress' || state?.status === 'critical';
  }
}

export const stateManager = new StateManager();
