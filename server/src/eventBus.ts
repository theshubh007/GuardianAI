import { EventEmitter } from 'events';

export type EventType =
  | 'handoff_started'
  | 'lab_arrived'
  | 'agent_running'
  | 'decision_made'
  | 'alert_sent'
  | 'ack_received'
  | 'kb_updated'
  | 'weights_updated';

export interface EventPayload {
  type: EventType;
  patientId?: string;
  message: string;
  data?: any;
  ts: string;
}

class EventBus extends EventEmitter {
  constructor() {
    super();
    this.setMaxListeners(100); // Allow many SSE connections
  }

  publish(event: EventPayload): void {
    this.emit('event', event);
    console.log(`[EventBus] ${event.type}: ${event.message}`);
  }

  subscribe(handler: (event: EventPayload) => void): void {
    this.on('event', handler);
  }

  unsubscribe(handler: (event: EventPayload) => void): void {
    this.off('event', handler);
  }
}

export const eventBus = new EventBus();
