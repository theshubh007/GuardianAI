import { useState } from 'react';
import { useStream } from './hooks/useStream';
import { BedBoard } from './components/BedBoard';
import { LiveFeed } from './components/LiveFeed';
import { WeightsPanel } from './components/WeightsPanel';
import { PatientPanel } from './components/PatientPanel';
import { LabResultModal } from './components/LabResultModal';
import { apiClient } from './api/client';

function App() {
  const { events, isConnected } = useStream();
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [labModalPatientId, setLabModalPatientId] = useState<string | null>(null);

  const handleStartHandoff = async (patientId: string) => {
    try {
      await apiClient.startHandoff(patientId);
      setSelectedPatientId(patientId);
    } catch (error) {
      console.error('Failed to start handoff:', error);
    }
  };

  const handleSimulateLab = (patientId: string) => {
    setLabModalPatientId(patientId);
  };

  const handleLabSubmit = async (lab: any) => {
    if (labModalPatientId) {
      try {
        await apiClient.simulateLabResult(labModalPatientId, lab);
        setLabModalPatientId(null);
      } catch (error) {
        console.error('Failed to simulate lab:', error);
      }
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-blue-600 text-white shadow-md">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold">Guardian AI</h1>
              <p className="text-sm text-blue-100">AI-Powered Clinical Handoff System</p>
            </div>
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-400' : 'bg-red-400'}`} />
              <span className="text-sm">{isConnected ? 'Connected' : 'Reconnecting...'}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <div className="container mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Bed Board + Patient Panel (2/3 width) */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg shadow">
              <BedBoard
                onBedClick={setSelectedPatientId}
                onStartHandoff={handleStartHandoff}
                onSimulateLab={handleSimulateLab}
              />
            </div>
          </div>

          {/* Right: Live Feed + Weights (1/3 width) */}
          <div className="space-y-6">
            <LiveFeed events={events} />
            <WeightsPanel events={events} />
          </div>
        </div>
      </div>

      {/* Modals */}
      {selectedPatientId && (
        <PatientPanel
          patientId={selectedPatientId}
          events={events}
          onClose={() => setSelectedPatientId(null)}
        />
      )}

      {labModalPatientId && (
        <LabResultModal
          patientId={labModalPatientId}
          onSubmit={handleLabSubmit}
          onClose={() => setLabModalPatientId(null)}
        />
      )}
    </div>
  )
}

export default App
