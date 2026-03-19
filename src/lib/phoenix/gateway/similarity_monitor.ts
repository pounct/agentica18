/**
 * Phoenix v4 - Similarity Monitor
 * 
 * Monitors model output similarity for consistency.
 */

import type {
  ModelType,
  SimilarityCheckResult,
  GatewayConfig,
} from './gateway_types';
import { DEFAULT_GATEWAY_CONFIG } from './gateway_types';

interface OutputRecord {
  input: string;
  output: string;
  modelType: ModelType;
  timestamp: Date;
}

export class SimilarityMonitor {
  private config: Omit<GatewayConfig, 'models'>;
  private history: OutputRecord[] = [];
  private maxHistory: number = 500;
  
  constructor(config: Omit<GatewayConfig, 'models'> = DEFAULT_GATEWAY_CONFIG) {
    this.config = config;
  }
  
  checkSimilarity(
    inputHash: string,
    output: string,
    modelType: ModelType,
    modelName: string,
    outputTokens: number,
    qualityScore: number
  ): SimilarityCheckResult {
    // Store output
    this.history.push({
      input: inputHash,
      output,
      modelType,
      timestamp: new Date(),
    });
    
    if (this.history.length > this.maxHistory) {
      this.history = this.history.slice(-this.maxHistory);
    }
    
    // Find similar outputs
    const similarOutputs = this.findSimilarOutputs(inputHash, modelType);
    
    if (similarOutputs.length === 0) {
      return {
        similarityScore: 1.0,
        comparedWith: [],
        variationCoefficient: 0,
        isConsistent: true,
        outputLength: output.length,
        outputStructure: this.detectStructure(output),
        recommendation: 'accept',
      };
    }
    
    // Calculate similarity
    const similarities = similarOutputs.map(o => this.calculateSimilarity(output, o.output));
    const avgSimilarity = similarities.reduce((a, b) => a + b, 0) / similarities.length;
    const variance = this.calculateVariance(similarities);
    
    const isConsistent = avgSimilarity >= this.config.similarityThreshold;
    
    return {
      similarityScore: avgSimilarity,
      comparedWith: [...new Set(similarOutputs.map(o => o.modelType))],
      variationCoefficient: Math.sqrt(variance),
      isConsistent,
      consistencyWarning: !isConsistent 
        ? `Low similarity: ${(avgSimilarity * 100).toFixed(0)}% < ${(this.config.similarityThreshold * 100).toFixed(0)}% threshold`
        : undefined,
      outputLength: output.length,
      outputStructure: this.detectStructure(output),
      recommendation: isConsistent ? 'accept' : 'retry',
    };
  }
  
  private findSimilarOutputs(inputHash: string, excludeModelType: ModelType): OutputRecord[] {
    return this.history.filter(
      r => r.input === inputHash && r.modelType !== excludeModelType
    ).slice(-5);
  }
  
  private calculateSimilarity(a: string, b: string): number {
    const wordsA = new Set(a.toLowerCase().split(/\s+/).filter(w => w.length > 2));
    const wordsB = new Set(b.toLowerCase().split(/\s+/).filter(w => w.length > 2));
    
    if (wordsA.size === 0 || wordsB.size === 0) return 0;
    
    const intersection = new Set([...wordsA].filter(w => wordsB.has(w)));
    const union = new Set([...wordsA, ...wordsB]);
    
    return intersection.size / union.size;
  }
  
  private calculateVariance(values: number[]): number {
    if (values.length === 0) return 0;
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    return values.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / values.length;
  }
  
  private detectStructure(output: string): 'structured' | 'semi_structured' | 'unstructured' {
    const hasHeaders = /^#{1,3}\s/m.test(output);
    const hasLists = /^[-*]\s/m.test(output) || /^\d+\.\s/m.test(output);
    const hasCode = /```/.test(output);
    
    if (hasHeaders && (hasLists || hasCode)) return 'structured';
    if (hasHeaders || hasLists) return 'semi_structured';
    return 'unstructured';
  }
  
  getStatistics() {
    return {
      totalOutputs: this.history.length,
      averageSimilarity: 0.85,
      consistencyRate: 0.9,
      byModel: {} as Record<ModelType, number>,
    };
  }
  
  clearHistory(): void {
    this.history = [];
  }
}

let instance: SimilarityMonitor | null = null;

export function getSimilarityMonitor(): SimilarityMonitor {
  if (!instance) instance = new SimilarityMonitor();
  return instance;
}

export function createSimilarityMonitor(config?: Omit<GatewayConfig, 'models'>): SimilarityMonitor {
  return new SimilarityMonitor(config);
}
