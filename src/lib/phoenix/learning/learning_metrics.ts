/**
 * Phoenix v4 - Learning Metrics
 * 
 * SCORE NORMALIZATION AND TREND CALCULATION
 * 
 * This module calculates:
 * 1. Normalized scores for cross-strategy comparison
 * 2. Trends (improving, stable, declining)
 * 3. Anomaly detection
 * 4. Rolling averages
 * 
 * Key Principle: Fair comparison requires normalized scores.
 * Fast (fast, cheap) vs Deep (slow, expensive) must be comparable.
 */

import type {
  LearningObservation,
  LearningConfig,
  AggregatedLearningMetrics,
} from './learning_types';
import { DEFAULT_LEARNING_CONFIG } from './learning_types';
import type { StrategyName, GoalPattern } from '../strategy';

// ============================================
// ROLLING AVERAGE CALCULATOR
// ============================================

export class RollingAverage {
  private values: number[] = [];
  private windowSize: number;
  
  constructor(windowSize: number = 20) {
    this.windowSize = windowSize;
  }
  
  add(value: number): void {
    this.values.push(value);
    if (this.values.length > this.windowSize) {
      this.values.shift();
    }
  }
  
  get(): number {
    if (this.values.length === 0) return 0;
    return this.values.reduce((a, b) => a + b, 0) / this.values.length;
  }
  
  getCount(): number {
    return this.values.length;
  }
  
  clear(): void {
    this.values = [];
  }
}

// ============================================
// TREND CALCULATOR
// ============================================

export class TrendCalculator {
  private config: LearningConfig;
  
  constructor(config: LearningConfig = DEFAULT_LEARNING_CONFIG) {
    this.config = config;
  }
  
  /**
   * Calculate trend direction
   * 
   * Compares recent values to older values.
   * Returns: 'improving' | 'stable' | 'declining'
   */
  calculateTrend(values: number[], threshold: number = 0.05): 'improving' | 'stable' | 'declining' {
    if (values.length < 5) {
      return 'stable'; // Not enough data
    }
    
    // Split into first half and second half
    const midpoint = Math.floor(values.length / 2);
    const firstHalf = values.slice(0, midpoint);
    const secondHalf = values.slice(midpoint);
    
    const firstMean = this.mean(firstHalf);
    const secondMean = this.mean(secondHalf);
    
    // Calculate change
    const change = secondMean - firstMean;
    const relativeChange = firstMean !== 0 ? change / firstMean : 0;
    
    if (relativeChange > threshold) {
      return 'improving';
    } else if (relativeChange < -threshold) {
      return 'declining';
    }
    
    return 'stable';
  }
  
  /**
   * Calculate trend with linear regression
   * 
   * More accurate than simple mean comparison.
   */
  calculateTrendLinear(values: number[]): {
    direction: 'improving' | 'stable' | 'declining';
    slope: number;
    confidence: number;
  } {
    if (values.length < 3) {
      return { direction: 'stable', slope: 0, confidence: 0 };
    }
    
    // Linear regression
    const n = values.length;
    const xMean = (n - 1) / 2;
    const yMean = this.mean(values);
    
    let numerator = 0;
    let denominator = 0;
    
    for (let i = 0; i < n; i++) {
      numerator += (i - xMean) * (values[i] - yMean);
      denominator += Math.pow(i - xMean, 2);
    }
    
    const slope = denominator !== 0 ? numerator / denominator : 0;
    
    // Calculate R-squared for confidence
    const predictions = values.map((_, i) => yMean + slope * (i - xMean));
    const ssRes = values.reduce((sum, y, i) => sum + Math.pow(y - predictions[i], 2), 0);
    const ssTot = values.reduce((sum, y) => sum + Math.pow(y - yMean, 2), 0);
    const rSquared = ssTot !== 0 ? 1 - ssRes / ssTot : 0;
    
    // Determine direction
    let direction: 'improving' | 'stable' | 'declining';
    if (slope > 0.01 && rSquared > 0.3) {
      direction = 'improving';
    } else if (slope < -0.01 && rSquared > 0.3) {
      direction = 'declining';
    } else {
      direction = 'stable';
    }
    
    return {
      direction,
      slope,
      confidence: Math.max(0, Math.min(1, rSquared)),
    };
  }
  
  private mean(values: number[]): number {
    if (values.length === 0) return 0;
    return values.reduce((a, b) => a + b, 0) / values.length;
  }
}

// ============================================
// ANOMALY DETECTOR
// ============================================

export class AnomalyDetector {
  private config: LearningConfig;
  
  constructor(config: LearningConfig = DEFAULT_LEARNING_CONFIG) {
    this.config = config;
  }
  
