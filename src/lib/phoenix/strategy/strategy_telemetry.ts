/**
 * Phoenix v4 - Strategy Telemetry
 * 
 * FOUNDATION for Phase 8 Learning.
 * 
 * Without telemetry, learning is blind.
 * This tracks strategy effectiveness for future auto-tuning.
 * 
 * CRITICAL FEATURES:
 * - Normalized scores for cross-strategy comparison
 * - Failure memory (not just success tracking)
 * - Execution cost tracking for Phase 9 Gateway
 * - Strategy outcome classification
 */

import type { 
  StrategyName, 
  StrategyOutcome,
  FailureType,
  FailureRecord,
  ExecutionCost,
  NormalizedScore,
  ScoreWeights,
} from './strategy';
import { 
  calculateNormalizedScore,
  DEFAULT_SCORE_WEIGHTS,
} from './strategy';

// ============================================
// ENHANCED STRATEGY EXECUTION METRICS
// ============================================

export interface StrategyMetrics {
  // Identity
  strategyName: StrategyName;
  
  // Outcome classification (CRITICAL FOR LEARNING)
  outcome: StrategyOutcome;
  
  // Execution
  executionTime: number;       // ms
  iterations: number;
  stepsCompleted: number;
  
  // Quality
  success: boolean;
  qualityScore: number;        // 0-1
  
  // Normalized score (CRITICAL FOR CROSS-STRATEGY COMPARISON)
  normalizedScore: NormalizedScore;
  
  // Cognitive behavior
  reflectionsUsed: number;
  corrections: number;         // replans
  toolsUsed: number;
  
  // Selection info
  confidence: number;          // Selection confidence
  complexity: number;          // Goal complexity
  
  // Execution cost (CRITICAL FOR PHASE 9 GATEWAY)
  cost?: ExecutionCost;
  
  // Failure info (if applicable)
  failure?: FailureRecord;
  
  // Timestamp
  timestamp: Date;
  
  // Goal fingerprint (for pattern matching)
  goalPattern: string;
  goalHash: string;
}

// ============================================
// FAILURE MEMORY (CRITICAL FOR LEARNING)
// ============================================

/**
 * Failure Memory - Track what DOESN'T work
 * 
 * Most agents only track success. But intelligence = avoiding errors.
 */
export class FailureMemory {
  private failures: FailureRecord[] = [];
  private maxFailures: number = 500;
  
  /**
   * Record a failure
   */
  record(failure: FailureRecord): void {
    this.failures.push(failure);
    
    // Trim old failures
    if (this.failures.length > this.maxFailures) {
      this.failures = this.failures.slice(-this.maxFailures);
    }
  }
  
  /**
   * Get all failures
   */
  getAll(): FailureRecord[] {
    return [...this.failures];
  }
  
  /**
   * Get failures by type
   */
  getByType(type: FailureType): FailureRecord[] {
    return this.failures.filter(f => f.type === type);
  }
  
  /**
   * Get failures by strategy
   */
  getByStrategy(strategy: StrategyName): FailureRecord[] {
    return this.failures.filter(f => f.strategy === strategy);
  }
  
  /**
   * Get failures by pattern
   */
  getByPattern(pattern: string): FailureRecord[] {
    return this.failures.filter(f => f.goalPattern === pattern);
  }
  
  /**
   * Get failure rate for a strategy
   */
  getFailureRateForStrategy(strategy: StrategyName): number {
    const strategyFailures = this.getByStrategy(strategy);
    // This should be combined with success count from telemetry
    return strategyFailures.length;
  }
  
  /**
   * Check if a pattern is prone to a specific failure type
   */
  isPatternProneToFailure(pattern: string, failureType: FailureType): boolean {
    const patternFailures = this.getByPattern(pattern);
    const typedFailures = patternFailures.filter(f => f.type === failureType);
    return typedFailures.length >= 2; // At least 2 failures of this type
  }
  
