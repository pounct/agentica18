/**
 * Phoenix v4 - Strategy Layer
 * 
 * STRATEGY = THINKING MODE
 * 
 * This layer determines HOW Phoenix reasons, not WHAT it does.
 * 
 * The Strategy Selector is the KEY component for adaptive intelligence.
 * Selection is DETERMINISTIC (rule-based), not LLM-based.
 */

// Core types and interfaces
export type {
  GoalAnalysis,
  GoalPattern,
  Strategy,
  StrategyName,
  StrategyConfig,
  StrategyContext,
  StrategyResult,
  StrategySelection,
  DecisionTrace,
  StrategyOutcome,
  FailureType,
  FailureRecord,
  ExecutionCost,
  ModelClass,
  StrategyExecutionProfile,
  NormalizedScore,
  ScoreWeights,
} from './strategy';

export {
  DEFAULT_STRATEGY_CONFIGS,
  DEFAULT_EXECUTION_PROFILES,
  DEFAULT_SCORE_WEIGHTS,
  createDefaultConfig,
  calculateNormalizedScore,
} from './strategy';

// Registry
export {
  StrategyRegistry,
  getStrategyRegistry,
  createStrategyRegistry,
} from './strategy_registry';

// Selector (KEY COMPONENT)
export {
  StrategySelector,
  GoalAnalyzer,
  getStrategySelector,
  createStrategySelector,
} from './strategy_selector';

// Executor
export {
  StrategyExecutor,
  getStrategyExecutor,
  createStrategyExecutor,
  type StrategyExecutionParams,
  type StrategyExecutionHandler,
  type ExecutionLogEntry,
} from './strategy_executor';

// Strategy implementations
export {
  FastStrategy,
  createFastStrategy,
  DeepStrategy,
  createDeepStrategy,
  ReactStrategy,
  createReactStrategy,
  createReactState,
  type ReactState,
} from './strategies';

// Telemetry (FOUNDATION for Phase 8 Learning)
export {
  StrategyTelemetry,
  FailureMemory,
  getStrategyTelemetry,
  createStrategyTelemetry,
  hashGoal,
  type StrategyMetrics,
  type StrategyAggregatedMetrics,
} from './strategy_telemetry';

// ============================================
// STRATEGY DRIFT PROTECTION (CRITICAL FOR LEARNING)
// ============================================

// Baseline Lock - Prevents runaway drift
export {
  StrategyBaselineLock,
  getStrategyBaselineLock,
  createStrategyBaselineLock,
  BASELINE_STRATEGY_SCORES,
  BASELINE_PATTERN_PREFERENCES,
  MAX_ADJUSTMENT_PERCENT,
  type StrategyAdjustment,
} from './strategy_baseline';

// Stability Guard - Requires minimum samples
export {
  StrategyStabilityGuard,
  getStrategyStabilityGuard,
  createStrategyStabilityGuard,
  MIN_SAMPLES_FOR_LEARNING,
  MIN_SAMPLES_FOR_PATTERN,
  type SampleBucket,
  type StabilityAssessment,
} from './strategy_stability_guard';

// Performance Store - Observation layer
export {
  StrategyPerformanceStore,
  getStrategyPerformanceStore,
  createStrategyPerformanceStore,
  calculateUnifiedObjectiveScore,
  DEFAULT_OBJECTIVE_WEIGHTS,
  type PerformanceRecord,
  type AggregatedPerformance,
  type PerformanceComparison,
  type UnifiedObjectiveScore,
} from './strategy_performance_store';

// Exploration Control - 5% controlled exploration
export {
  ExplorationControl,
  getExplorationControl,
  createExplorationControl,
  BASE_EXPLORATION_RATE,
  EXPLORATION_CONFIDENCE_THRESHOLD,
  type ExplorationRecord,
  type ExplorationDecision,
} from './exploration_control';

// ============================================
// AUTO-REGISTRATION HELPER
// ============================================

import { getStrategyRegistry } from './strategy_registry';
import { createFastStrategy } from './strategies/fast_strategy';
import { createDeepStrategy } from './strategies/deep_strategy';
import { createReactStrategy } from './strategies/react_strategy';

let registered = false;

/**
 * Register all built-in strategies
 * Call this once during initialization
 */
export function registerBuiltinStrategies(): void {
  if (registered) return;
  
  const registry = getStrategyRegistry();
  
  registry.register(createFastStrategy());
  registry.register(createDeepStrategy());
  registry.register(createReactStrategy());
  
  registered = true;
}

/**
 * Check if strategies are registered
 */
export function areStrategiesRegistered(): boolean {
  return registered;
}
