/**
 * Phoenix v4 - Learning Memory
 * 
 * OBSERVATION LAYER CENTRALE
 * 
 * This is the ONLY place where raw observations are stored.
 * Learning components read from here, but NEVER write directly.
 * 
 * Key Principle: OBSERVE → STORE → ANALYZE → LEARN
 * 
 * This module:
 * 1. Stores all raw observations (success, failure, cost, etc.)
 * 2. Provides read access for analysis
 * 3. Handles persistence and cleanup
 * 4. Does NOT make adjustments (that's LearningController)
 */

import type {
  LearningObservation,
  LearningConfig,
  AggregatedLearningMetrics,
} from './learning_types';
import { DEFAULT_LEARNING_CONFIG } from './learning_types';
import type { StrategyName, GoalPattern, StrategyOutcome } from '../strategy';
import { getStrategyStabilityGuard } from '../strategy/strategy_stability_guard';

// ============================================
// LEARNING MEMORY
// ============================================

export class LearningMemory {
  private observations: Map<string, LearningObservation> = new Map();
  private config: LearningConfig;
  private maxObservations: number = 10000;
  private stabilityGuard = getStrategyStabilityGuard();
  
  // Indexes for fast lookup
  private byStrategy: Map<StrategyName, Set<string>> = new Map();
  private byPattern: Map<GoalPattern, Set<string>> = new Map();
  private byOutcome: Map<StrategyOutcome, Set<string>> = new Map();
  
  constructor(config: LearningConfig = DEFAULT_LEARNING_CONFIG) {
    this.config = config;
    this.initializeIndexes();
  }
  
  /**
   * Initialize lookup indexes
   */
  private initializeIndexes(): void {
    const strategies: StrategyName[] = ['fast', 'deep', 'react', 'research', 'verification'];
    for (const strategy of strategies) {
      this.byStrategy.set(strategy, new Set());
    }
  }
  
  /**
   * Store an observation
   * 
   * This is the MAIN ENTRY POINT for observation collection.
   * Called after each strategy execution.
   */
  store(observation: LearningObservation): void {
    // Validate observation
    if (!observation.id || !observation.strategy) {
      console.warn('[LearningMemory] Invalid observation, missing required fields');
      return;
    }
    
    // Store the observation
    this.observations.set(observation.id, observation);
    
    // Update indexes
    this.updateIndexes(observation);
    
    // Record in stability guard
    this.stabilityGuard.recordSample(
      observation.strategy,
      observation.success,
      observation.qualityScore,
      observation.executionCost?.executionTimeMs || 0,
      observation.goalPattern
    );
    
    // Cleanup old observations
    this.cleanupIfNeeded();
  }
  
  /**
   * Update lookup indexes
   */
  private updateIndexes(observation: LearningObservation): void {
    // By strategy
    const strategySet = this.byStrategy.get(observation.strategy);
    if (strategySet) {
      strategySet.add(observation.id);
    }
    
    // By pattern
    if (observation.goalPattern) {
      if (!this.byPattern.has(observation.goalPattern)) {
        this.byPattern.set(observation.goalPattern, new Set());
      }
      this.byPattern.get(observation.goalPattern)!.add(observation.id);
    }
    
    // By outcome
    if (!this.byOutcome.has(observation.outcome)) {
      this.byOutcome.set(observation.outcome, new Set());
    }
    this.byOutcome.get(observation.outcome)!.add(observation.id);
  }
  
  /**
   * Cleanup old observations if needed
   */
  private cleanupIfNeeded(): void {
    if (this.observations.size <= this.maxObservations) {
      return;
    }
    
    // Remove oldest observations
    const toRemove = this.observations.size - this.maxObservations;
    const sortedObservations = Array.from(this.observations.entries())
      .sort((a, b) => a[1].timestamp.getTime() - b[1].timestamp.getTime());
    
    for (let i = 0; i < toRemove; i++) {
      const [id, obs] = sortedObservations[i];
      this.observations.delete(id);
      
      // Remove from indexes
      this.byStrategy.get(obs.strategy)?.delete(id);
      this.byPattern.get(obs.goalPattern)?.delete(id);
      this.byOutcome.get(obs.outcome)?.delete(id);
    }
  }
  
  /**
   * Get all observations
   */
  getAll(): LearningObservation[] {
    return Array.from(this.observations.values());
  }
  
  /**
   * Get observation by ID
   */
  getById(id: string): LearningObservation | undefined {
    return this.observations.get(id);
  }
  
