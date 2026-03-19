/**
 * Phoenix v4 - Phase 9 Model Gateway Types
 * 
 * All types and interfaces for the Model Gateway layer.
 */

import type { StrategyName, GoalPattern, ModelClass } from '../strategy';

// ============================================
// MODEL TYPES
// ============================================

export type ModelType = 
  | 'fast'           // Quick, cheap responses
  | 'reasoning'      // Deep reasoning, high accuracy
  | 'long_context'   // Large context windows
  | 'precise'        // Low hallucination
  | 'cheap';         // Ultra-low cost

// ============================================
// EXECUTION PROFILE
// ============================================

export interface ExecutionProfile {
  strategyName: StrategyName;
  goalPattern: GoalPattern;
  
  requirements: {
    reasoningDepth: 'low' | 'medium' | 'high';
    explorationLevel: 'low' | 'medium' | 'high';
    verificationLevel: 'low' | 'medium' | 'high';
    contextNeed: 'minimal' | 'moderate' | 'extensive';
    longContextRequired: boolean;
  };
  
  constraints: {
    maxCostLevel: 'low' | 'medium' | 'high';
    latencyTolerance: 'strict' | 'moderate' | 'relaxed';
    reliabilityPriority: 'speed' | 'balanced' | 'quality';
    hallucinationRisk: 'low' | 'medium' | 'high';
  };
  
  preferredModelClass: ModelClass;
  fallbackModelClass: ModelClass;
  estimatedTokens: number;
  contextSize: number;
  normalizedScore?: number;
}

// ============================================
// MODEL CAPABILITIES
// ============================================

export interface ModelCapabilityProfile {
  modelType: ModelType;
  modelName: string;
  avgLatencyMs: number;
  maxContextTokens: number;
  supportsStreaming: boolean;
  reasoningQuality: number;
  instructionFollowing: number;
  hallucinationRate: number;
  costPer1kPromptTokens: number;
  costPer1kCompletionTokens: number;
  isAvailable: boolean;
  currentLoad: number;
  rateLimitRemaining: number;
}

export interface ModelRegistryEntry {
  id: string;
  modelType: ModelType;
  provider: string;
  capabilities: ModelCapabilityProfile;
  lastHealthCheck: Date;
  totalRequests: number;
  totalErrors: number;
  averageLatency: number;
}

// ============================================
// MODEL SELECTION
// ============================================

export interface ModelSelectionCriteria {
  minReasoningQuality?: number;
  maxLatencyMs?: number;
  minContextTokens?: number;
  maxCostPerToken?: number;
  maxHallucinationRate?: number;
  prioritizeSpeed: boolean;
  prioritizeQuality: boolean;
  prioritizeCost: boolean;
  mustSupportStreaming?: boolean;
  excludeModels?: ModelType[];
  preferAvailable?: boolean;
}

export interface ModelSelectionResult {
  selectedModel: ModelRegistryEntry;
  selectedModelType: ModelType;
  scores: {
    qualityScore: number;
    speedScore: number;
    costScore: number;
    availabilityScore: number;
    overallScore: number;
  };
  alternatives: Array<{
    model: ModelRegistryEntry;
    score: number;
    reason: string;
  }>;
  selectionReason: string;
  confidence: number;
  estimatedCost: number;
  estimatedLatency: number;
  costQualityBalance: {
    costWeight: number;
    qualityWeight: number;
    balanceReason: string;
  };
}

export interface RouteDecision {
  primaryModel: ModelRegistryEntry;
  fallbackChain: ModelRegistryEntry[];
  routingReason: string;
  estimatedSuccessRate: number;
  executionConfig: {
    maxRetries: number;
    timeoutMs: number;
    fallbackOnErrors: string[];
  };
}

// ============================================
// COST ANALYSIS
// ============================================

export interface CostAnalysisResult {
  promptTokenCost: number;
  completionTokenCost: number;
  totalTokenCost: number;
  latencyCost: number;
  totalExecutionTime: number;
  qualityAdjustedCost: number;
  costComparedToAverage: number;
  recommendations: Array<{
    action: string;
    potentialSavings: number;
    qualityImpact: number;
  }>;
}

