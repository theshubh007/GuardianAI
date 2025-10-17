import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface Weights {
  allergy_missing: number;
  pending_labs: number;
  code_status_outdated: number;
}

export interface Feedback {
  patientId: string;
  alertId: string;
  useful: boolean;
  ack_ms: number;
  triggeredFeatures?: string[];
}

class LearningLoop {
  private weights: Weights;
  private weightsPath: string;
  private readonly MIN_WEIGHT = 0.3;
  private readonly MAX_WEIGHT = 1.0;
  private readonly POSITIVE_DELTA = 0.03;
  private readonly NEGATIVE_DELTA = 0.01;
  private readonly FAST_ACK_THRESHOLD = 120000; // 120 seconds

  constructor() {
    this.weightsPath = path.join(__dirname, '..', '..', 'data', 'weights.json');
    this.weights = {
      allergy_missing: 0.90,
      pending_labs: 0.70,
      code_status_outdated: 0.55
    };
  }

  async load(): Promise<void> {
    try {
      const data = await fs.readFile(this.weightsPath, 'utf-8');
      this.weights = JSON.parse(data);
      console.log('[LearningLoop] Loaded weights:', this.weights);
    } catch (error) {
      console.error('[LearningLoop] Error loading weights, using defaults:', error);
    }
  }

  async save(): Promise<void> {
    try {
      await fs.writeFile(this.weightsPath, JSON.stringify(this.weights, null, 2), 'utf-8');
      console.log('[LearningLoop] Saved weights:', this.weights);
    } catch (error) {
      console.error('[LearningLoop] Error saving weights:', error);
      throw error;
    }
  }

  getWeights(): Weights {
    return { ...this.weights };
  }

  async update(feedback: Feedback): Promise<Weights> {
    const { useful, ack_ms, triggeredFeatures } = feedback;

    // Determine if this is positive or negative feedback
    const isPositive = useful && ack_ms < this.FAST_ACK_THRESHOLD;
    const delta = isPositive ? this.POSITIVE_DELTA : -this.NEGATIVE_DELTA;

    console.log(`[LearningLoop] Feedback: useful=${useful}, ack_ms=${ack_ms}, delta=${delta}`);

    // Update weights for triggered features
    if (triggeredFeatures && triggeredFeatures.length > 0) {
      for (const feature of triggeredFeatures) {
        if (feature in this.weights) {
          const key = feature as keyof Weights;
          const oldValue = this.weights[key];
          const newValue = this.clamp(oldValue + delta);
          this.weights[key] = newValue;
          console.log(`[LearningLoop] Updated ${feature}: ${oldValue.toFixed(2)} → ${newValue.toFixed(2)}`);
        }
      }

      await this.save();
    }

    return this.getWeights();
  }

  private clamp(value: number): number {
    return Math.max(this.MIN_WEIGHT, Math.min(this.MAX_WEIGHT, value));
  }
}

export const learningLoop = new LearningLoop();
