import { useEffect, useRef } from 'react';
import { StreamEvent } from '../api/client';

interface LiveFeedProps {
  events: StreamEvent[];
}

export function LiveFeed({ events }: LiveFeedProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to latest event
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [events]);

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h2 className="text-xl font-semibold mb-4">Live Feed</h2>
      
      <div
        ref={scrollRef}
        className="space-y-3 overflow-y-auto max-h-96 pr-2"
        style={{ scrollBehavior: 'smooth' }}
      >
        {events.length === 0 ? (
          <p className="text-gray-500 text-sm">No events yet</p>
        ) : (
          events.map((event, index) => (
            <EventEntry key={`${event.ts}-${index}`} event={event} />
          ))
        )}
      </div>
    </div>
  );
}

interface EventEntryProps {
  event: StreamEvent;
}

function EventEntry({ event }: EventEntryProps) {
  const timestamp = new Date(event.ts).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const { icon, color } = getEventStyle(event.type);

  return (
    <div className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg border border-gray-200">
      <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${color}`}>
        <span className="text-lg">{icon}</span>
      </div>
      
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs font-medium text-gray-500">{timestamp}</span>
          {event.patientId && (
            <span className="text-xs text-gray-400">{event.patientId}</span>
          )}
        </div>
        <p className="text-sm text-gray-900 mt-1">{event.message}</p>
        {renderEventData(event)}
      </div>
    </div>
  );
}

function getEventStyle(eventType: string): { icon: string; color: string } {
  switch (eventType) {
    case 'handoff_started':
      return { icon: '🏥', color: 'bg-blue-100' };
    case 'agent_running':
      return { icon: '⚙️', color: 'bg-purple-100' };
    case 'decision_made':
      return { icon: '✓', color: 'bg-green-100' };
    case 'alert_sent':
      return { icon: '⚠️', color: 'bg-red-100' };
    case 'ack_received':
      return { icon: '👍', color: 'bg-teal-100' };
    case 'kb_updated':
      return { icon: '📚', color: 'bg-yellow-100' };
    case 'weights_updated':
      return { icon: '⚖️', color: 'bg-indigo-100' };
    case 'lab_arrived':
      return { icon: '🧪', color: 'bg-cyan-100' };
    case 'agent_timeout':
      return { icon: '⏱️', color: 'bg-orange-100' };
    default:
      return { icon: '•', color: 'bg-gray-100' };
  }
}

function renderEventData(event: StreamEvent) {
  if (!event.data) return null;

  switch (event.type) {
    case 'decision_made':
      if (event.data.confidence !== undefined) {
        return (
          <div className="mt-1 text-xs text-gray-600">
            Confidence: {(event.data.confidence * 100).toFixed(0)}%
          </div>
        );
      }
      break;
    
    case 'ack_received':
      if (event.data.ack_ms !== undefined) {
        const seconds = Math.round(event.data.ack_ms / 1000);
        return (
          <div className="mt-1 text-xs text-gray-600">
            Response time: {seconds}s
          </div>
        );
      }
      break;
  }

  return null;
}