  /**
   * Get observations for a specific strategy
   */
  getForStrategy(strategy: StrategyName): LearningObservation[] {
    const ids = this.byStrategy.get(strategy);
    if (!ids) return [];
    
    return Array.from(ids)
      .map(id => this.observations.get(id))
      .filter((o): o is LearningObservation => o !== undefined);
  }
  
  /**
   * Get observations for a specific pattern
   */
  getForPattern(pattern: GoalPattern): LearningObservation[] {
    const ids = this.byPattern.get(pattern);
    if (!ids) return [];
    
    return Array.from(ids)
      .map(id => this.observations.get(id))
      .filter((o): o is LearningObservation => o !== undefined);
  }
  
  /**
   * Get observations for a strategy AND pattern
   */
  getForStrategyAndPattern(strategy: StrategyName, pattern: GoalPattern): LearningObservation[] {
    const strategyIds = this.byStrategy.get(strategy);
    const patternIds = this.byPattern.get(pattern);
    
    if (!strategyIds || !patternIds) return [];
    
    // Intersection
    const intersection = Array.from(strategyIds).filter(id => patternIds.has(id));
    
    return intersection
      .map(id => this.observations.get(id))
      .filter((o): o is LearningObservation => o !== undefined);
  }
  
  /**
   * Get count for a strategy
   */
  getCountForStrategy(strategy: StrategyName): number {
    return this.byStrategy.get(strategy)?.size || 0;
  }
  
  /**
   * Get all observations
   */
  getAll(): LearningObservation[] {
    return Array.from(this.observations.values());
  }
  
  /**
   * Get observations by outcome
   */
  getForOutcome(outcome: StrategyOutcome): LearningObservation[] {
    const ids = this.byOutcome.get(outcome);
    if (!ids) return [];
    
    return Array.from(ids)
      .map(id => this.observations.get(id))
      .filter((o): o is LearningObservation => o !== undefined);
  }
  
