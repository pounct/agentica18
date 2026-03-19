/**
 * Phoenix v4 - Model Router
 * 
 * Routes queries to appropriate models based on Execution Profile.
 */

import type {
  ModelType,
  ExecutionProfile,
  ModelSelectionCriteria,
  ModelSelectionResult,
  RouteDecision,
  ModelRegistryEntry,
  GatewayConfig,
} from './gateway_types';
import { DEFAULT_GATEWAY_CONFIG } from './gateway_types';
import type { ModelClass } from '../strategy';

// Model class to type mapping
const MODEL_CLASS_TO_TYPES: Record<ModelClass, ModelType[]> = {
  fast: ['fast', 'cheap'],
  reasoning: ['reasoning', 'precise'],
  long_context: ['long_context', 'reasoning'],
  cheap: ['cheap', 'fast'],
  precise: ['precise', 'reasoning'],
};

// Default model registry
const DEFAULT_MODELS: Record<ModelType, ModelRegistryEntry> = {
  fast: {
    id: 'fast-1',
    modelType: 'fast',
    provider: 'default',
    capabilities: {
      modelType: 'fast',
      modelName: 'fast-model',
      avgLatencyMs: 500,
      maxContextTokens: 8000,
      supportsStreaming: true,
      reasoningQuality: 0.6,
      instructionFollowing: 0.7,
      hallucinationRate: 0.15,
      costPer1kPromptTokens: 0.0005,
      costPer1kCompletionTokens: 0.001,
      isAvailable: true,
      currentLoad: 0,
      rateLimitRemaining: 1000,
    },
    lastHealthCheck: new Date(),
    totalRequests: 0,
    totalErrors: 0,
    averageLatency: 500,
  },
  reasoning: {
    id: 'reasoning-1',
    modelType: 'reasoning',
    provider: 'default',
    capabilities: {
      modelType: 'reasoning',
      modelName: 'reasoning-model',
      avgLatencyMs: 3000,
      maxContextTokens: 32000,
      supportsStreaming: true,
      reasoningQuality: 0.9,
      instructionFollowing: 0.85,
      hallucinationRate: 0.05,
      costPer1kPromptTokens: 0.01,
      costPer1kCompletionTokens: 0.03,
      isAvailable: true,
      currentLoad: 0,
      rateLimitRemaining: 500,
    },
    lastHealthCheck: new Date(),
    totalRequests: 0,
    totalErrors: 0,
    averageLatency: 3000,
  },
  long_context: {
    id: 'long-context-1',
    modelType: 'long_context',
    provider: 'default',
    capabilities: {
      modelType: 'long_context',
      modelName: 'long-context-model',
      avgLatencyMs: 5000,
      maxContextTokens: 128000,
      supportsStreaming: true,
      reasoningQuality: 0.8,
      instructionFollowing: 0.8,
      hallucinationRate: 0.08,
      costPer1kPromptTokens: 0.005,
      costPer1kCompletionTokens: 0.015,
      isAvailable: true,
      currentLoad: 0,
      rateLimitRemaining: 200,
    },
    lastHealthCheck: new Date(),
    totalRequests: 0,
    totalErrors: 0,
    averageLatency: 5000,
  },
  precise: {
    id: 'precise-1',
    modelType: 'precise',
    provider: 'default',
    capabilities: {
      modelType: 'precise',
      modelName: 'precise-model',
      avgLatencyMs: 2500,
      maxContextTokens: 16000,
      supportsStreaming: true,
      reasoningQuality: 0.85,
      instructionFollowing: 0.9,
      hallucinationRate: 0.03,
      costPer1kPromptTokens: 0.008,
      costPer1kCompletionTokens: 0.025,
      isAvailable: true,
      currentLoad: 0,
      rateLimitRemaining: 300,
    },
    lastHealthCheck: new Date(),
    totalRequests: 0,
    totalErrors: 0,
    averageLatency: 2500,
  },
  cheap: {
    id: 'cheap-1',
    modelType: 'cheap',
    provider: 'default',
    capabilities: {
      modelType: 'cheap',
      modelName: 'cheap-model',
      avgLatencyMs: 400,
      maxContextTokens: 4000,
      supportsStreaming: true,
      reasoningQuality: 0.5,
      instructionFollowing: 0.6,
      hallucinationRate: 0.2,
      costPer1kPromptTokens: 0.0001,
      costPer1kCompletionTokens: 0.0002,
      isAvailable: true,
      currentLoad: 0,
      rateLimitRemaining: 5000,
    },
    lastHealthCheck: new Date(),
    totalRequests: 0,
    totalErrors: 0,
    averageLatency: 400,
  },
};

export class ModelRouter {
  private config: Omit<GatewayConfig, 'models'>;
  private models: Map<ModelType, ModelRegistryEntry>;
  
  constructor(
    models?: Map<ModelType, ModelRegistryEntry>,
    config: Omit<GatewayConfig, 'models'> = DEFAULT_GATEWAY_CONFIG
  ) {
    this.config = config;
    this.models = models || new Map(Object.entries(DEFAULT_MODELS) as [ModelType, ModelRegistryEntry][]);
  }
  
  route(profile: ExecutionProfile): RouteDecision {
    const criteria = this.buildCriteriaFromProfile(profile);
    const selection = this.selectModel(criteria, profile);
    
    return {
      primaryModel: selection.selectedModel,
      fallbackChain: selection.alternatives.slice(0, 2).map(a => a.model),
      routingReason: selection.selectionReason,
      estimatedSuccessRate: selection.confidence,
      executionConfig: {
        maxRetries: this.getMaxRetries(profile),
        timeoutMs: this.getTimeoutMs(profile),
        fallbackOnErrors: ['timeout', 'rate_limit', 'model_error'],
      },
    };
  }
  
