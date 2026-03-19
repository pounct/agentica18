/**
 * Phoenix v4 - Strategy Performance Store
 * 
 * THE OBSERVATION LAYER before Learning.
 * 
 * Key Principle: OBSERVE BEFORE OPTIMIZE
 * 
 * This store collects and analyzes strategy performance data.
 * It does NOT make adjustments - it only observes.
 * 
 * Learning Phase 8 will USE this data, but this module
 * is pure observation and analysis.
 * 
 * Separation of concerns:
 * - Telemetry: Raw metrics collection
 * - Performance Store: Analysis and aggregation
 * - Learning (Phase 8): Adjustment decisions
 */

import type { 
  StrategyName, 
  StrategyOutcome,
  FailureType,
  ExecutionCost,
  GoalPattern,
} from './strategy';
import { 
  getStrategyTelemetry,
  type StrategyMetrics,
} from './strategy_telemetry';
import {
  getStrategyStabilityGuard,
  type StabilityAssessment,
} from './strategy_stability_guard';
import {
  getStrategyBaselineLock,
} from './strategy_baseline';

// ============================================
// PERFORMANCE RECORD
// ============================================

export interface PerformanceRecord {
  // Identification
  id: string;
  strategy: StrategyName;
  pattern: GoalPattern;
  goalHash: string;
  
  // Outcome
  outcome: StrategyOutcome;
  success: boolean;
  qualityScore: number;
  
  // Cost
  executionTime: number;
  iterations: number;
  tokensUsed?: number;
  estimatedCost?: number;
  
  // Behavior
  reflectionsUsed: number;
  corrections: number;
  toolsUsed: number;
  
  // Failure info
  failureType?: FailureType;
  recovered: boolean;
  
  // Timestamps
  startedAt: Date;
  completedAt: Date;
  
  // Context
  complexity: number;
  uncertainty: number;
  selectionConfidence: number;
}

// ============================================
// AGGREGATED PERFORMANCE
// ============================================

export interface AggregatedPerformance {
  strategy: StrategyName;
  pattern?: GoalPattern;
  
  // Sample info
  sampleCount: number;
  dateRange: {
    start: Date;
    end: Date;
  };
  
  // Success metrics
  successRate: number;
  outcomeBreakdown: Record<StrategyOutcome, number>;
  
  // Quality metrics
  averageQuality: number;
  qualityTrend: 'improving' | 'stable' | 'declining';
  
  // Efficiency metrics
  averageTime: number;
  averageIterations: number;
  timeTrend: 'faster' | 'stable' | 'slower';
  
  // Cost metrics
  averageCost: number;
  totalTokens: number;
  costEfficiency: number;  // quality per cost
  
  // Behavior metrics
  averageReflections: number;
  averageCorrections: number;
  recoveryRate: number;    // failures that recovered
  
  // Stability
  stabilityScore: number;
  isStable: boolean;
  
  // Learning readiness
  readyForLearning: boolean;
  samplesToLearning: number;
  
  // Comparison to baseline
  baselineComparison: {
    baselineScore: number;
    effectiveScore: number;
    adjustment: number;
    performanceDelta: number;  // actual vs expected
  };
}

// ============================================
// PERFORMANCE COMPARISON
// ============================================

export interface PerformanceComparison {
  strategies: Array<{
    strategy: StrategyName;
    successRate: number;
    qualityScore: number;
    normalizedScore: number;
    costEfficiency: number;
    rank: number;
  }>;
  
  bestForQuality: StrategyName;
  bestForSpeed: StrategyName;
  bestForCost: StrategyName;
  bestOverall: StrategyName;
  
  insights: string[];
}

// ============================================
// UNIFIED OBJECTIVE SCORE
// ============================================

/**
 * Unified Objective Score
 * 
 * CRITICAL for Phase 8/9 coupling.
 * 
 * Learning and Gateway must use the SAME objective.
 * Otherwise they optimize different things and create conflict.
 * 
 * Formula:
 *   objectiveScore = 
 *     0.40 * quality +
 *     0.25 * success +
 *     0.20 * costEfficiency +
 *     0.15 * speed
 */
export interface UnifiedObjectiveScore {
  // Components
  qualityComponent: number;
  successComponent: number;
  costEfficiencyComponent: number;
  speedComponent: number;
  
