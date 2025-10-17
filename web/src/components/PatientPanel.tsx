import { useEffect, useState } from 'react';
import { apiClient } from '../api/client';

interface Gap {
  type: string;
  priority: 'CRITICAL' | 'IMPORTANT' | 'ROUTINE';
  description?: string;
}

interface Citation {
  title: string;
  source_url: string;
  excerpt?: string;
}

interface DecisionPackage {
  patientId: string;
  ipass: string;
  gaps: Gap[];
  decision: 'PROCEED' | 'HOLD';
  confidence: number;
  citations: Citation[];
  action_package: {
    severity: string;
    alert_text: string;
    timer_seconds: number;
  };
}

interface PatientPanelProps {
  patientId: string;
  events: any[];
  onClose: () => void;
}

export function PatientPanel({
  patientId,
  events,
  onClose,
}: PatientPanelProps) {
  const [timeElapsed, setTimeElapsed] = useState(0);
  const [startTime] = useState(Date.now());
  const [decisionPackage, setDecisionPackage] = useState<DecisionPackage | null>(null);

  // Find the latest decision for this patient from events
  useEffect(() => {
    const decisionEvent = events
      .filter(e => e.type === 'decision_made' && e.patientId === patientId)
      .pop();
    
    if (decisionEvent && decisionEvent.data) {
      setDecisionPackage(decisionEvent.data);
    }
  }, [events, patientId]);

  // Countdown timer - updates every second
  useEffect(() => {
    if (!decisionPackage) return;

    const interval = setInterval(() => {
      setTimeElapsed(Date.now() - startTime);
    }, 1000);

    return () => clearInterval(interval);
  }, [decisionPackage, startTime]);

  const handleFeedback = async (useful: boolean) => {
    if (!decisionPackage) return;

    const ack_ms = Date.now() - startTime;

    try {
      await apiClient.submitFeedback({
        patientId: decisionPackage.patientId,
        alertId: `alert-${patientId}-${Date.now()}`,
        useful,
        ack_ms,
      });
      onClose();
    } catch (error) {
      console.error('Failed to submit feedback:', error);
    }
  };

  const formatTime = (ms: number): string => {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  if (!decisionPackage) {
    return (
      <>
        <div className="fixed inset-0 bg-black bg-opacity-50 z-40" onClick={onClose} />
        <div className="fixed inset-y-0 right-0 w-full max-w-2xl bg-white shadow-xl z-50 overflow-y-auto">
          <div className="p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-gray-900">Loading...</h2>
              <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-2xl">×</button>
            </div>
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black bg-opacity-50 z-40"
        onClick={onClose}
      />

      {/* Slide-over Panel */}
      <div className="fixed inset-y-0 right-0 w-full max-w-2xl bg-white shadow-xl z-50 overflow-y-auto">
        <div className="p-6">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">
                Patient Handoff
              </h2>
              <p className="text-sm text-gray-600">
                {decisionPackage.patientId}
              </p>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 text-2xl"
            >
              ×
            </button>
          </div>

          {/* Timer */}
          <div className="mb-6 p-4 bg-blue-50 rounded-lg">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-700">
                Time Elapsed
              </span>
              <span className="text-2xl font-mono font-bold text-blue-600">
                {formatTime(timeElapsed)}
              </span>
            </div>
          </div>

          {/* I-PASS Summary */}
          <div className="mb-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-3">
              I-PASS Summary
            </h3>
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="whitespace-pre-wrap text-sm text-gray-700">
                {decisionPackage.ipass}
              </div>
            </div>
          </div>

          {/* Critical Items */}
          <div className="mb-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-3">
              Critical Items
            </h3>
            <div className="space-y-4">
              {decisionPackage.gaps.map((gap, index) => (
                <div
                  key={index}
                  className={`border-l-4 p-4 rounded-r-lg ${
                    gap.priority === 'CRITICAL'
                      ? 'border-red-500 bg-red-50'
                      : gap.priority === 'IMPORTANT'
                      ? 'border-yellow-500 bg-yellow-50'
                      : 'border-blue-500 bg-blue-50'
                  }`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <span className="font-medium text-gray-900">
                      {gap.type.replace(/_/g, ' ').toUpperCase()}
                    </span>
                    <span
                      className={`text-xs font-semibold px-2 py-1 rounded ${
                        gap.priority === 'CRITICAL'
                          ? 'bg-red-200 text-red-800'
                          : gap.priority === 'IMPORTANT'
                          ? 'bg-yellow-200 text-yellow-800'
                          : 'bg-blue-200 text-blue-800'
                      }`}
                    >
                      {gap.priority}
                    </span>
                  </div>
                  {gap.description && (
                    <p className="text-sm text-gray-700 mb-3">
                      {gap.description}
                    </p>
                  )}

                  {/* Citations for this gap */}
                  {decisionPackage.citations.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-gray-200">
                      <p className="text-xs font-medium text-gray-600 mb-2">
                        Policy Citations:
                      </p>
                      {decisionPackage.citations.map((citation, citIndex) => (
                        <div key={citIndex} className="mb-2">
                          <a
                            href={citation.source_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm text-blue-600 hover:text-blue-800 hover:underline"
                          >
                            {citation.title}
                          </a>
                          {citation.excerpt && (
                            <p className="text-xs text-gray-600 mt-1">
                              {citation.excerpt}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Decision Info */}
          <div className="mb-6 p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-sm font-medium text-gray-700">
                  Decision:
                </span>
                <span
                  className={`ml-2 font-bold ${
                    decisionPackage.decision === 'PROCEED'
                      ? 'text-green-600'
                      : 'text-red-600'
                  }`}
                >
                  {decisionPackage.decision}
                </span>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-700">
                  Confidence:
                </span>
                <span className="ml-2 font-bold text-gray-900">
                  {(decisionPackage.confidence * 100).toFixed(0)}%
                </span>
              </div>
            </div>
          </div>

          {/* Feedback Buttons */}
          <div className="flex gap-4">
            <button
              onClick={() => handleFeedback(true)}
              className="flex-1 bg-green-600 text-white px-6 py-3 rounded-lg font-medium hover:bg-green-700 transition-colors"
            >
              Acknowledge
            </button>
            <button
              onClick={() => handleFeedback(false)}
              className="flex-1 bg-gray-600 text-white px-6 py-3 rounded-lg font-medium hover:bg-gray-700 transition-colors"
            >
              Not Useful
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
