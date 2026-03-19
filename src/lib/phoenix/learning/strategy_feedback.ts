/**
 * Phoenix v4 - Strategy Feedback
 * 
 * TRANSFORMS OUTCOME + TELEMETRY → LEARNING SIGNAL
 * 
 * This module:
 * 1. Analyzes execution outcomes
 * 2. Calculates performance deltas
 * 3. Generates learning signals
 * 4. Validates signals against guards
 * 
 * Key Principle: Signals are SUGGESTIONS, not commands.
 * Learning Controller validates and applies them.
 */

import type {
  LearningObservation,
  LearningSignal,
  LearningConfig,
  AggregatedLearningMetrics,
} from './learning_types';
import { DEFAULT_LEARNING_CONFIG } from './learning_types';
import type { StrategyName, GoalPattern } from '../strategy';
import { getLearningMemory } from './learning_memory';
import { getLearningMetricsCalculator } from './learning_metrics';
import { getStrategyBaselineLock, BASELINE_STRATEGY_SCORES } from '../strategy/strategy_baseline';
import { getStrategyStabilityGuard } from '../strategy/strategy_stability_guard';

// ============================================
// FEEDBACK ANALYSIS RESULT
// ============================================

export interface FeedbackAnalysis {
  strategy: StrategyName;
  pattern?: GoalPattern;
  
  // Performance assessment
  performance: {
    current: number;       // Current normalized score
    baseline: number;      // Baseline expected score
    delta: number;         // current - baseline
    relativeDelta: number; // delta / baseline
  };
  
  // Trend assessment
  trend: {
    direction: 'improving' | 'stable' | 'declining';
    strength: number;      // 0-1, how strong the trend is
  };
  
  // Sample status
  samples: {
    count: number;
    required: number;
    enough: boolean;
  };
  
  // Stability status
  stability: {
    isStable: boolean;
    variance: number;
    score: number;
  };
  
  // Recommendation
  recommendation: {
    action: 'increase' | 'decrease' | 'none';
    magnitude: number;     // Suggested adjustment
    confidence: number;    // How confident in recommendation
    reason: string;
  };
}

// ============================================
// STRATEGY FEEDBACK PROCESSOR
// ============================================

export class StrategyFeedbackProcessor {
  private config: LearningConfig;
  private memory = getLearningMemory();
  private metrics = getLearningMetricsCalculator();
  private baselineLock = getStrategyBaselineLock();
  private stabilityGuard = getStrategyStabilityGuard();
  
  constructor(config: LearningConfig = DEFAULT_LEARNING_CONFIG) {
    this.config = config;
  }
  
  /**
   * Process a new observation and generate feedback
   * 
   * This is called after each strategy execution.
   * Returns a feedback analysis, NOT a direct adjustment.
   */
  processObservation(observation: LearningObservation): FeedbackAnalysis {
    const strategy = observation.strategy;
    const pattern = observation.goalPattern;
    
    // Get aggregated metrics
    const aggMetrics = this.memory.getAggregatedMetrics(strategy, pattern);
    
    // Get baseline
    const baselineScore = BASELINE_STRATEGY_SCORES[strategy] || 0.5;
    const effectiveScore = this.baselineLock.getEffectiveScore(strategy, pattern);
    
    // Current performance
    const currentScore = aggMetrics?.normalizedScore || observation.normalizedScore;
    const delta = currentScore - baselineScore;
    const relativeDelta = baselineScore !== 0 ? delta / baselineScore : 0;
    
    // Get stability assessment
    const stabilityAssessment = this.stabilityGuard.assess(strategy, pattern);
    
    // Calculate trend
    const trendDirection = aggMetrics?.qualityTrend || 'stable';
    const trendStrength = Math.abs(relativeDelta);
    
    // Sample status
    const sampleCount = aggMetrics?.sampleCount || 1;
    const requiredSamples = pattern ? this.config.minSamplesForPattern : this.config.minSamplesForUpdate;
    
    // Generate recommendation
    const recommendation = this.generateRecommendation(
      currentScore,
      baselineScore,
      effectiveScore,
      trendDirection,
      trendStrength,
      stabilityAssessment.isStable,
      sampleCount >= requiredSamples
    );
    
    return {
      strategy,
      pattern,
      performance: {
        current: currentScore,
        baseline: baselineScore,
        delta,
        relativeDelta,
      },
      trend: {
        direction: trendDirection,
        strength: trendStrength,
      },
      samples: {
        count: sampleCount,
        required: requiredSamples,
        enough: sampleCount >= requiredSamples,
      },
      stability: {
        isStable: stabilityAssessment.isStable,
        variance: stabilityAssessment.variance,
        score: stabilityAssessment.stabilityScore,
      },
      recommendation,
    };
  }
  
