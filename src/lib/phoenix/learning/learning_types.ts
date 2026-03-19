/**
 * Phoenix v4 - Phase 8 Learning Types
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
 * This module defines ALL types for Phase 8 Learning.
 */

import type { 
  StrategyName, 
  StrategyOutcome, 
  GoalPattern,
  ExecutionCost,
  ModelClass,
} from '../strategy';

// ============================================
// LEARNING CONFIGURATION
// ============================================

/**
 * Learning Configuration
 * 
 * These are the SAFE parameters for learning.
 * They MUST respect the protections from Phase 7+.
 */
export interface LearningConfig {
  // Adjustment limits (MUST match BaselineLock)
  maxAdjustmentPercent: number;    // 15% max
  
  // Sample requirements (MUST match StabilityGuard)
  minSamplesForUpdate: number;     // 30 samples minimum
  minSamplesForPattern: number;    // 10 samples for pattern-specific
  
  // Exploration rate (MUST match ExplorationControl)
  explorationRate: number;         // 5% max
  
  // Objective score weights (MUST match Unified Objective Score)
  objectiveScoreWeights: {
    quality: number;       // 0.40
    success: number;       // 0.25
    costEfficiency: number; // 0.20
    speed: number;         // 0.15
  };
  
  // Learning rate (how fast to adapt)
  learningRate: number;           // 0.1 (10% weight to new observations)
  
  // Decay settings
  adjustmentDecayRate: number;    // 0.05 (5% per day)
  observationMaxAge: number;      // ms - max age of observations
  
  // Anomaly detection
  anomalyThreshold: number;       // 2.0 standard deviations
}

/**
 * Default Learning Configuration
 * 
 * These values are SAFE and respect all Phase 7+ protections.
 */
export const DEFAULT_LEARNING_CONFIG: LearningConfig = {
  maxAdjustmentPercent: 0.15,      // ±15% max (matches BaselineLock)
  minSamplesForUpdate: 30,         // 30 samples (matches StabilityGuard)
  minSamplesForPattern: 10,        // 10 for pattern-specific
  explorationRate: 0.05,           // 5% (matches ExplorationControl)
  objectiveScoreWeights: {
    quality: 0.40,
    success: 0.25,
    costEfficiency: 0.20,
    speed: 0.15,
  },
  learningRate: 0.1,               // 10% weight to new observations
  adjustmentDecayRate: 0.05,       // 5% decay per day
  observationMaxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  anomalyThreshold: 2.0,           // 2 standard deviations
};

// ============================================
// LEARNING OBSERVATION
// ============================================

/**
 * Learning Observation
 * 
 * The raw data collected after each strategy execution.
 * This is the INPUT to the learning system.
 */
export interface LearningObservation {
  // Identification
  id: string;
  timestamp: Date;
  
  // Context
  strategy: StrategyName;
  goalPattern: GoalPattern;
  goalHash: string;
  
  // Outcome
  outcome: StrategyOutcome;
  success: boolean;
  qualityScore: number;          // 0-1
  
  // Normalized score (CRITICAL for cross-strategy comparison)
  normalizedScore: number;       // 0-1, calculated via Unified Objective Score
  
  // Execution cost (CRITICAL for Gateway coupling)
  executionCost: ExecutionCost;
  
  // Behavior metrics
  reflectionsUsed: number;
  correctionsApplied: number;
  toolsUsed: number;
  iterations: number;
  
  // Model info (for Gateway coupling)
  modelUsed?: string;
  modelClass?: ModelClass;
  
  // Execution profile
  executionProfile?: {
    reasoningDepth: 'low' | 'medium' | 'high';
    explorationLevel: 'low' | 'medium' | 'high';
    verificationLevel: 'low' | 'medium' | 'high';
  };
  
  // Selection context
  selectionConfidence: number;
  wasExploration: boolean;
  
  // Failure info (if applicable)
  failureType?: string;
  recovered: boolean;
}

// ============================================
// LEARNING SIGNAL
// ============================================

/**
 * Learning Signal
 * 
 * The computed signal for strategy adjustment.
 * This is what the Learning Controller receives and validates.
 * 
 * CRITICAL: Signal is NOT applied directly.
 * It must pass through ALL guards.
 */
export interface LearningSignal {
  // Target
  strategy: StrategyName;
  goalPattern?: GoalPattern;     // If pattern-specific
  
  // Adjustment
  adjustmentFactor: number;      // ±% to adjust
  adjustmentDirection: 'increase' | 'decrease' | 'none';
  
  // Confidence
  confidence: number;            // How confident in this adjustment
  sampleCount: number;           // How many samples this is based on
  
  // Validation status
  validationStatus: {
    baselineOk: boolean;         // Within ±15% limit?
    stabilityOk: boolean;        // Enough samples?
    explorationOk: boolean;      // Within exploration budget?
  };
  
  // Reason
  reason: string;                // Why this adjustment is suggested
  
  // Source metrics
  sourceMetrics: {
    averageQuality: number;
    successRate: number;
    normalizedScore: number;
    averageCost: number;
    trendDirection: 'improving' | 'stable' | 'declining';
  };
  