  /**
   * Detect anomalies using Z-score
   * 
   * Values beyond threshold standard deviations are anomalies.
   */
  detectAnomalies(values: number[]): {
    hasAnomalies: boolean;
    anomalyIndices: number[];
    anomalyDetails: string[];
  } {
    if (values.length < 5) {
      return { hasAnomalies: false, anomalyIndices: [], anomalyDetails: [] };
    }
    
    const mean = this.mean(values);
    const std = this.std(values);
    
    if (std === 0) {
      return { hasAnomalies: false, anomalyIndices: [], anomalyDetails: [] };
    }
    
    const anomalyIndices: number[] = [];
    const anomalyDetails: string[] = [];
    
    for (let i = 0; i < values.length; i++) {
      const zScore = Math.abs(values[i] - mean) / std;
      
      if (zScore > this.config.anomalyThreshold) {
        anomalyIndices.push(i);
        anomalyDetails.push(
          `Value ${values[i].toFixed(3)} at index ${i} is ${(zScore).toFixed(2)} std deviations from mean`
        );
      }
    }
    
    return {
      hasAnomalies: anomalyIndices.length > 0,
      anomalyIndices,
      anomalyDetails,
    };
  }
  
  private mean(values: number[]): number {
    return values.reduce((a, b) => a + b, 0) / values.length;
  }
  
  private std(values: number[]): number {
    const mean = this.mean(values);
    const squaredDiffs = values.map(v => Math.pow(v - mean, 2));
    return Math.sqrt(this.mean(squaredDiffs));
  }
}

// ============================================
// LEARNING METRICS CALCULATOR
// ============================================

export class LearningMetricsCalculator {
  private config: LearningConfig;
  private trendCalculator: TrendCalculator;
  private anomalyDetector: AnomalyDetector;
  private rollingAverages: Map<string, RollingAverage> = new Map();
  
  constructor(config: LearningConfig = DEFAULT_LEARNING_CONFIG) {
    this.config = config;
    this.trendCalculator = new TrendCalculator(config);
    this.anomalyDetector = new AnomalyDetector(config);
  }
  
  /**
   * Calculate normalized score using Unified Objective Score
   * 
   * This is the SAME formula used by:
   * - Strategy Learning (Phase 8)
   * - Model Gateway (Phase 9)
   * 
   * NO SCHIZOPHRENIA - same objective everywhere.
   */
  calculateNormalizedScore(params: {
    qualityScore: number;
    success: boolean;
    costEfficiency: number;
    speedScore: number;
  }): number {
    const weights = this.config.objectiveScoreWeights;
    
    return (
      weights.quality * params.qualityScore +
      weights.success * (params.success ? 1 : 0) +
      weights.costEfficiency * Math.min(1, params.costEfficiency) +
      weights.speed * params.speedScore
    );
  }
  
  /**
   * Calculate cost efficiency
   * 
   * Higher quality per lower cost = better efficiency
   */
  calculateCostEfficiency(qualityScore: number, cost: number): number {
    if (cost <= 0) return 1; // No cost = perfect efficiency
    return qualityScore / cost;
  }
  
  /**
   * Calculate speed score
   * 
   * Normalized against baseline (1000ms)
   */
  calculateSpeedScore(executionTimeMs: number, baselineMs: number = 1000): number {
    return baselineMs / (executionTimeMs + baselineMs);
  }
  
  /**
   * Calculate comprehensive metrics from observations
   */
  calculateMetrics(observations: LearningObservation[]): AggregatedLearningMetrics | null {
    if (observations.length === 0) {
      return null;
    }
    
    // Sort by timestamp
    const sorted = [...observations].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
    
    // Basic metrics
    const qualityScores = sorted.map(o => o.qualityScore);
    const normalizedScores = sorted.map(o => o.normalizedScore);
    const executionTimes = sorted.map(o => o.executionCost?.executionTimeMs || 0);
    
    // Calculate averages
    const averageQuality = this.mean(qualityScores);
    const normalizedScore = this.mean(normalizedScores);
    const successRate = sorted.filter(o => o.success).length / sorted.length;
    
    // Outcome breakdown
    const outcomeBreakdown: Record<string, number> = {
      SUCCESS: 0,
      PARTIAL_SUCCESS: 0,
      FAILURE: 0,
      RECOVERED_FAILURE: 0,
      TIMEOUT: 0,
      CANCELLED: 0,
    };
    for (const o of sorted) {
      outcomeBreakdown[o.outcome] = (outcomeBreakdown[o.outcome] || 0) + 1;
    }
    
    // Trends
    const qualityTrend = this.trendCalculator.calculateTrend(qualityScores);
    const successTrend = this.trendCalculator.calculateTrend(
      sorted.map(o => o.success ? 1 : 0)
    );
    
    // Cost metrics
    const costs = sorted.map(o => o.executionCost?.estimatedCost || 0);
    const averageCost = this.mean(costs);
    const totalTokens = sorted.reduce((sum, o) => sum + (o.executionCost?.totalTokens || 0), 0);
    const costEfficiency = averageCost > 0 ? averageQuality / averageCost : 1;
    
    // Behavior metrics
    const averageReflections = this.mean(sorted.map(o => o.reflectionsUsed));
    const averageCorrections = this.mean(sorted.map(o => o.correctionsApplied));
    const recoveryRate = (outcomeBreakdown.FAILURE + outcomeBreakdown.RECOVERED_FAILURE) > 0
      ? outcomeBreakdown.RECOVERED_FAILURE / (outcomeBreakdown.FAILURE + outcomeBreakdown.RECOVERED_FAILURE)
      : 0;
    
    // Variance and stability
    const qualityVariance = this.variance(qualityScores);
    const stabilityScore = 1 - Math.min(1, qualityVariance * 5);
    const isStable = qualityVariance < 0.1 && sorted.length >= this.config.minSamplesForUpdate;
    
    // Anomaly detection
    const anomalyResult = this.anomalyDetector.detectAnomalies(qualityScores);
    
    return {
      strategy: sorted[0].strategy,
      goalPattern: sorted[0].goalPattern,
      sampleCount: sorted.length,
      dateRange: {
        start: sorted[0].timestamp,
        end: sorted[sorted.length - 1].timestamp,
      },
      successRate,
      averageQuality,
      normalizedScore,
      outcomeBreakdown: outcomeBreakdown as Record<string, number>,
      qualityTrend,
      successTrend,
      costTrend: 'stable', // TODO: implement cost trend
      averageCost,
      totalTokens,
      costEfficiency,
      averageReflections,
      averageCorrections,
      recoveryRate,
      qualityVariance,
      stabilityScore,
      isStable,
      readyForLearning: isStable && sorted.length >= this.config.minSamplesForUpdate,
      hasAnomalies: anomalyResult.hasAnomalies,
      anomalyDetails: anomalyResult.anomalyDetails,
    };
  }
  