  /**
   * Get recent observations
   */
  getRecent(count: number = 100): LearningObservation[] {
    return Array.from(this.observations.values())
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, count);
  }
  
  /**
   * Get observations within time range
   */
  getInTimeRange(start: Date, end: Date): LearningObservation[] {
    return Array.from(this.observations.values())
      .filter(o => o.timestamp >= start && o.timestamp <= end);
  }
  
  /**
   * Get observation count
   */
  getCount(): number {
    return this.observations.size;
  }
  
  /**
   * Get observation count for a strategy
   */
  getCountForStrategy(strategy: StrategyName): number {
    return this.byStrategy.get(strategy)?.size || 0;
  }
  
  /**
   * Get observation count for a pattern
   */
  getCountForPattern(pattern: GoalPattern): number {
    return this.byPattern.get(pattern)?.size || 0;
  }
  
  /**
   * Check if enough samples for learning
   */
  hasEnoughSamples(strategy: StrategyName, pattern?: GoalPattern): boolean {
    const count = pattern
      ? this.getForStrategyAndPattern(strategy, pattern).length
      : this.getCountForStrategy(strategy);
    
    const minSamples = pattern
      ? this.config.minSamplesForPattern
      : this.config.minSamplesForUpdate;
    
    return count >= minSamples;
  }
  
  /**
   * Get aggregated metrics for a strategy
   */
  getAggregatedMetrics(strategy: StrategyName, pattern?: GoalPattern): AggregatedLearningMetrics | null {
    const observations = pattern
      ? this.getForStrategyAndPattern(strategy, pattern)
      : this.getForStrategy(strategy);
    
    if (observations.length === 0) {
      return null;
    }
    
    // Calculate aggregated metrics
    const sortedObs = observations.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
    
    const successRate = observations.filter(o => o.success).length / observations.length;
    const averageQuality = observations.reduce((sum, o) => sum + o.qualityScore, 0) / observations.length;
    const normalizedScore = observations.reduce((sum, o) => sum + o.normalizedScore, 0) / observations.length;
    
    // Outcome breakdown
    const outcomeBreakdown: Record<StrategyOutcome, number> = {
      SUCCESS: 0,
      PARTIAL_SUCCESS: 0,
      FAILURE: 0,
      RECOVERED_FAILURE: 0,
      TIMEOUT: 0,
      CANCELLED: 0,
    };
    for (const o of observations) {
      outcomeBreakdown[o.outcome]++;
    }
    
    // Trends (compare first half to second half)
    const midpoint = Math.floor(observations.length / 2);
    const firstHalf = observations.slice(0, midpoint);
    const secondHalf = observations.slice(midpoint);
    
    const firstQuality = firstHalf.length > 0
      ? firstHalf.reduce((sum, o) => sum + o.qualityScore, 0) / firstHalf.length
      : 0;
    const secondQuality = secondHalf.length > 0
      ? secondHalf.reduce((sum, o) => sum + o.qualityScore, 0) / secondHalf.length
      : 0;
    
    const qualityTrend = secondQuality > firstQuality + 0.05
      ? 'improving'
      : secondQuality < firstQuality - 0.05
        ? 'declining'
        : 'stable';
    
    // Cost metrics
    const averageCost = observations.reduce((sum, o) => sum + (o.executionCost?.estimatedCost || 0), 0) / observations.length;
    const totalTokens = observations.reduce((sum, o) => sum + (o.executionCost?.totalTokens || 0), 0);
    
    // Behavior metrics
    const averageReflections = observations.reduce((sum, o) => sum + o.reflectionsUsed, 0) / observations.length;
    const averageCorrections = observations.reduce((sum, o) => sum + o.correctionsApplied, 0) / observations.length;
    const recoveryRate = outcomeBreakdown.FAILURE + outcomeBreakdown.RECOVERED_FAILURE > 0
      ? outcomeBreakdown.RECOVERED_FAILURE / (outcomeBreakdown.FAILURE + outcomeBreakdown.RECOVERED_FAILURE)
      : 0;
    
    // Variance calculation
    const qualityVariance = this.calculateVariance(observations.map(o => o.qualityScore));
    
    // Stability
    const stabilityScore = 1 - Math.min(1, qualityVariance * 5);
    const isStable = qualityVariance < 0.1 && observations.length >= this.config.minSamplesForUpdate;
    
    return {
      strategy,
      goalPattern: pattern,
      sampleCount: observations.length,
      dateRange: {
        start: sortedObs[0].timestamp,
        end: sortedObs[sortedObs.length - 1].timestamp,
      },
      successRate,
      averageQuality,
      normalizedScore,
      outcomeBreakdown,
      qualityTrend,
      successTrend: 'stable', // TODO: implement
      costTrend: 'stable', // TODO: implement
      averageCost,
      totalTokens,
      costEfficiency: averageCost > 0 ? averageQuality / averageCost : 1,
      averageReflections,
      averageCorrections,
      recoveryRate,
      qualityVariance,
      stabilityScore,
      isStable,
      readyForLearning: isStable && observations.length >= this.config.minSamplesForUpdate,
      hasAnomalies: false,
    };
  }
  
  /**
   * Calculate variance
   */
  private calculateVariance(values: number[]): number {
    if (values.length === 0) return 0;
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    return values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length;
  }
  
  /**
   * Clear all observations
   */
  clear(): void {
    this.observations.clear();
    this.initializeIndexes();
    this.byPattern.clear();
    this.byOutcome.clear();
  }
  
  /**
   * Export state for persistence
   */
  exportState(): {
    observations: LearningObservation[];
    config: LearningConfig;
  } {
    return {
      observations: Array.from(this.observations.values()),
      config: this.config,
    };
  }
  
  /**
   * Import state from persistence
   */
  importState(state: { observations: LearningObservation[]; config?: LearningConfig }): void {
    if (state.config) {
      this.config = state.config;
    }
    
    for (const observation of state.observations) {
      this.store(observation);
    }
  }
  
  /**
   * Get memory statistics
   */
  getStatistics(): {
    totalObservations: number;
    byStrategy: Record<StrategyName, number>;
    byOutcome: Record<string, number>;
    oldestObservation: Date | null;
    newestObservation: Date | null;
  } {
    const byStrategy: Record<StrategyName, number> = {} as Record<StrategyName, number>;
    for (const [strategy, ids] of this.byStrategy) {
      byStrategy[strategy] = ids.size;
    }
    
    const byOutcome: Record<string, number> = {};
    for (const [outcome, ids] of this.byOutcome) {
      byOutcome[outcome] = ids.size;
    }
    
    const observations = Array.from(this.observations.values());
    const sorted = observations.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
    
    return {
      totalObservations: this.observations.size,
      byStrategy,
      byOutcome,
      oldestObservation: sorted[0]?.timestamp || null,
      newestObservation: sorted[sorted.length - 1]?.timestamp || null,
    };
  }
}

// ============================================
// SINGLETON INSTANCE
// ============================================

let memoryInstance: LearningMemory | null = null;

export function getLearningMemory(): LearningMemory {
  if (!memoryInstance) {
    memoryInstance = new LearningMemory();
  }
  return memoryInstance;
}

export function createLearningMemory(config?: LearningConfig): LearningMemory {
  return new LearningMemory(config);
}