  // Weights
  weights: {
    quality: number;
    success: number;
    costEfficiency: number;
    speed: number;
  };
  
  // Final score
  score: number;
  
  // For debugging
  breakdown: string;
}

// Default weights
export const DEFAULT_OBJECTIVE_WEIGHTS = {
  quality: 0.40,
  success: 0.25,
  costEfficiency: 0.20,
  speed: 0.15,
};

/**
 * Calculate Unified Objective Score
 */
export function calculateUnifiedObjectiveScore(
  qualityScore: number,
  success: boolean,
  costEfficiency: number,  // quality per cost unit
  speedScore: number,      // 0-1, 1 = fastest
  weights = DEFAULT_OBJECTIVE_WEIGHTS
): UnifiedObjectiveScore {
  const qualityComponent = qualityScore;
  const successComponent = success ? 1 : 0;
  const costEfficiencyComponent = Math.min(1, costEfficiency);
  const speedComponent = speedScore;
  
  const score = 
    weights.quality * qualityComponent +
    weights.success * successComponent +
    weights.costEfficiency * costEfficiencyComponent +
    weights.speed * speedComponent;
  
  const breakdown = 
    `Quality: ${(qualityComponent * 100).toFixed(0)}% (${(weights.quality * 100).toFixed(0)}% weight) + ` +
    `Success: ${(successComponent * 100).toFixed(0)}% (${(weights.success * 100).toFixed(0)}% weight) + ` +
    `Cost: ${(costEfficiencyComponent * 100).toFixed(0)}% (${(weights.costEfficiency * 100).toFixed(0)}% weight) + ` +
    `Speed: ${(speedComponent * 100).toFixed(0)}% (${(weights.speed * 100).toFixed(0)}% weight)`;
  
  return {
    qualityComponent,
    successComponent,
    costEfficiencyComponent,
    speedComponent,
    weights,
    score,
    breakdown,
  };
}

// ============================================
// STRATEGY PERFORMANCE STORE
// ============================================

export class StrategyPerformanceStore {
  private records: Map<string, PerformanceRecord> = new Map();
  private aggregated: Map<string, AggregatedPerformance> = new Map();
  private maxRecords: number = 5000;
  
  // References to other components
  private telemetry = getStrategyTelemetry();
  private stabilityGuard = getStrategyStabilityGuard();
  private baselineLock = getStrategyBaselineLock();
  
  /**
   * Record a performance
   * 
   * This is called after each strategy execution.
   * Stores the record and updates aggregations.
   */
  record(record: PerformanceRecord): void {
    // Store the record
    this.records.set(record.id, record);
    
    // Trim old records
    if (this.records.size > this.maxRecords) {
      const keys = Array.from(this.records.keys()).slice(0, this.records.size - this.maxRecords);
      for (const key of keys) {
        this.records.delete(key);
      }
    }
    
    // Record in stability guard
    this.stabilityGuard.recordSample(
      record.strategy,
      record.success,
      record.qualityScore,
      record.executionTime,
      record.pattern
    );
    
    // Update aggregations
    this.updateAggregations(record);
  }
  