  /**
   * Get common failure patterns
   */
  getCommonFailurePatterns(): Array<{
    type: FailureType;
    count: number;
    recoveryRate: number;
  }> {
    const counts: Record<string, { count: number; recovered: number }> = {};
    
    for (const failure of this.failures) {
      if (!counts[failure.type]) {
        counts[failure.type] = { count: 0, recovered: 0 };
      }
      counts[failure.type].count++;
      if (failure.recoverySuccessful) {
        counts[failure.type].recovered++;
      }
    }
    
    return Object.entries(counts).map(([type, data]) => ({
      type: type as FailureType,
      count: data.count,
      recoveryRate: data.count > 0 ? data.recovered / data.count : 0,
    })).sort((a, b) => b.count - a.count);
  }
  
  /**
   * Clear failure memory
   */
  clear(): void {
    this.failures = [];
  }
}

// ============================================
// AGGREGATED METRICS (for Learning)
// ============================================

export interface StrategyAggregatedMetrics {
  strategyName: StrategyName;
  
  // Counts
  totalExecutions: number;
  successCount: number;
  failureCount: number;
  
  // Outcome breakdown (CRITICAL)
  outcomes: Record<StrategyOutcome, number>;
  
  // Rates
  successRate: number;         // 0-1
  averageQuality: number;      // 0-1
  
  // Normalized score (CRITICAL FOR COMPARISON)
  averageNormalizedScore: number;
  
  // Time and efficiency
  averageTime: number;         // ms
  averageIterations: number;
  
  // Behavior
  averageReflections: number;
  averageCorrections: number;
  averageToolsUsed: number;
  
  // Cost tracking (CRITICAL FOR PHASE 9)
  averageCost?: number;
  totalTokens?: number;
  
  // By pattern
  patternSuccessRates: Record<string, { 
    count: number; 
    successRate: number;
    averageNormalizedScore: number;
  }>;
  
  // Last updated
  lastUpdated: Date;
}

// ============================================
// TELEMETRY STORE
// ============================================

export class StrategyTelemetry {
  private metrics: StrategyMetrics[] = [];
  private aggregated: Map<StrategyName, StrategyAggregatedMetrics> = new Map();
  private failureMemory: FailureMemory;
  private maxMetrics: number = 1000;
  private weights: ScoreWeights = DEFAULT_SCORE_WEIGHTS;
  
  constructor() {
    this.failureMemory = new FailureMemory();
  }
  
  /**
   * Record a strategy execution
   */
  record(metrics: StrategyMetrics): void {
    // Calculate normalized score if not provided
    if (!metrics.normalizedScore) {
      metrics.normalizedScore = calculateNormalizedScore(
        metrics.qualityScore,
        metrics.success,
        metrics.executionTime,
        metrics.iterations,
        1000, // baseline time
        5,    // baseline iterations
        this.weights
      );
    }
    
    this.metrics.push(metrics);
    
    // Trim old metrics
    if (this.metrics.length > this.maxMetrics) {
      this.metrics = this.metrics.slice(-this.maxMetrics);
    }
    
    // Record failure if applicable
    if (metrics.failure) {
      this.failureMemory.record(metrics.failure);
    }
    
    // Update aggregated
    this.updateAggregated(metrics);
  }
  
  /**
   * Get all metrics
   */
  getAll(): StrategyMetrics[] {
    return [...this.metrics];
  }
  
  /**
   * Get metrics for a specific strategy
   */
  getForStrategy(name: StrategyName): StrategyMetrics[] {
    return this.metrics.filter(m => m.strategyName === name);
  }
  
  /**
   * Get aggregated metrics for all strategies
   */
  getAggregated(): Map<StrategyName, StrategyAggregatedMetrics> {
    return new Map(this.aggregated);
  }
  
  /**
   * Get aggregated for a specific strategy
   */
  getAggregatedForStrategy(name: StrategyName): StrategyAggregatedMetrics | undefined {
    return this.aggregated.get(name);
  }
  
  /**
   * Get failure memory
   */
  getFailureMemory(): FailureMemory {
    return this.failureMemory;
  }
  