  private buildCriteriaFromProfile(profile: ExecutionProfile): ModelSelectionCriteria {
    return {
      minReasoningQuality: profile.requirements.reasoningDepth === 'high' ? 0.8 : undefined,
      maxLatencyMs: profile.constraints.latencyTolerance === 'strict' ? 3000 : undefined,
      prioritizeSpeed: profile.constraints.reliabilityPriority === 'speed',
      prioritizeQuality: profile.constraints.reliabilityPriority === 'quality',
      prioritizeCost: profile.constraints.maxCostLevel === 'low',
    };
  }
  
  selectModel(criteria: ModelSelectionCriteria, profile: ExecutionProfile): ModelSelectionResult {
    const candidates = this.getCandidates(profile);
    const scored = candidates.map(m => ({
      model: m,
      scores: this.scoreModel(m, criteria),
    }));
    
    scored.sort((a, b) => b.scores.overallScore - a.scores.overallScore);
    
    const winner = scored[0];
    
    return {
      selectedModel: winner.model,
      selectedModelType: winner.model.modelType,
      scores: winner.scores,
      alternatives: scored.slice(1, 4).map(s => ({
        model: s.model,
        score: s.scores.overallScore,
        reason: `Alternative with ${(s.scores.overallScore * 100).toFixed(0)}% score`,
      })),
      selectionReason: `Selected ${winner.model.modelType} with ${(winner.scores.overallScore * 100).toFixed(0)}% overall score`,
      confidence: winner.scores.overallScore,
      estimatedCost: this.estimateCost(winner.model, profile),
      estimatedLatency: winner.model.capabilities.avgLatencyMs,
      costQualityBalance: {
        costWeight: criteria.prioritizeCost ? 0.6 : 0.3,
        qualityWeight: criteria.prioritizeQuality ? 0.7 : 0.5,
        balanceReason: 'Based on Execution Profile constraints',
      },
    };
  }
  
  private getCandidates(profile: ExecutionProfile): ModelRegistryEntry[] {
    const preferredTypes = MODEL_CLASS_TO_TYPES[profile.preferredModelClass] || ['fast'];
    const candidates: ModelRegistryEntry[] = [];
    
    for (const type of preferredTypes) {
      const model = this.models.get(type);
      if (model?.capabilities.isAvailable) {
        candidates.push(model);
      }
    }
    
    // Add fallback type
    const fallbackType = MODEL_CLASS_TO_TYPES[profile.fallbackModelClass]?.[0];
    if (fallbackType) {
      const model = this.models.get(fallbackType);
      if (model && !candidates.includes(model) && model.capabilities.isAvailable) {
        candidates.push(model);
      }
    }
    
    return candidates;
  }
  
  private scoreModel(model: ModelRegistryEntry, criteria: ModelSelectionCriteria): ModelSelectionResult['scores'] {
    const weights = this.config.objectiveScoreWeights;
    
    const qualityScore = model.capabilities.reasoningQuality * 0.6 + model.capabilities.instructionFollowing * 0.4;
    const speedScore = 1 - Math.min(1, model.capabilities.avgLatencyMs / 30000);
    const costScore = 1 - Math.min(1, model.capabilities.costPer1kPromptTokens / 0.02);
    const availabilityScore = model.capabilities.isAvailable ? 1 - model.capabilities.currentLoad : 0;
    
    let overallScore = 
      weights.quality * qualityScore +
      weights.success * availabilityScore +
      weights.costEfficiency * costScore +
      weights.speed * speedScore;
    
    if (criteria.prioritizeQuality) overallScore *= 1 + 0.1 * qualityScore;
    if (criteria.prioritizeSpeed) overallScore *= 1 + 0.1 * speedScore;
    if (criteria.prioritizeCost) overallScore *= 1 + 0.1 * costScore;
    
    return { qualityScore, speedScore, costScore, availabilityScore, overallScore };
  }
  
  private estimateCost(model: ModelRegistryEntry, profile: ExecutionProfile): number {
    const tokens = profile.estimatedTokens || 1000;
    return (tokens / 1000) * model.capabilities.costPer1kPromptTokens +
           (tokens * 0.5 / 1000) * model.capabilities.costPer1kCompletionTokens;
  }
  
  private getMaxRetries(profile: ExecutionProfile): number {
    return profile.constraints.reliabilityPriority === 'quality' ? 3 : 2;
  }
  
  private getTimeoutMs(profile: ExecutionProfile): number {
    return profile.constraints.latencyTolerance === 'strict' ? 5000 :
           profile.constraints.latencyTolerance === 'relaxed' ? 60000 : 15000;
  }
  
  registerModel(model: ModelRegistryEntry): void {
    this.models.set(model.modelType, model);
  }
  
  getModels(): Map<ModelType, ModelRegistryEntry> {
    return new Map(this.models);
  }
}

// Singleton
let routerInstance: ModelRouter | null = null;

export function getModelRouter(): ModelRouter {
  if (!routerInstance) {
    routerInstance = new ModelRouter();
  }
  return routerInstance;
}

export function createModelRouter(
  models?: Map<ModelType, ModelRegistryEntry>,
  config?: Omit<GatewayConfig, 'models'>
): ModelRouter {
  return new ModelRouter(models, config);
}

export function createDefaultModels(): Map<ModelType, ModelRegistryEntry> {
  return new Map(Object.entries(DEFAULT_MODELS) as [ModelType, ModelRegistryEntry][]);
}
