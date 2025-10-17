import { Response } from 'express';
import { eventBus, EventPayload } from './eventBus.js';

interface Client {
  id: string;
  res: Response;
}

class StreamManager {
  private clients: Map<string, Client> = new Map();

  constructor() {
    // Subscribe to EventBus
    eventBus.subscribe(this.handleEvent.bind(this));
  }

  addClient(clientId: string, res: Response): void {
    // Set SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no'); // Disable nginx buffering

    this.clients.set(clientId, { id: clientId, res });

    // Send initial connection message
    this.sendToClient(clientId, {
      type: 'handoff_started',
      message: 'Connected to Guardian-Lite stream',
      ts: new Date().toISOString()
    });

    // Handle client disconnect
    res.on('close', () => {
      this.removeClient(clientId);
    });

    console.log(`[StreamManager] Client connected: ${clientId} (total: ${this.clients.size})`);
  }

  removeClient(clientId: string): void {
    this.clients.delete(clientId);
    console.log(`[StreamManager] Client disconnected: ${clientId} (total: ${this.clients.size})`);
  }

  broadcast(event: EventPayload): void {
    const data = JSON.stringify(event);

    for (const [clientId, client] of this.clients.entries()) {
      try {
        client.res.write(`data: ${data}\n\n`);
      } catch (error) {
        console.error(`[StreamManager] Error sending to client ${clientId}:`, error);
        this.removeClient(clientId);
      }
    }
  }

  private sendToClient(clientId: string, event: EventPayload): void {
    const client = this.clients.get(clientId);
    if (client) {
      const data = JSON.stringify(event);
      try {
        client.res.write(`data: ${data}\n\n`);
      } catch (error) {
        console.error(`[StreamManager] Error sending to client ${clientId}:`, error);
        this.removeClient(clientId);
      }
    }
  }

  private handleEvent(event: EventPayload): void {
    this.broadcast(event);
  }

  getClientCount(): number {
    return this.clients.size;
  }
}

export const streamManager = new StreamManager();
