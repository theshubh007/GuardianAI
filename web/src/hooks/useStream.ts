import { useEffect, useState, useCallback } from 'react';
import { apiClient, StreamEvent } from '../api/client';

export function useStream() {
  const [events, setEvents] = useState<StreamEvent[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [reconnectAttempt, setReconnectAttempt] = useState(0);

  const connect = useCallback(() => {
    console.log('[useStream] Connecting to event stream...');

    const eventSource = apiClient.connectStream((event) => {
      setEvents((prev) => [...prev, event]);
      setIsConnected(true);
      setReconnectAttempt(0);
    });

    eventSource.onopen = () => {
      console.log('[useStream] Connected');
      setIsConnected(true);
      setReconnectAttempt(0);
    };

    eventSource.onerror = () => {
      console.error('[useStream] Connection error');
      setIsConnected(false);
      eventSource.close();

      // Exponential backoff reconnection
      const delay = Math.min(1000 * Math.pow(2, reconnectAttempt), 30000);
      console.log(`[useStream] Reconnecting in ${delay}ms...`);

      setTimeout(() => {
        setReconnectAttempt((prev) => prev + 1);
        connect();
      }, delay);
    };

    return eventSource;
  }, [reconnectAttempt]);

  useEffect(() => {
    const eventSource = connect();

    return () => {
      console.log('[useStream] Disconnecting');
      eventSource.close();
    };
  }, [connect]);

  return { events, isConnected };
}