  // Timestamp
  generatedAt: Date;
  
  // Whether this signal should be applied
  shouldApply: boolean;
}

// ============================================
// LEARNING RESULT
// ============================================

/**
 * Learning Result
 * 
 * The outcome of attempting to apply a learning signal.
 */
export interface LearningResult {
  // Identification
  signalId: string;
  timestamp: Date;
  
  // Outcome
  applied: boolean;
  actualAdjustment: number;      // What was actually applied (may differ from requested)
  
  // If not applied, why?
  rejectionReason?: string;
  
  // New state after adjustment
  newState?: {
    baselineScore: number;
    previousAdjustment: number;
    newAdjustment: number;
    effectiveScore: number;
  };
  
  // Health status
  healthWarning?: string;
}

// ============================================
// AGGREGATED LEARNING METRICS
// ============================================

/**
 * Aggregated Learning Metrics
 * 
 * Computed from all observations for a strategy/pattern.
 */
export interface AggregatedLearningMetrics {
  // Identification
  strategy: StrategyName;
  goalPattern?: GoalPattern;
  
  // Sample info
  sampleCount: number;
  dateRange: {
    start: Date;
    end: Date;
  };
  
  // Core metrics
  successRate: number;
  averageQuality: number;
  normalizedScore: number;       // Unified Objective Score
  
  // Outcome breakdown
  outcomeBreakdown: Record<StrategyOutcome, number>;
  
  // Trends
  qualityTrend: 'improving' | 'stable' | 'declining';
  successTrend: 'improving' | 'stable' | 'declining';
  costTrend: 'improving' | 'stable' | 'declining';
  
  // Cost metrics
  averageCost: number;
  totalTokens: number;
  costEfficiency: number;        // quality per cost
  
  // Behavior metrics
  averageReflections: number;
  averageCorrections: number;
  recoveryRate: number;
  
  // Stability
  qualityVariance: number;
  stabilityScore: number;
  isStable: boolean;
  
  // Learning readiness
  readyForLearning: boolean;
  
  // Anomaly detection
  hasAnomalies: boolean;
  anomalyDetails?: string[];
}

// ============================================
// LEARNING STATE
// ============================================

/**
 * Learning State
 * 
 * The complete state of the learning system.
 * Can be persisted and restored.
 */
export interface LearningState {
  // Version
  version: string;
  
  // Configuration
  config: LearningConfig;
  
  // Observations (raw data)
  observationCount: number;
  observations: LearningObservation[];
  
  // Aggregated metrics
  aggregatedMetrics: Map<string, AggregatedLearningMetrics>;
  
  // Learning history
  adjustmentHistory: Array<{
    signal: LearningSignal;
    result: LearningResult;
    timestamp: Date;
  }>;
  
  // Health status
  healthStatus: {
    overall: 'healthy' | 'warning' | 'critical';
    warnings: string[];
    lastHealthCheck: Date;
  };
  
  // Statistics
  statistics: {
    totalObservations: number;
    totalAdjustments: number;
    successfulAdjustments: number;
    rejectedAdjustments: number;
    averageAdjustmentSize: number;
  };
}

// ============================================
// LEARNING HEALTH REPORT
// ============================================

/**
 * Learning Health Report
 * 
 * Status of the learning system.
 */
export interface LearningHealthReport {
  // Overall status
  status: 'healthy' | 'warning' | 'critical';
  
  // Component status
  components: {
    memory: {
      status: 'ok' | 'warning' | 'error';
      observationCount: number;
      maxObservations: number;
    };
    metrics: {
      status: 'ok' | 'warning' | 'error';
      strategiesTracked: number;
      readyForLearning: number;
    };
    controller: {
      status: 'ok' | 'warning' | 'error';
      recentAdjustments: number;
      rejectedAdjustments: number;
    };
    baselineGuard: {
      status: 'ok' | 'warning' | 'error';
      strategiesNearLimit: number;
    };
    stabilityGuard: {
      status: 'ok' | 'warning' | 'error';
      strategiesWithEnoughSamples: number;
    };
    explorationControl: {
      status: 'ok' | 'warning' | 'error';
      currentRate: number;
    };
  };
  
  // Warnings
  warnings: Array<{
    component: string;
    message: string;
    severity: 'low' | 'medium' | 'high';
  }>;
  
  // Recommendations
  recommendations: string[];
  
  // Timestamp
  generatedAt: Date;
}

// ============================================
// LEARNING INJECTION POINTS
// ============================================

/**
 * Learning Injection Points
 * 
 * Where learning integrates with Phoenix.
 */
export interface LearningInjectionPoints {
  // After step completion
  afterStepCompletion: (observation: LearningObservation) => void;
  
  // Before strategy selection
  beforeStrategySelection: (goal: string, pattern: GoalPattern) => void;
  
  // In reflection loop
  inReflectionLoop: (metrics: AggregatedLearningMetrics) => void;
  
  // For gateway coupling
  forGatewayCoupling: (strategy: StrategyName) => AggregatedLearningMetrics | null;
}