  /**
   * Compare two strategies
   */
  compareStrategies(
    metricsA: AggregatedLearningMetrics,
    metricsB: AggregatedLearningMetrics
  ): {
    winner: StrategyName;
    margin: number;
    comparison: Record<string, { a: number; b: number; winner: 'a' | 'b' | 'tie' }>;
  } {
    const comparison: Record<string, { a: number; b: number; winner: 'a' | 'b' | 'tie' }> = {};
    
    // Quality
    comparison.quality = {
      a: metricsA.averageQuality,
      b: metricsB.averageQuality,
      winner: metricsA.averageQuality > metricsB.averageQuality ? 'a' : 
              metricsB.averageQuality > metricsA.averageQuality ? 'b' : 'tie',
    };
    
    // Success rate
    comparison.successRate = {
      a: metricsA.successRate,
      b: metricsB.successRate,
      winner: metricsA.successRate > metricsB.successRate ? 'a' :
              metricsB.successRate > metricsA.successRate ? 'b' : 'tie',
    };
    
    // Cost efficiency
    comparison.costEfficiency = {
      a: metricsA.costEfficiency,
      b: metricsB.costEfficiency,
      winner: metricsA.costEfficiency > metricsB.costEfficiency ? 'a' :
              metricsB.costEfficiency > metricsA.costEfficiency ? 'b' : 'tie',
    };
    
    // Normalized score
    comparison.normalizedScore = {
      a: metricsA.normalizedScore,
      b: metricsB.normalizedScore,
      winner: metricsA.normalizedScore > metricsB.normalizedScore ? 'a' :
              metricsB.normalizedScore > metricsA.normalizedScore ? 'b' : 'tie',
    };
    
    // Count wins
    const winsA = Object.values(comparison).filter(c => c.winner === 'a').length;
    const winsB = Object.values(comparison).filter(c => c.winner === 'b').length;
    
    const winner = winsA > winsB ? metricsA.strategy : winsB > winsA ? metricsB.strategy : metricsA.strategy;
    const margin = Math.abs(winsA - winsB) / 4;
    
    return { winner, margin, comparison };
  }
  
  /**
   * Update rolling average
   */
  updateRollingAverage(key: string, value: number): number {
    let rolling = this.rollingAverages.get(key);
    if (!rolling) {
      rolling = new RollingAverage(20);
      this.rollingAverages.set(key, rolling);
    }
    rolling.add(value);
    return rolling.get();
  }
  
  /**
   * Get rolling average
   */
  getRollingAverage(key: string): number {
    const rolling = this.rollingAverages.get(key);
    return rolling?.get() || 0;
  }
  
  // Utility methods
  private mean(values: number[]): number {
    if (values.length === 0) return 0;
    return values.reduce((a, b) => a + b, 0) / values.length;
  }
  
  private variance(values: number[]): number {
    if (values.length === 0) return 0;
    const mean = this.mean(values);
    return values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length;
  }
}

// ============================================
// SINGLETON INSTANCE
// ============================================

let metricsInstance: LearningMetricsCalculator | null = null;

export function getLearningMetricsCalculator(): LearningMetricsCalculator {
  if (!metricsInstance) {
    metricsInstance = new LearningMetricsCalculator();
  }
  return metricsInstance;
}

export function createLearningMetricsCalculator(config?: LearningConfig): LearningMetricsCalculator {
  return new LearningMetricsCalculator(config);
}
