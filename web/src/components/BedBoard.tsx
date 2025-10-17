import { useState } from 'react';
import { BedCard, BedStatus } from './BedCard';

interface Bed {
  id: string;
  patientId: string;
  patientName: string;
  status: BedStatus;
}

interface BedBoardProps {
  onBedClick: (bedId: string) => void;
  onStartHandoff: (bedId: string) => void;
  onSimulateLab: (bedId: string) => void;
}

const initialBeds: Bed[] = [
  { id: 'Bed 10', patientId: 'bed-10', patientName: 'John Smith', status: 'idle' },
  { id: 'Bed 11', patientId: 'bed-11', patientName: 'Sarah Johnson', status: 'idle' },
  { id: 'Bed 12', patientId: 'bed-12', patientName: 'Michael Brown', status: 'idle' },
  { id: 'Bed 13', patientId: 'bed-13', patientName: 'Emily Davis', status: 'idle' },
  { id: 'Bed 14', patientId: 'bed-14', patientName: 'David Wilson', status: 'idle' },
  { id: 'Bed 15', patientId: 'bed-15', patientName: 'Lisa Anderson', status: 'idle' },
];

export function BedBoard({ onBedClick, onStartHandoff, onSimulateLab }: BedBoardProps) {
  const [beds, setBeds] = useState<Bed[]>(initialBeds);

  const updateBedStatus = (patientId: string, status: BedStatus) => {
    setBeds((prev) =>
      prev.map((bed) =>
        bed.patientId === patientId ? { ...bed, status } : bed
      )
    );
  };

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold mb-6">Bed Board</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {beds.map((bed) => (
          <BedCard
            key={bed.patientId}
            bedId={bed.id}
            patientName={bed.patientName}
            status={bed.status}
            onClick={() => onBedClick(bed.patientId)}
            onStartHandoff={() => onStartHandoff(bed.patientId)}
            onSimulateLab={() => onSimulateLab(bed.patientId)}
          />
        ))}
      </div>
    </div>
  );
}
