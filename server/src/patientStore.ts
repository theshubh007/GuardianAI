import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface Patient {
  patientId: string;
  demographics: {
    name: string;
    age: number;
    gender: string;
  };
  vitals: {
    bp: string;
    hr: number;
    temp: number;
    spo2: number;
  };
  meds: Medication[];
  orders: Order[];
  allergies: Allergy[];
  history: string;
  labs?: LabResult[];
}

export interface Medication {
  name: string;
  dose: string;
  route: string;
  frequency: string;
}

export interface Order {
  type: string;
  description: string;
  scheduled: string;
}

export interface Allergy {
  allergen: string;
  reaction: string;
  severity: string;
}

export interface LabResult {
  name: string;
  value: number;
  unit: string;
  flag: string;
  timestamp: string;
}

class PatientStore {
  private patients: Map<string, Patient> = new Map();
  private dataPath: string;

  constructor() {
    this.dataPath = path.join(__dirname, '..', '..', 'data', 'patients.json');
  }

  async load(): Promise<void> {
    try {
      const data = await fs.readFile(this.dataPath, 'utf-8');
      const patients: Patient[] = JSON.parse(data);

      patients.forEach(patient => {
        this.patients.set(patient.patientId, patient);
      });

      console.log(`[PatientStore] Loaded ${this.patients.size} patients`);
    } catch (error) {
      console.error('[PatientStore] Error loading patients:', error);
      throw error;
    }
  }

  get(patientId: string): Patient | undefined {
    return this.patients.get(patientId);
  }

  overlay(patientId: string, updates: Partial<Patient>): Patient | undefined {
    const patient = this.patients.get(patientId);
    if (!patient) {
      return undefined;
    }

    // Merge updates (shallow merge for top-level, deep merge for labs)
    const updated = {
      ...patient,
      ...updates,
      labs: updates.labs ? [...(patient.labs || []), ...updates.labs] : patient.labs
    };

    this.patients.set(patientId, updated);
    return updated;
  }

  getAll(): Patient[] {
    return Array.from(this.patients.values());
  }
}

export const patientStore = new PatientStore();