export interface CostBudget {
  maxCostPerRequest: number;
  maxCostPerSession: number;
  maxCostPerDay: number;
  currentSessionCost: number;
  currentDayCost: number;
  remainingBudget: {
    session: number;
    day: number;
  };
}

// ============================================
// SIMILARITY MONITORING
// ============================================

export interface SimilarityCheckResult {
  similarityScore: number;
  comparedWith: ModelType[];
  variationCoefficient: number;
  isConsistent: boolean;
  consistencyWarning?: string;
  outputLength: number;
  outputStructure: 'structured' | 'semi_structured' | 'unstructured';
  recommendation: 'accept' | 'retry' | 'use_alternative';
}

export interface ModelOutputComparison {
  modelA: ModelType;
  modelB: ModelType;
  outputs: {
    modelA: string;
    modelB: string;
  };
  similarity: number;
  differences: string[];
  semanticAlignment: number;
}

// ============================================
// GATEWAY RESULT
// ============================================

export interface GatewayResult {
  success: boolean;
  modelUsed: ModelRegistryEntry;
  modelType: ModelType;
  output: string;
  outputTokens: number;
  latencyMs: number;
  actualCost: number;
  qualityScore: number;
  similarityCheck?: SimilarityCheckResult;
  costAnalysis?: CostAnalysisResult;
  usedFallback: boolean;
  fallbackReason?: string;
  executionObservation?: {
    strategyName: StrategyName;
    modelType: ModelType;
    success: boolean;
    qualityScore: number;
    latencyMs: number;
    cost: number;
    similarityScore?: number;
  };
}

// ============================================
// GATEWAY CONFIG
// ============================================

export interface GatewayConfig {
  defaultLatencyTolerance: 'strict' | 'moderate' | 'relaxed';
  defaultCostPriority: 'low' | 'medium' | 'high';
  defaultQualityPriority: 'low' | 'medium' | 'high';
  budgets: CostBudget;
  similarityThreshold: number;
  similarityCheckEnabled: boolean;
  maxFallbackAttempts: number;
  fallbackOnLowSimilarity: boolean;
  healthCheckIntervalMs: number;
  objectiveScoreWeights: {
    quality: number;
    success: number;
    costEfficiency: number;
    speed: number;
  };
}

export const DEFAULT_GATEWAY_CONFIG: Omit<GatewayConfig, 'models'> & { models?: never } = {
  defaultLatencyTolerance: 'moderate',
  defaultCostPriority: 'medium',
  defaultQualityPriority: 'high',
  
  budgets: {
    maxCostPerRequest: 0.10,
    maxCostPerSession: 5.00,
    maxCostPerDay: 50.00,
    currentSessionCost: 0,
    currentDayCost: 0,
    remainingBudget: {
      session: 5.00,
      day: 50.00,
    },
  },
  
  similarityThreshold: 0.85,
  similarityCheckEnabled: true,
  
  maxFallbackAttempts: 3,
  fallbackOnLowSimilarity: true,
  
  healthCheckIntervalMs: 60000,
  
  objectiveScoreWeights: {
    quality: 0.40,
    success: 0.25,
    costEfficiency: 0.20,
    speed: 0.15,
  },
};

// ============================================
// HEALTH REPORT
// ============================================

export interface GatewayHealthReport {
  status: 'healthy' | 'degraded' | 'critical';
  modelAvailability: Record<ModelType, {
    available: boolean;
    latency: number;
    errorRate: number;
  }>;
  budgetStatus: {
    sessionUsagePercent: number;
    dayUsagePercent: number;
    approachingLimit: boolean;
  };
  performanceMetrics: {
    avgLatency: number;
    avgCost: number;
    successRate: number;
    avgQuality: number;
  };
  warnings: string[];
  recommendations: string[];
  generatedAt: Date;
}