  /**
   * Create record from strategy metrics
   */
  createRecordFromMetrics(metrics: StrategyMetrics, goalHash: string): PerformanceRecord {
    return {
      id: `${metrics.strategyName}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      strategy: metrics.strategyName,
      pattern: metrics.goalPattern as GoalPattern,
      goalHash,
      
      outcome: metrics.outcome,
      success: metrics.success,
      qualityScore: metrics.qualityScore,
      
      executionTime: metrics.executionTime,
      iterations: metrics.iterations,
      tokensUsed: metrics.cost?.totalTokens,
      estimatedCost: metrics.cost?.estimatedCost,
      
      reflectionsUsed: metrics.reflectionsUsed,
      corrections: metrics.corrections,
      toolsUsed: metrics.toolsUsed,
      
      failureType: metrics.failure?.type,
      recovered: metrics.outcome === 'RECOVERED_FAILURE',
      
      startedAt: new Date(metrics.timestamp.getTime() - metrics.executionTime),
      completedAt: metrics.timestamp,
      
      complexity: metrics.complexity,
      uncertainty: 0, // Would need to be passed
      selectionConfidence: metrics.confidence,
    };
  }
  
  /**
   * Update aggregations after recording
   */
  private updateAggregations(record: PerformanceRecord): void {
    // Update global strategy aggregation
    this.updateStrategyAggregation(record.strategy, undefined, record);
    
    // Update pattern-specific aggregation
    this.updateStrategyAggregation(record.strategy, record.pattern, record);
  }
  
  /**
   * Update strategy aggregation
   */
  private updateStrategyAggregation(
    strategy: StrategyName, 
    pattern: GoalPattern | undefined,
    record: PerformanceRecord
  ): void {
    const key = pattern ? `${strategy}:${pattern}` : strategy;
    let agg = this.aggregated.get(key);
    
    if (!agg) {
      const emptyOutcomes: Record<StrategyOutcome, number> = {
        SUCCESS: 0,
        PARTIAL_SUCCESS: 0,
        FAILURE: 0,
        RECOVERED_FAILURE: 0,
        TIMEOUT: 0,
        CANCELLED: 0,
      };
      
      agg = {
        strategy,
        pattern,
        sampleCount: 0,
        dateRange: { start: record.startedAt, end: record.completedAt },
        successRate: 0,
        outcomeBreakdown: { ...emptyOutcomes },
        averageQuality: 0,
        qualityTrend: 'stable',
        averageTime: 0,
        averageIterations: 0,
        timeTrend: 'stable',
        averageCost: 0,
        totalTokens: 0,
        costEfficiency: 0,
        averageReflections: 0,
        averageCorrections: 0,
        recoveryRate: 0,
        stabilityScore: 0,
        isStable: false,
        readyForLearning: false,
        samplesToLearning: 0,
        baselineComparison: {
          baselineScore: 0,
          effectiveScore: 0,
          adjustment: 0,
          performanceDelta: 0,
        },
      };
    }
    
    // Update counts
    agg.sampleCount++;
    agg.dateRange.end = record.completedAt;
    
    // Update outcome breakdown
    agg.outcomeBreakdown[record.outcome]++;
    
    // Update metrics (exponential moving average)
    const alpha = 0.1;
    agg.successRate = alpha * (record.success ? 1 : 0) + (1 - alpha) * agg.successRate;
    agg.averageQuality = alpha * record.qualityScore + (1 - alpha) * agg.averageQuality;
    agg.averageTime = alpha * record.executionTime + (1 - alpha) * agg.averageTime;
    agg.averageIterations = alpha * record.iterations + (1 - alpha) * agg.averageIterations;
    agg.averageReflections = alpha * record.reflectionsUsed + (1 - alpha) * agg.averageReflections;
    agg.averageCorrections = alpha * record.corrections + (1 - alpha) * agg.averageCorrections;
    
    if (record.estimatedCost) {
      agg.averageCost = alpha * record.estimatedCost + (1 - alpha) * agg.averageCost;
    }
    if (record.tokensUsed) {
      agg.totalTokens += record.tokensUsed;
    }
    
    // Calculate cost efficiency
    agg.costEfficiency = agg.averageCost > 0 ? agg.averageQuality / agg.averageCost : 1;
    
    // Update recovery rate
    const failures = agg.outcomeBreakdown.FAILURE + agg.outcomeBreakdown.RECOVERED_FAILURE;
    agg.recoveryRate = failures > 0 ? agg.outcomeBreakdown.RECOVERED_FAILURE / failures : 0;
    
    // Get stability from guard
    const assessment = this.stabilityGuard.assess(strategy, pattern);
    agg.stabilityScore = assessment.stabilityScore;
    agg.isStable = assessment.isStable;
    agg.readyForLearning = assessment.readyForLearning;
    agg.samplesToLearning = Math.max(0, (pattern ? 10 : 30) - agg.sampleCount);
    
    // Update baseline comparison
    const baselineStatus = this.baselineLock.getAdjustmentStatus(strategy, pattern);
    agg.baselineComparison = {
      baselineScore: baselineStatus.baseline,
      effectiveScore: baselineStatus.effective,
      adjustment: baselineStatus.adjustment,
      performanceDelta: agg.averageQuality - baselineStatus.baseline,
    };
    
    this.aggregated.set(key, agg);
  }
  
  /**
   * Get aggregated performance for a strategy
   */
  getAggregated(strategy: StrategyName, pattern?: GoalPattern): AggregatedPerformance | undefined {
    const key = pattern ? `${strategy}:${pattern}` : strategy;
    return this.aggregated.get(key);
  }
  
  /**
   * Get all aggregated performances
   */
  getAllAggregated(): Map<string, AggregatedPerformance> {
    return new Map(this.aggregated);
  }
  
  /**
   * Compare strategies
   */
  compareStrategies(): PerformanceComparison {
    const strategies: PerformanceComparison['strategies'] = [];
    const insights: string[] = [];
    
    const strategyNames: StrategyName[] = ['fast', 'deep', 'react', 'research', 'verification'];
    
    for (const strategy of strategyNames) {
      const agg = this.aggregated.get(strategy);
      if (agg && agg.sampleCount >= 5) {
        const unifiedScore = calculateUnifiedObjectiveScore(
          agg.averageQuality,
          agg.successRate > 0.5,
          agg.costEfficiency,
          1 / (1 + agg.averageTime / 1000) // Normalize speed
        );
        
        strategies.push({
          strategy,
          successRate: agg.successRate,
          qualityScore: agg.averageQuality,
          normalizedScore: unifiedScore.score,
          costEfficiency: agg.costEfficiency,
          rank: 0, // Set below
        });
      }
    }
    
    // Sort by normalized score and assign ranks
    strategies.sort((a, b) => b.normalizedScore - a.normalizedScore);
    strategies.forEach((s, i) => s.rank = i + 1);
    
    // Determine best for each category
    let bestForQuality: StrategyName = 'deep';
    let bestForSpeed: StrategyName = 'fast';
    let bestForCost: StrategyName = 'fast';
    let bestOverall: StrategyName = 'deep';
    
    if (strategies.length > 0) {
      const sortedByQuality = [...strategies].sort((a, b) => b.qualityScore - a.qualityScore);
      const sortedBySpeed = [...strategies].sort((a, b) => b.successRate - a.successRate); // Use success as proxy
      const sortedByCost = [...strategies].sort((a, b) => b.costEfficiency - a.costEfficiency);
      
      bestForQuality = sortedByQuality[0]?.strategy || 'deep';
      bestForSpeed = sortedBySpeed[0]?.strategy || 'fast';
      bestForCost = sortedByCost[0]?.strategy || 'fast';
      bestOverall = strategies[0]?.strategy || 'deep';
    }
    
    // Generate insights
    if (strategies.length > 0) {
      const top = strategies[0];
      insights.push(`${top.strategy} is the top performer with ${(top.normalizedScore * 100).toFixed(0)}% unified score`);
      
      const qualityLeader = strategies.find(s => s.strategy === bestForQuality);
      if (qualityLeader && qualityLeader.strategy !== top.strategy) {
        insights.push(`${bestForQuality} leads in quality (${(qualityLeader.qualityScore * 100).toFixed(0)}%)`);
      }
      
      const readyCount = Array.from(this.aggregated.values()).filter(a => a.readyForLearning).length;
      if (readyCount < 3) {
        insights.push(`Learning not ready: only ${readyCount}/5 strategies have enough stable samples`);
      }
    }
    
    return {
      strategies,
      bestForQuality,
      bestForSpeed,
      bestForCost,
      bestOverall,
      insights,
    };
  }
  
  /**
   * Get recommendations for a pattern
   */
  getRecommendationForPattern(pattern: GoalPattern): {
    recommended: StrategyName;
    confidence: number;
    alternatives: StrategyName[];
    reason: string;
  } {
    const candidates: Array<{
      strategy: StrategyName;
      score: number;
      samples: number;
    }> = [];
    
    for (const strategy of ['fast', 'deep', 'react', 'research', 'verification'] as StrategyName[]) {
      const agg = this.aggregated.get(`${strategy}:${pattern}`);
      if (agg && agg.sampleCount >= 3) {
        const unifiedScore = calculateUnifiedObjectiveScore(
          agg.averageQuality,
          agg.successRate > 0.5,
          agg.costEfficiency,
          1 / (1 + agg.averageTime / 1000)
        );
        
        candidates.push({
          strategy,
          score: unifiedScore.score,
          samples: agg.sampleCount,
        });
      }
    }
    
    if (candidates.length === 0) {
      // No data, return default
      const defaults: Record<GoalPattern, StrategyName> = {
        simple_query: 'fast',
        complex_analysis: 'deep',
        exploration: 'react',
        research: 'research',
        verification: 'verification',
        creation: 'deep',
        optimization: 'deep',
        unknown: 'react',
      };
      
      return {
        recommended: defaults[pattern] || 'react',
        confidence: 0.5,
        alternatives: ['react'],
        reason: 'No performance data available, using default recommendation',
      };
    }
    
    candidates.sort((a, b) => b.score - a.score);
    
    const top = candidates[0];
    const confidence = top.samples >= 10 ? 0.8 : 0.5 + (top.samples / 20);
    
    return {
      recommended: top.strategy,
      confidence: Math.min(1, confidence),
      alternatives: candidates.slice(1, 3).map(c => c.strategy),
      reason: `${top.strategy} has ${(top.score * 100).toFixed(0)}% unified score over ${top.samples} samples`,
    };
  }
  
  /**
   * Get performance report
   */
  getPerformanceReport(): {
    summary: string;
    totalRecords: number;
    strategies: Array<{
      strategy: StrategyName;
      samples: number;
      successRate: number;
      quality: number;
      readyForLearning: boolean;
    }>;
    patterns: Array<{
      pattern: string;
      samples: number;
      bestStrategy: StrategyName;
    }>;
    insights: string[];
  } {
    const strategies: Array<{
      strategy: StrategyName;
      samples: number;
      successRate: number;
      quality: number;
      readyForLearning: boolean;
    }> = [];
    
    const patterns: Map<string, { samples: number; bestStrategy: StrategyName; bestScore: number }> = new Map();
    
    for (const [key, agg] of this.aggregated) {
      if (!key.includes(':')) {
        // Strategy-level aggregation
        strategies.push({
          strategy: agg.strategy,
          samples: agg.sampleCount,
          successRate: agg.successRate,
          quality: agg.averageQuality,
          readyForLearning: agg.readyForLearning,
        });
      } else {
        // Pattern-level aggregation
        if (agg.pattern) {
          const existing = patterns.get(agg.pattern);
          if (!existing || agg.averageQuality > existing.bestScore) {
            patterns.set(agg.pattern, {
              samples: agg.sampleCount,
              bestStrategy: agg.strategy,
              bestScore: agg.averageQuality,
            });
          }
        }
      }
    }
    
    // Generate insights
    const insights: string[] = [];
    const comparison = this.compareStrategies();
    insights.push(...comparison.insights);
    
    const readyCount = strategies.filter(s => s.readyForLearning).length;
    if (readyCount >= 3) {
      insights.push(`Learning system ready: ${readyCount}/5 strategies have sufficient data`);
    }
    
    const summary = `${this.records.size} records, ${strategies.length} strategies tracked, ${readyCount} ready for learning`;
    
    return {
      summary,
      totalRecords: this.records.size,
      strategies: strategies.sort((a, b) => b.samples - a.samples),
      patterns: Array.from(patterns.entries()).map(([pattern, data]) => ({
        pattern,
        samples: data.samples,
        bestStrategy: data.bestStrategy,
      })),
      insights,
    };
  }
  
  /**
   * Clear all data
   */
  clear(): void {
    this.records.clear();
    this.aggregated.clear();
  }
  
  /**
   * Export state
   */
  exportState(): {
    records: PerformanceRecord[];
    aggregated: Record<string, AggregatedPerformance>;
  } {
    return {
      records: Array.from(this.records.values()),
      aggregated: Object.fromEntries(this.aggregated),
    };
  }
}

// ============================================
// SINGLETON INSTANCE
// ============================================

let performanceStoreInstance: StrategyPerformanceStore | null = null;

export function getStrategyPerformanceStore(): StrategyPerformanceStore {
  if (!performanceStoreInstance) {
    performanceStoreInstance = new StrategyPerformanceStore();
  }
  return performanceStoreInstance;
}

export function createStrategyPerformanceStore(): StrategyPerformanceStore {
  return new StrategyPerformanceStore();
}
