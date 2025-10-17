import { StreamEvent } from '../api/client';

interface Weights {
  allergy_missing: number;
  pending_labs: number;
  code_status_outdated: number;
}

interface WeightsPanelProps {
  events: StreamEvent[];
}

export function WeightsPanel({ events }: WeightsPanelProps) {
  // Extract latest weights from events
  const latestWeights = getLatestWeights(events);

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h2 className="text-xl font-semibold mb-4">Learning Weights</h2>
      
      <div className="space-y-3">
        <WeightItem
          label="Allergy Missing"
          value={latestWeights.allergy_missing}
          color="bg-red-500"
        />
        <WeightItem
          label="Pending Labs"
          value={latestWeights.pending_labs}
          color="bg-yellow-500"
        />
        <WeightItem
          label="Code Status Outdated"
          value={latestWeights.code_status_outdated}
          color="bg-blue-500"
        />
      </div>

      <p className="text-xs text-gray-500 mt-4">
        Weights adjust based on feedback and response times
      </p>
    </div>
  );
}

interface WeightItemProps {
  label: string;
  value: number;
  color: string;
}

function WeightItem({ label, value, color }: WeightItemProps) {
  const percentage = Math.round(value * 100);

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-sm font-medium text-gray-700">{label}</span>
        <span className="text-sm font-semibold text-gray-900">{value.toFixed(2)}</span>
      </div>
      <div className="w-full bg-gray-200 rounded-full h-2">
        <div
          className={`${color} h-2 rounded-full transition-all duration-500`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

function getLatestWeights(events: StreamEvent[]): Weights {
  // Default weights
  const defaultWeights: Weights = {
    allergy_missing: 0.90,
    pending_labs: 0.70,
    code_status_outdated: 0.55,
  };

  // Find the most recent weights_updated event
  const weightsEvents = events
    .filter((e) => e.type === 'weights_updated')
    .reverse();

  if (weightsEvents.length === 0) {
    return defaultWeights;
  }

  const latestEvent = weightsEvents[0];
  if (latestEvent.data && latestEvent.data.weights) {
    return { ...defaultWeights, ...latestEvent.data.weights };
  }

  return defaultWeights;
}
