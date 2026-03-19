/**
 * Phoenix v4 - Phase 8 Learning Layer
 * 
 * SECURE LEARNING ARCHITECTURE
 * 
 * Key Principle: OBSERVE → MEASURE → COMPARE → ADAPT
 * 
 * Learning NEVER adjusts directly. It always goes through:
 * 1. BaselineLock (±15% max)
 * 2. StabilityGuard (30 samples min)
 * 3. ExplorationControl (5% exploration)
 * 
 * This layer:
 * - Observes strategy performance
 * - Calculates learning signals
 * - Applies adjustments SAFELY
 * - Tracks learning history
 */

// Types
export type {
  LearningConfig,
  LearningObservation,
  LearningSignal,
  LearningResult,
  AggregatedLearningMetrics,
  LearningState,
  LearningHealthReport,
  LearningInjectionPoints,
} from './learning_types';

export { DEFAULT_LEARNING_CONFIG } from './learning_types';

// Core Components
export {
  LearningMemory,
  getLearningMemory,
  createLearningMemory,
} from './learning_memory';

export {
  LearningMetricsCalculator,
  RollingAverage,
  TrendCalculator,
  AnomalyDetector,
  getLearningMetricsCalculator,
  createLearningMetricsCalculator,
} from './learning_metrics';

export {
  StrategyFeedbackProcessor,
  getStrategyFeedbackProcessor,
  createStrategyFeedbackProcessor,
  type FeedbackAnalysis,
} from './strategy_feedback';

export {
  LearningController,
  getLearningController,
  createLearningController,
} from './learning_controller';

export {
  LearningExplorationManager,
  getLearningExplorationManager,
  createLearningExplorationManager,
  type ExplorationRecommendation,
} from './learning_exploration';

// Safety Guards (Phase 8.5 - Critical Additions)
export {
  AdaptationRateGuard,
  getAdaptationRateGuard,
  createAdaptationRateGuard,
  type AdaptationRecord,
  type AdaptationRateConfig,
  type AdaptationCheckResult,
  type StrategyAdaptationState,
  DEFAULT_ADAPTATION_RATE_CONFIG,
} from './adaptation_rate_guard';

export {
  SignalDecayCalculator,
  getSignalDecayCalculator,
  createSignalDecayCalculator,
  calculateSignalDecay,
  isSignalFresh,
  getSignalAgeLabel,
  type DecayConfig,
  type DecayResult,
  type SignalWithDecay,
  DEFAULT_DECAY_CONFIG,
} from './signal_decay';

export {
  LearningFreezeMode,
  getLearningFreezeMode,
  createLearningFreezeMode,
  isLearningFrozen,
  freezeLearning,
  unfreezeLearning,
  type FreezeLevel,
  type FreezeConfig,
  type FreezeStatistics,
  type BlockedOperation,
  DEFAULT_FREEZE_CONFIG,
} from './learning_freeze_mode';

// ============================================
// CONVENIENCE EXPORTS
// ============================================

/**
 * Initialize Phase 8 Learning
 * 
 * This sets up the learning layer with default configuration.
 * Call this once during Phoenix initialization.
 */
export function initializeLearning(): {
  memory: ReturnType<typeof getLearningMemory>;
  metrics: ReturnType<typeof getLearningMetricsCalculator>;
  feedback: ReturnType<typeof getStrategyFeedbackProcessor>;
  controller: ReturnType<typeof getLearningController>;
  exploration: ReturnType<typeof getLearningExplorationManager>;
} {
  return {
    memory: getLearningMemory(),
    metrics: getLearningMetricsCalculator(),
    feedback: getStrategyFeedbackProcessor(),
    controller: getLearningController(),
    exploration: getLearningExplorationManager(),
  };
}

/**
 * Get learning system status
 */
export function getLearningStatus(): {
  enabled: boolean;
  health: ReturnType<LearningController['getHealthReport']>;
  statistics: ReturnType<LearningController['getStatistics']>;
  exploration: ReturnType<LearningExplorationManager['getStatistics']>;
} {
  const controller = getLearningController();
  const exploration = getLearningExplorationManager();
  
  return {
    enabled: controller.isEnabled(),
    health: controller.getHealthReport(),
    statistics: controller.getStatistics(),
    exploration: exploration.getStatistics(),
  };
}

// Import types for convenience exports
import type { LearningController } from './learning_controller';
import type { LearningExplorationManager } from './learning_exploration';
