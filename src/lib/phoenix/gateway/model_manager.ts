/**
 * Phoenix v4 - Model Manager
 * 
 * Manages model lifecycle and health.
 */

import type {
  ModelType,
  ModelRegistryEntry,
  ModelCapabilityProfile,
  GatewayConfig,
} from './gateway_types';
import { DEFAULT_GATEWAY_CONFIG } from './gateway_types';

interface ModelHealth {
  isHealthy: boolean;
  errorCount: number;
  successCount: number;
  avgLatency: number;
  load: number;
}

export class ModelManager {
  private config: Omit<GatewayConfig, 'models'>;
  private models: Map<string, ModelRegistryEntry> = new Map();
  private health: Map<string, ModelHealth> = new Map();
  
  constructor(config: Omit<GatewayConfig, 'models'> = DEFAULT_GATEWAY_CONFIG) {
    this.config = config;
  }
  
  registerModel(entry: ModelRegistryEntry): void {
    this.models.set(entry.id, entry);
    this.health.set(entry.id, {
      isHealthy: true,
      errorCount: 0,
      successCount: 0,
      avgLatency: entry.averageLatency,
      load: 0,
    });
  }
  
  unregisterModel(modelId: string): boolean {
    return this.models.delete(modelId) && this.health.delete(modelId);
  }
  
  getModel(modelId: string): ModelRegistryEntry | undefined {
    return this.models.get(modelId);
  }
  
  getAllModels(): ModelRegistryEntry[] {
    return Array.from(this.models.values());
  }
  
  getModelsByType(type: ModelType): ModelRegistryEntry[] {
    return this.getAllModels().filter(m => m.modelType === type);
  }
  
  getAvailableModels(): ModelRegistryEntry[] {
    return this.getAllModels().filter(m => {
      const h = this.health.get(m.id);
      return m.capabilities.isAvailable && (h?.isHealthy ?? true);
    });
  }
  
  recordUsage(modelId: string, success: boolean, latencyMs: number): void {
    const h = this.health.get(modelId);
    if (!h) return;
    
    if (success) h.successCount++;
    else h.errorCount++;
    
    const total = h.successCount + h.errorCount;
    h.avgLatency = (h.avgLatency * (total - 1) + latencyMs) / total;
    
    const model = this.models.get(modelId);
    if (model) {
      model.totalRequests++;
      if (!success) model.totalErrors++;
      model.averageLatency = h.avgLatency;
    }
  }
  
  updateLoad(modelId: string, load: number): void {
    const h = this.health.get(modelId);
    if (h) h.load = Math.max(0, Math.min(1, load));
    
    const model = this.models.get(modelId);
    if (model) model.capabilities.currentLoad = load;
  }
  
  updateCapabilities(modelId: string, caps: Partial<ModelCapabilityProfile>): boolean {
    const model = this.models.get(modelId);
    if (!model) return false;
    model.capabilities = { ...model.capabilities, ...caps };
    return true;
  }
  
  checkHealth(): {
    healthy: number;
    degraded: number;
    unhealthy: number;
    details: Array<{
      modelId: string;
      modelType: ModelType;
      status: 'healthy' | 'degraded' | 'unhealthy';
      errorRate: number;
      avgLatency: number;
    }>;
  } {
    let healthy = 0, degraded = 0, unhealthy = 0;
    const details: Array<{
      modelId: string;
      modelType: ModelType;
      status: 'healthy' | 'degraded' | 'unhealthy';
      errorRate: number;
      avgLatency: number;
    }> = [];
    
    for (const [id, h] of this.health) {
      const model = this.models.get(id);
      if (!model) continue;
      
      const total = h.successCount + h.errorCount;
      const errorRate = total > 0 ? h.errorCount / total : 0;
      
      let status: 'healthy' | 'degraded' | 'unhealthy';
      if (errorRate > 0.3 || h.avgLatency > 30000) {
        status = 'unhealthy';
        unhealthy++;
      } else if (errorRate > 0.1 || h.avgLatency > 10000 || h.load > 0.8) {
        status = 'degraded';
        degraded++;
      } else {
        status = 'healthy';
        healthy++;
      }
      
      h.isHealthy = status !== 'unhealthy';
      details.push({ modelId: id, modelType: model.modelType, status, errorRate, avgLatency: h.avgLatency });
    }
    
    return { healthy, degraded, unhealthy, details };
  }
  
  getBestModelOfType(type: ModelType): ModelRegistryEntry | null {
    const models = this.getModelsByType(type).filter(m => {
      const h = this.health.get(m.id);
      return m.capabilities.isAvailable && (h?.isHealthy ?? true);
    });
    
    if (models.length === 0) return null;
    
    return models.reduce((best, m) => {
      const h = this.health.get(m.id)!;
      const score = (1 - h.load) * 0.5 + (1 - m.totalErrors / Math.max(1, m.totalRequests)) * 0.5;
      const bestScore = (1 - this.health.get(best.id)!.load) * 0.5 + 
                        (1 - best.totalErrors / Math.max(1, best.totalRequests)) * 0.5;
      return score > bestScore ? m : best;
    });
  }
  
  getStatistics() {
    const totalRequests = this.getAllModels().reduce((s, m) => s + m.totalRequests, 0);
    const totalErrors = this.getAllModels().reduce((s, m) => s + m.totalErrors, 0);
    
    return {
      totalModels: this.models.size,
      byType: Object.fromEntries(
        ['fast', 'reasoning', 'long_context', 'precise', 'cheap'].map(t => [
          t,
          this.getModelsByType(t as ModelType).length,
        ])
      ) as Record<ModelType, number>,
      totalRequests,
      totalErrors,
      overallErrorRate: totalRequests > 0 ? totalErrors / totalRequests : 0,
    };
  }
  
  clear(): void {
    this.models.clear();
    this.health.clear();
  }
}

let instance: ModelManager | null = null;

export function getModelManager(): ModelManager {
  if (!instance) instance = new ModelManager();
  return instance;
}

export function createModelManager(config?: Omit<GatewayConfig, 'models'>): ModelManager {
  return new ModelManager(config);
}
