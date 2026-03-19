/**
 * Phoenix v4 - Phase 8 ↔ Phase 9 Bridge Types
 * 
 * INTEGRATION LAYER
 * 
 * This module defines ALL types for the Learning-Gateway bridge.
 * 
 * Key Principle: Unified Objective Score
 * - Same formula used in both Phase 8 and Phase 9
 * - Ensures consistent optimization across all phases
 */

import type { StrategyName, GoalPattern, ModelClass } from '../strategy';
import type { LearningObservation, AggregatedLearningMetrics } from '../learning';
import type { ModelType, ExecutionProfile, GatewayResult } from '../gateway';

// ============================================
// UNIFIED OBJECTIVE SCORE
// ============================================

/**
 * Unified Objective Score Components
 * 
 * CRITICAL: This formula is shared across Phase 8 (Learning) and Phase 9 (Gateway).
 * Changing weights here affects BOTH phases.
 */
export interface ObjectiveScoreComponents {
  quality: number;        // 0-1, output quality rating
  success: number;        // 0-1, success rate
  costEfficiency: number; // 0-1, inverse of normalized cost
  speed: number;          // 0-1, inverse of normalized latency
}

/**
 * Unified Objective Score Weights
 * 
 * MUST match weights in:
 * - learning_types.ts: LearningConfig.objectiveScoreWeights
 * - gateway_types.ts: GatewayConfig.objectiveScoreWeights
 */
export const OBJECTIVE_SCORE_WEIGHTS = {
  quality: 0.40,
  success: 0.25,
  costEfficiency: 0.20,
  speed: 0.15,
} as const;

/**
 * Calculate Unified Objective Score
 */
export function calculateObjectiveScore(components: ObjectiveScoreComponents): number {
  return (
    components.quality * OBJECTIVE_SCORE_WEIGHTS.quality +
    components.success * OBJECTIVE_SCORE_WEIGHTS.success +
    components.costEfficiency * OBJECTIVE_SCORE_WEIGHTS.costEfficiency +
    components.speed * OBJECTIVE_SCORE_WEIGHTS.speed
  );
}

// ============================================
// STRATEGY EXECUTION PROFILE
// ============================================

/**
 * Strategy Execution Profile
 * 
 * Links Strategy performance to Model selection.
 * Generated from Learning observations.
 */
export interface StrategyExecutionProfile {
  strategyName: StrategyName;
  goalPattern: GoalPattern;
  
  // Performance metrics (from Learning)
  averageNormalizedScore: number;
  averageQuality: number;
  successRate: number;
  sampleCount: number;
  
  // Cost metrics
  averageCost: number;
  costEfficiency: number;
  
  // Speed metrics
  averageLatencyMs: number;
  speedEfficiency: number;
  
  // Recommended model settings
  recommendedModelClass: ModelClass;
  recommendedModelType: ModelType;
  fallbackModelType: ModelType;
  
  // Requirements derived from learning
  derivedRequirements: {
    reasoningDepth: 'low' | 'medium' | 'high';
    latencyTolerance: 'strict' | 'moderate' | 'relaxed';
    maxCostLevel: 'low' | 'medium' | 'high';
    reliabilityPriority: 'speed' | 'balanced' | 'quality';
  };
  
  // Timestamps
  lastUpdated: Date;
  validUntil: Date;
}

// ============================================
// BRIDGE SIGNALS
// ============================================

/**
 * Learning to Gateway Signal
 * 
 * Sent when learning has new insights for model selection.
 */
export interface LearningToGatewaySignal {
  id: string;
  timestamp: Date;
  
  // Source
  strategy: StrategyName;
  pattern?: GoalPattern;
  
  // Signal type
  type: 'profile_update' | 'performance_alert' | 'model_recommendation' | 'cost_warning';
  
  // Payload
  payload: {
    profile?: StrategyExecutionProfile;
    alertMessage?: string;
    recommendedModelChange?: {
      from: ModelType;
      to: ModelType;
      reason: string;
    };
    costWarning?: {
      currentTrend: 'increasing' | 'stable' | 'decreasing';
      projectedOverage: number;
      recommendation: string;
    };
  };
  
  // Confidence
  confidence: number;
  
  // Priority
  priority: 'low' | 'medium' | 'high' | 'critical';
}

/**
 * Gateway to Learning Signal
 * 
 * Sent when gateway execution provides new observations.
 */
export interface GatewayToLearningSignal {
  id: string;
  timestamp: Date;
  
  // Source execution
  modelType: ModelType;
  strategyName: StrategyName;
  
  // Observation data
  observation: Omit<LearningObservation, 'id' | 'timestamp'>;
  
  // Additional gateway context
  gatewayContext: {
    routeDecision: string;
    usedFallback: boolean;
    similarityScore?: number;
    costAnalysisAvailable: boolean;
  };
}

// ============================================
// COST VS QUALITY BALANCE
// ============================================

/**
 * Cost vs Quality Balance Decision
 */