  /**
   * Get effectiveness ranking (using normalized scores)
   */
  getEffectivenessRanking(): Array<{
    strategy: StrategyName;
    successRate: number;
    averageQuality: number;
    averageNormalizedScore: number;
    recommendation: string;
  }> {
    const ranking: Array<{
      strategy: StrategyName;
      successRate: number;
      averageQuality: number;
      averageNormalizedScore: number;
      recommendation: string;
    }> = [];
    
    for (const [name, agg] of this.aggregated) {
      let recommendation = 'neutral';
      
      if (agg.successRate > 0.85 && agg.averageNormalizedScore > 0.75) {
        recommendation = 'highly_effective';
      } else if (agg.successRate > 0.7 && agg.averageNormalizedScore > 0.65) {
        recommendation = 'effective';
      } else if (agg.successRate < 0.5 || agg.averageNormalizedScore < 0.5) {
        recommendation = 'needs_review';
      }
      
      ranking.push({
        strategy: name,
        successRate: agg.successRate,
        averageQuality: agg.averageQuality,
        averageNormalizedScore: agg.averageNormalizedScore,
        recommendation,
      });
    }
    
    // Sort by normalized score (not just success rate)
    return ranking.sort((a, b) => b.averageNormalizedScore - a.averageNormalizedScore);
  }
  
  /**
   * Get strategy recommendation for a pattern (with failure awareness)
   */
  getRecommendationForPattern(pattern: string): StrategyName | null {
    let bestStrategy: StrategyName | null = null;
    let bestScore = 0;
    
    for (const [name, agg] of this.aggregated) {
      const patternStats = agg.patternSuccessRates[pattern];
      if (patternStats && patternStats.count >= 3) {
        // Consider both success and normalized score
        const score = patternStats.averageNormalizedScore;
        
        // Penalize if this pattern is prone to failures for this strategy
        const failureCount = this.failureMemory.getByPattern(pattern)
          .filter(f => f.strategy === name).length;
        const penalty = failureCount * 0.05;
        
        const adjustedScore = score - penalty;
        
        if (adjustedScore > bestScore) {
          bestScore = adjustedScore;
          bestStrategy = name;
        }
      }
    }
    
    return bestStrategy;
  }
  
  /**
   * Get outcome breakdown for a strategy
   */
  getOutcomeBreakdown(strategy: StrategyName): Record<StrategyOutcome, number> {
    const agg = this.aggregated.get(strategy);
    return agg?.outcomes || {} as Record<StrategyOutcome, number>;
  }
  
  /**
   * Set score weights for normalized score calculation
   */
  setScoreWeights(weights: Partial<ScoreWeights>): void {
    this.weights = { ...DEFAULT_SCORE_WEIGHTS, ...weights };
  }
  
