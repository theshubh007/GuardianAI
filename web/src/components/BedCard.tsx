import { useState } from 'react';

export type BedStatus = 'idle' | 'in-progress' | 'critical';

interface BedCardProps {
  bedId: string;
  patientName: string;
  status: BedStatus;
  onStartHandoff: () => void;
  onSimulateLab: () => void;
  onClick: () => void;
}

export function BedCard({
  bedId,
  patientName,
  status,
  onStartHandoff,
  onSimulateLab,
  onClick,
}: BedCardProps) {
  const statusColors = {
    idle: 'bg-green-100 border-green-500',
    'in-progress': 'bg-yellow-100 border-yellow-500',
    critical: 'bg-red-100 border-red-500',
  };

  const statusIcons = {
    idle: '🟢',
    'in-progress': '🟡',
    critical: '🔴',
  };

  return (
    <div
      className={`border-4 rounded-lg p-4 cursor-pointer transition-all hover:shadow-lg ${statusColors[status]}`}
      onClick={onClick}
    >
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-lg font-bold">{bedId}</h3>
        <span className="text-2xl">{statusIcons[status]}</span>
      </div>
      
      <p className="text-sm text-gray-700 mb-4">{patientName}</p>
      
      <div className="flex flex-col gap-2">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onStartHandoff();
          }}
          className="bg-blue-600 text-white px-3 py-2 rounded text-sm font-medium hover:bg-blue-700 transition-colors"
        >
          Start Handoff
        </button>
        
        <button
          onClick={(e) => {
            e.stopPropagation();
            onSimulateLab();
          }}
          className="bg-purple-600 text-white px-3 py-2 rounded text-sm font-medium hover:bg-purple-700 transition-colors"
        >
          Simulate Lab Result
        </button>
      </div>
    </div>
  );
}