export interface CostQualityBalance {
  // Current balance point
  currentBalance: {
    costWeight: number;
    qualityWeight: number;
  };
  
  // Optimization target
  target: 'minimize_cost' | 'maximize_quality' | 'balanced' | 'custom';
  
  // Constraints
  constraints: {
    maxCostPerRequest: number;
    minQualityScore: number;
    maxLatencyMs: number;
  };
  
  // Current status
  status: {
    averageCostPerRequest: number;
    averageQualityScore: number;
    averageLatencyMs: number;
    withinConstraints: boolean;
  };
  
  // Recommendations
  recommendation?: {
    action: 'reduce_model_tier' | 'increase_model_tier' | 'maintain' | 'optimize_prompt';
    reason: string;
    expectedImpact: {
      costChange: number;
      qualityChange: number;
    };
  };
}

// ============================================
// SIMILARITY COORDINATION
// ============================================

/**
 * Similarity Coordination Result
 * 
 * Coordinates similarity checks between strategies.
 */
export interface SimilarityCoordinationResult {
  // Overall consistency
  isConsistent: boolean;
  overallSimilarity: number;
  
  // Per-strategy comparison
  strategyComparisons: Array<{
    strategy: StrategyName;
    averageSimilarity: number;
    variance: number;
    sampleCount: number;
  }>;
  
  // Cross-strategy comparison
  crossStrategySimilarity: Array<{
    strategyA: StrategyName;
    strategyB: StrategyName;
    similarity: number;
    semanticAlignment: number;
  }>;
  
  // Warnings
  warnings: Array<{
    type: 'low_similarity' | 'high_variance' | 'cross_strategy_mismatch';
    message: string;
    affectedStrategies: StrategyName[];
  }>;
  
  // Recommendation
  recommendation: 'accept' | 'investigate' | 'recalibrate';
}

// ============================================
// BRIDGE STATE
// ============================================

/**
 * Bridge State
 * 
 * Complete state of the Learning-Gateway bridge.
 */
export interface BridgeState {
  // Version
  version: string;
  
  // Profiles (cached execution profiles)
  strategyProfiles: Map<string, StrategyExecutionProfile>;
  
  // Pending signals
  pendingLearningSignals: LearningToGatewaySignal[];
  pendingGatewaySignals: GatewayToLearningSignal[];
  
  // Balance state
  costQualityBalance: CostQualityBalance;
  
  // Statistics
  statistics: {
    totalSignalsProcessed: number;
    profilesGenerated: number;
    balanceAdjustments: number;
    similarityChecks: number;
    averageBridgeLatencyMs: number;
  };
  
  // Health
  health: {
    status: 'healthy' | 'warning' | 'critical';
    lastSync: Date;
    syncErrors: number;
  };
}

// ============================================
// BRIDGE CONFIG
// ============================================

/**
 * Bridge Configuration
 */
export interface BridgeConfig {
  // Sync settings
  profileUpdateIntervalMs: number;      // How often to update profiles
  signalBatchSize: number;              // How many signals to batch
  
  // Cache settings
  profileMaxAgeMs: number;              // Max age of cached profiles
  maxCachedProfiles: number;            // Max number of cached profiles
  
  // Thresholds
  similarityWarningThreshold: number;   // Below this = warning
  similarityCriticalThreshold: number;  // Below this = critical
  
  // Balance settings
  defaultCostWeight: number;
  defaultQualityWeight: number;
  balanceAdjustmentRate: number;        // How fast to adjust balance
  
  // Health
  maxSyncErrors: number;
  healthCheckIntervalMs: number;
}

export const DEFAULT_BRIDGE_CONFIG: BridgeConfig = {
  profileUpdateIntervalMs: 60000,       // 1 minute
  signalBatchSize: 10,
  
  profileMaxAgeMs: 24 * 60 * 60 * 1000, // 24 hours
  maxCachedProfiles: 100,
  
  similarityWarningThreshold: 0.75,
  similarityCriticalThreshold: 0.60,
  
  defaultCostWeight: 0.3,
  defaultQualityWeight: 0.7,
  balanceAdjustmentRate: 0.1,
  
  maxSyncErrors: 5,
  healthCheckIntervalMs: 30000,
};

// ============================================
// BRIDGE HEALTH REPORT
// ============================================

/**
 * Bridge Health Report
 */
export interface BridgeHealthReport {
  status: 'healthy' | 'warning' | 'critical';
  
  components: {
    profileGenerator: {
      status: 'ok' | 'warning' | 'error';
      profilesGenerated: number;
      lastUpdate: Date;
    };
    signalProcessor: {
      status: 'ok' | 'warning' | 'error';
      pendingSignals: number;
      processedToday: number;
    };
    balanceManager: {
      status: 'ok' | 'warning' | 'error';
      currentBalance: string;
      adjustmentsToday: number;
    };
    similarityCoordinator: {
      status: 'ok' | 'warning' | 'error';
      lastCheck: Date;
      averageSimilarity: number;
    };
  };
  
  warnings: string[];
  recommendations: string[];
  
  generatedAt: Date;
}
