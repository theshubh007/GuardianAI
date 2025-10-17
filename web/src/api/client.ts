const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export interface LabResult {
  name: string;
  value: number;
  unit: string;
  flag: string;
}

export interface Feedback {
  patientId: string;
  alertId: string;
  useful: boolean;
  ack_ms: number;
}

export interface StreamEvent {
  type: string;
  patientId?: string;
  message: string;
  data?: any;
  ts: string;
}

export const apiClient = {
  async startHandoff(patientId: string): Promise<void> {
    const response = await fetch(`${API_URL}/events/handoff.start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        patientId,
        by: 'nurse.user',
        ts: new Date().toISOString(),
      }),
    });

    if (!response.ok) {
      throw new Error('Failed to start handoff');
    }
  },

  async simulateLabResult(patientId: string, lab: LabResult): Promise<void> {
    const response = await fetch(`${API_URL}/events/lab.result`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        patientId,
        ...lab,
        ts: new Date().toISOString(),
      }),
    });

    if (!response.ok) {
      throw new Error('Failed to simulate lab result');
    }
  },

  async submitFeedback(feedback: Feedback): Promise<void> {
    const response = await fetch(`${API_URL}/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(feedback),
    });

    if (!response.ok) {
      throw new Error('Failed to submit feedback');
    }
  },

  connectStream(onEvent: (event: StreamEvent) => void): EventSource {
    const eventSource = new EventSource(`${API_URL}/stream`);

    eventSource.onmessage = (e) => {
      try {
        const event = JSON.parse(e.data) as StreamEvent;
        onEvent(event);
      } catch (error) {
        console.error('Failed to parse stream event:', error);
      }
    };

    eventSource.onerror = (error) => {
      console.error('Stream connection error:', error);
    };

    return eventSource;
  },
};
