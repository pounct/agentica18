/**
 * Phoenix v4 - Phase 8 ↔ Phase 9 Bridge
 * 
 * THE CRITICAL INTEGRATION LAYER
 * 
 * This module connects Learning (Phase 8) and Gateway (Phase 9).
 * 
 * Key Principle: Unified Objective Score
 * 
 * The same score formula is used across:
 * - Strategy selection (Phase 7)
 * - Learning adaptation (Phase 8)
 * - Model routing (Phase 9)
 * 
 * This ensures consistent optimization across all phases.
 */

// ============================================
// TYPES
// ============================================

export type {
  ObjectiveScoreComponents,
  StrategyExecutionProfile,
  LearningToGatewaySignal,
  GatewayToLearningSignal,
  CostQualityBalance,
  SimilarityCoordinationResult,
  BridgeState,
  BridgeConfig,
  BridgeHealthReport,
} from './bridge_types';

export {
  OBJECTIVE_SCORE_WEIGHTS,
  DEFAULT_BRIDGE_CONFIG,
  calculateObjectiveScore,
} from './bridge_types';

// ============================================
// BRIDGE
// ============================================

export {
  LearningGatewayBridge,
  getLearningGatewayBridge,
  createLearningGatewayBridge,
} from './learning_gateway_bridge';

// ============================================
// CONVENIENCE FUNCTIONS
// ============================================

import type { StrategyName, GoalPattern } from '../strategy';
import type { ExecutionProfile } from '../gateway';
import { getLearningGatewayBridge } from './learning_gateway_bridge';
import { calculateObjectiveScore, OBJECTIVE_SCORE_WEIGHTS } from './bridge_types';

/**
 * Quick execution profile generation
 */
export function getExecutionProfile(
  strategyName: StrategyName,
  goalPattern: GoalPattern
): ExecutionProfile {
  const bridge = getLearningGatewayBridge();
  return bridge.generateExecutionProfile(strategyName, goalPattern);
}

/**
 * Quick unified score calculation
 */
export function getUnifiedScore(params: {
  quality: number;
  success: number;
  costEfficiency: number;
  speed: number;
}): number {
  return calculateObjectiveScore(params);
}

/**
 * Get bridge status
 */
export function getBridgeStatus() {
  const bridge = getLearningGatewayBridge();
  return {
    enabled: bridge.isEnabled(),
    statistics: bridge.getStatistics(),
    health: bridge.getHealthReport(),
  };
}

/**
 * Initialize bridge
 */
export function initializeBridge() {
  const bridge = getLearningGatewayBridge();
  return {
    bridge,
    status: getBridgeStatus(),
    weights: OBJECTIVE_SCORE_WEIGHTS,
  };
}

/**
 * Score weights for reference
 */
export const SCORE_WEIGHTS = OBJECTIVE_SCORE_WEIGHTS;