  /**
   * Generate recommendation based on performance
   */
  private generateRecommendation(
    currentScore: number,
    baselineScore: number,
    effectiveScore: number,
    trend: 'improving' | 'stable' | 'declining',
    trendStrength: number,
    isStable: boolean,
    hasEnoughSamples: boolean
  ): FeedbackAnalysis['recommendation'] {
    // Default: no adjustment
    let action: 'increase' | 'decrease' | 'none' = 'none';
    let magnitude = 0;
    let confidence = 0;
    let reason = 'Not enough data or unstable behavior';
    
    // Only recommend if stable and enough samples
    if (!isStable || !hasEnoughSamples) {
      return { action, magnitude, confidence, reason };
    }
    
    // Calculate performance relative to baseline
    const performanceRatio = currentScore / baselineScore;
    
    if (performanceRatio > 1.1 && trend !== 'declining') {
      // Performing better than baseline → suggest increase
      action = 'increase';
      magnitude = Math.min(0.1, (performanceRatio - 1) * 0.5); // Cap at 10%
      confidence = Math.min(0.9, trendStrength * 2);
      reason = `Performing ${(performanceRatio * 100 - 100).toFixed(1)}% above baseline`;
      
    } else if (performanceRatio < 0.9 && trend !== 'improving') {
      // Performing worse than baseline → suggest decrease
      action = 'decrease';
      magnitude = Math.min(0.1, (1 - performanceRatio) * 0.5); // Cap at 10%
      confidence = Math.min(0.9, trendStrength * 2);
      reason = `Performing ${((1 - performanceRatio) * 100).toFixed(1)}% below baseline`;
      
    } else {
      // Performing near baseline → no adjustment
      action = 'none';
      magnitude = 0;
      confidence = 0.5;
      reason = 'Performance within acceptable range';
    }
    
    return { action, magnitude, confidence, reason };
  }
  
  /**
   * Generate learning signal from feedback analysis
   * 
   * This is what Learning Controller receives.
   * Signal is validated against ALL guards.
   */
  generateSignal(analysis: FeedbackAnalysis): LearningSignal {
    const { strategy, pattern, recommendation, performance, trend, samples, stability } = analysis;
    
    // Calculate adjustment factor
    let adjustmentFactor = 0;
    if (recommendation.action === 'increase') {
      adjustmentFactor = recommendation.magnitude;
    } else if (recommendation.action === 'decrease') {
      adjustmentFactor = -recommendation.magnitude;
    }
    
    // Validate against guards
    const baselineStatus = this.baselineLock.getAdjustmentStatus(strategy, pattern);
    const stabilityAssessment = this.stabilityGuard.assess(strategy, pattern);
    
    // Check if adjustment is within limits
    const currentAdjustment = baselineStatus.adjustment;
    const proposedAdjustment = currentAdjustment + adjustmentFactor;
    
    const baselineOk = Math.abs(proposedAdjustment) <= this.config.maxAdjustmentPercent;
    const stabilityOk = stabilityAssessment.readyForLearning;
    const explorationOk = true; // Will be checked by ExplorationControl
    
    // Determine if signal should be applied
    const shouldApply = baselineOk && stabilityOk && explorationOk && recommendation.confidence > 0.5;
    
    return {
      strategy,
      goalPattern: pattern,
      adjustmentFactor,
      adjustmentDirection: recommendation.action,
      confidence: recommendation.confidence,
      sampleCount: samples.count,
      validationStatus: {
        baselineOk,
        stabilityOk,
        explorationOk,
      },
      reason: recommendation.reason,
      sourceMetrics: {
        averageQuality: performance.current,
        successRate: 0, // TODO: get from metrics
        normalizedScore: performance.current,
        averageCost: 0, // TODO: get from metrics
        trendDirection: trend.direction,
      },
      generatedAt: new Date(),
      shouldApply,
    };
  }
  