  /**
   * Update aggregated metrics
   */
  private updateAggregated(newMetrics: StrategyMetrics): void {
    let agg = this.aggregated.get(newMetrics.strategyName);
    
    if (!agg) {
      // Initialize with zero outcomes
      const emptyOutcomes: Record<StrategyOutcome, number> = {
        SUCCESS: 0,
        PARTIAL_SUCCESS: 0,
        FAILURE: 0,
        RECOVERED_FAILURE: 0,
        TIMEOUT: 0,
        CANCELLED: 0,
      };
      
      agg = {
        strategyName: newMetrics.strategyName,
        totalExecutions: 0,
        successCount: 0,
        failureCount: 0,
        outcomes: emptyOutcomes,
        successRate: 0,
        averageQuality: 0,
        averageNormalizedScore: 0,
        averageTime: 0,
        averageIterations: 0,
        averageReflections: 0,
        averageCorrections: 0,
        averageToolsUsed: 0,
        patternSuccessRates: {},
        lastUpdated: new Date(),
      };
    }
    
    // Update counts
    agg.totalExecutions++;
    
    // Update outcome breakdown
    agg.outcomes[newMetrics.outcome]++;
    
    // Update success/failure counts
    if (newMetrics.success) {
      agg.successCount++;
    } else {
      agg.failureCount++;
    }
    
    // Update rates (exponential moving average for efficiency)
    const alpha = 0.1; // Weight for new value
    agg.successRate = alpha * (newMetrics.success ? 1 : 0) + (1 - alpha) * agg.successRate;
    agg.averageQuality = alpha * newMetrics.qualityScore + (1 - alpha) * agg.averageQuality;
    agg.averageNormalizedScore = alpha * newMetrics.normalizedScore.score + (1 - alpha) * agg.averageNormalizedScore;
    agg.averageTime = alpha * newMetrics.executionTime + (1 - alpha) * agg.averageTime;
    agg.averageIterations = alpha * newMetrics.iterations + (1 - alpha) * agg.averageIterations;
    agg.averageReflections = alpha * newMetrics.reflectionsUsed + (1 - alpha) * agg.averageReflections;
    agg.averageCorrections = alpha * newMetrics.corrections + (1 - alpha) * agg.averageCorrections;
    agg.averageToolsUsed = alpha * newMetrics.toolsUsed + (1 - alpha) * agg.averageToolsUsed;
    
    // Update cost if available
    if (newMetrics.cost) {
      agg.totalTokens = (agg.totalTokens || 0) + newMetrics.cost.totalTokens;
      agg.averageCost = alpha * newMetrics.cost.estimatedCost + (1 - alpha) * (agg.averageCost || 0);
    }
    
    // Update pattern rates
    if (!agg.patternSuccessRates[newMetrics.goalPattern]) {
      agg.patternSuccessRates[newMetrics.goalPattern] = { 
        count: 0, 
        successRate: 0,
        averageNormalizedScore: 0,
      };
    }
    const patternStats = agg.patternSuccessRates[newMetrics.goalPattern];
    patternStats.count++;
    patternStats.successRate = alpha * (newMetrics.success ? 1 : 0) + (1 - alpha) * patternStats.successRate;
    patternStats.averageNormalizedScore = alpha * newMetrics.normalizedScore.score + (1 - alpha) * patternStats.averageNormalizedScore;
    
    agg.lastUpdated = new Date();
    
    this.aggregated.set(newMetrics.strategyName, agg);
  }
  
  /**
   * Clear all metrics
   */
  clear(): void {
    this.metrics = [];
    this.aggregated.clear();
    this.failureMemory.clear();
  }
  
  /**
   * Get summary stats (with normalized scores)
   */
  getSummary(): {
    totalExecutions: number;
    strategiesUsed: number;
    overallSuccessRate: number;
    overallNormalizedScore: number;
    topStrategy: StrategyName | null;
    failureCount: number;
    commonFailures: Array<{ type: FailureType; count: number; recoveryRate: number }>;
  } {
    const total = this.metrics.length;
    const successes = this.metrics.filter(m => m.success).length;
    const avgNormalizedScore = total > 0 
      ? this.metrics.reduce((sum, m) => sum + m.normalizedScore.score, 0) / total 
      : 0;
    
    let topStrategy: StrategyName | null = null;
    let topScore = 0;
    
    for (const [name, agg] of this.aggregated) {
      if (agg.averageNormalizedScore > topScore && agg.totalExecutions >= 3) {
        topScore = agg.averageNormalizedScore;
        topStrategy = name;
      }
    }
    
    return {
      totalExecutions: total,
      strategiesUsed: this.aggregated.size,
      overallSuccessRate: total > 0 ? successes / total : 0,
      overallNormalizedScore: avgNormalizedScore,
      topStrategy,
      failureCount: this.failureMemory.getAll().length,
      commonFailures: this.failureMemory.getCommonFailurePatterns().slice(0, 5),
    };
  }
}

// ============================================
// SINGLETON INSTANCE
// ============================================

let telemetryInstance: StrategyTelemetry | null = null;

export function getStrategyTelemetry(): StrategyTelemetry {
  if (!telemetryInstance) {
    telemetryInstance = new StrategyTelemetry();
  }
  return telemetryInstance;
}

export function createStrategyTelemetry(): StrategyTelemetry {
  return new StrategyTelemetry();
}

// ============================================
// UTILITY: Hash goal for pattern matching
// ============================================

export function hashGoal(goal: string): string {
  // Simple hash for pattern matching
  let hash = 0;
  for (let i = 0; i < goal.length; i++) {
    const char = goal.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash).toString(16);
}
