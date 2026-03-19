/**
 * Phoenix v4 - Phase 9 Model Gateway
 * 
 * MODEL SELECTION AND ROUTING LAYER
 * 
 * Key Principle: Same Unified Objective Score as Phase 8
 * 
 * The Gateway Layer:
 * - Receives Execution Profile from Phase 8
 * - Routes to appropriate model based on requirements
 * - Balances Cost vs Quality
 * - Monitors similarity for consistency
 * - Manages model lifecycle
 * - Provides feedback to Learning
 */

// ============================================
// TYPES
// ============================================

export type {
  ModelType,
  ExecutionProfile,
  ModelCapabilityProfile,
  ModelRegistryEntry,
  ModelSelectionCriteria,
  ModelSelectionResult,
  RouteDecision,
  CostAnalysisResult,
  CostBudget,
  SimilarityCheckResult,
  GatewayResult,
  GatewayConfig,
  GatewayHealthReport,
} from './gateway_types';

export { DEFAULT_GATEWAY_CONFIG } from './gateway_types';

// ============================================
// COMPONENTS
// ============================================

export {
  ModelRouter,
  getModelRouter,
  createModelRouter,
  createDefaultModels,
} from './model_router';

export {
  CostAnalyzer,
  getCostAnalyzer,
  createCostAnalyzer,
} from './cost_analyzer';

export {
  SimilarityMonitor,
  getSimilarityMonitor,
  createSimilarityMonitor,
} from './similarity_monitor';

export {
  ModelManager,
  getModelManager,
  createModelManager,
} from './model_manager';

export {
  ModelGateway,
  getModelGateway,
  createModelGateway,
} from './model_gateway';

// ============================================
// CONVENIENCE FUNCTIONS
// ============================================

import type { StrategyName, GoalPattern, ModelClass } from '../strategy';
import type { ExecutionProfile } from './gateway_types';
import { getModelGateway } from './model_gateway';

/**
 * Create execution profile from strategy context
 */
export function createExecutionProfile(params: {
  strategyName: StrategyName;
  goalPattern: GoalPattern;
  reasoningDepth: 'low' | 'medium' | 'high';
  latencyTolerance: 'strict' | 'moderate' | 'relaxed';
  maxCostLevel: 'low' | 'medium' | 'high';
  estimatedTokens?: number;
  preferredModelClass?: ModelClass;
  fallbackModelClass?: ModelClass;
}): ExecutionProfile {
  const {
    strategyName,
    goalPattern,
    reasoningDepth,
    latencyTolerance,
    maxCostLevel,
    estimatedTokens = 1000,
    preferredModelClass = 'fast',
    fallbackModelClass = 'cheap',
  } = params;
  
  return {
    strategyName,
    goalPattern,
    requirements: {
      reasoningDepth,
      explorationLevel: 'medium',
      verificationLevel: reasoningDepth === 'high' ? 'high' : 'medium',
      contextNeed: 'moderate',
      longContextRequired: estimatedTokens > 16000,
    },
    constraints: {
      maxCostLevel,
      latencyTolerance,
      reliabilityPriority: reasoningDepth === 'high' ? 'quality' : 'balanced',
      hallucinationRisk: reasoningDepth === 'high' ? 'low' : 'medium',
    },
    preferredModelClass,
    fallbackModelClass,
    estimatedTokens,
    contextSize: estimatedTokens,
  };
}

/**
 * Get gateway status
 */
export function getGatewayStatus() {
  const gateway = getModelGateway();
  return {
    enabled: gateway.isEnabled(),
    statistics: gateway.getStatistics(),
    health: gateway.getHealthReport(),
  };
}

/**
 * Initialize gateway with default models
 */
export function initializeGateway() {
  const gateway = getModelGateway();
  return {
    gateway,
    components: gateway.getComponents(),
    status: getGatewayStatus(),
  };
}