  /**
   * Process observation and generate signal (convenience method)
   */
  process(observation: LearningObservation): LearningSignal {
    const analysis = this.processObservation(observation);
    return this.generateSignal(analysis);
  }
  
  /**
   * Get feedback analysis for a strategy
   */
  analyzeStrategy(strategy: StrategyName, pattern?: GoalPattern): FeedbackAnalysis | null {
    const aggMetrics = this.memory.getAggregatedMetrics(strategy, pattern);
    if (!aggMetrics || aggMetrics.sampleCount === 0) {
      return null;
    }
    
    // Create a synthetic observation from aggregated metrics
    const syntheticObs: LearningObservation = {
      id: `synthetic-${Date.now()}`,
      timestamp: new Date(),
      strategy,
      goalPattern: pattern || 'unknown',
      goalHash: '',
      outcome: 'SUCCESS',
      success: aggMetrics.successRate > 0.5,
      qualityScore: aggMetrics.averageQuality,
      normalizedScore: aggMetrics.normalizedScore,
      executionCost: {
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: aggMetrics.totalTokens,
        modelUsed: '',
        modelClass: 'fast',
        estimatedCost: aggMetrics.averageCost,
        executionTimeMs: 0,
        latencyMs: 0,
        toolCalls: 0,
        toolErrors: 0,
        reasoningSteps: 0,
        reflectionCycles: 0,
        replans: 0,
      },
      reflectionsUsed: aggMetrics.averageReflections,
      correctionsApplied: aggMetrics.averageCorrections,
      toolsUsed: 0,
      iterations: 0,
      selectionConfidence: 0,
      wasExploration: false,
      recovered: false,
    };
    
    return this.processObservation(syntheticObs);
  }
  
  /**
   * Compare strategies and recommend best
   */
  compareAndRecommend(
    strategyA: StrategyName,
    strategyB: StrategyName,
    pattern?: GoalPattern
  ): {
    recommended: StrategyName;
    margin: number;
    reason: string;
  } {
    const analysisA = this.analyzeStrategy(strategyA, pattern);
    const analysisB = this.analyzeStrategy(strategyB, pattern);
    
    if (!analysisA && !analysisB) {
      // No data, use baseline
      const baselineA = BASELINE_STRATEGY_SCORES[strategyA];
      const baselineB = BASELINE_STRATEGY_SCORES[strategyB];
      return {
        recommended: baselineA >= baselineB ? strategyA : strategyB,
        margin: Math.abs(baselineA - baselineB),
        reason: 'No data available, using baseline scores',
      };
    }
    
    if (!analysisA) {
      return { recommended: strategyB, margin: 1, reason: 'No data for strategy A' };
    }
    
    if (!analysisB) {
      return { recommended: strategyA, margin: 1, reason: 'No data for strategy B' };
    }
    
    // Compare normalized scores
    const scoreA = analysisA.performance.current;
    const scoreB = analysisB.performance.current;
    
    if (scoreA > scoreB) {
      return {
        recommended: strategyA,
        margin: scoreA - scoreB,
        reason: `${strategyA} outperforms ${strategyB} by ${((scoreA - scoreB) * 100).toFixed(1)}%`,
      };
    } else if (scoreB > scoreA) {
      return {
        recommended: strategyB,
        margin: scoreB - scoreA,
        reason: `${strategyB} outperforms ${strategyA} by ${((scoreB - scoreA) * 100).toFixed(1)}%`,
      };
    } else {
      return {
        recommended: strategyA,
        margin: 0,
        reason: 'Both strategies perform equally',
      };
    }
  }
}

// ============================================
// SINGLETON INSTANCE
// ============================================

let feedbackInstance: StrategyFeedbackProcessor | null = null;

export function getStrategyFeedbackProcessor(): StrategyFeedbackProcessor {
  if (!feedbackInstance) {
    feedbackInstance = new StrategyFeedbackProcessor();
  }
  return feedbackInstance;
}

export function createStrategyFeedbackProcessor(config?: LearningConfig): StrategyFeedbackProcessor {
  return new StrategyFeedbackProcessor(config);
}
