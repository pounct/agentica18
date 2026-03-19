/**
 * Phoenix v4 - Strategy Stability Guard
 * 
 * CRITICAL: Prevents Noise Learning
 * 
 * Without stability guard, Phoenix will learn from noise.
 * One lucky Fast execution might make Fast "best" for complex analysis.
 * One unlucky Deep execution might make Deep "bad" for what it's designed for.
 * 
 * Key Principle: OBSERVE BEFORE ADJUSTING
 * 
 * Minimum samples required before any adjustment:
 * - Global: 30 executions
 * - Pattern-specific: 10 executions
 * 
 * This ensures learning is based on PATTERN, not NOISE.
 */

import type { StrategyName, GoalPattern } from './strategy';

// ============================================
// STABILITY THRESHOLDS
// ============================================

/**
 * Minimum samples before any learning adjustment
 * 
 * 30 is statistically significant for pattern detection.
 * Less than this = noise, not signal.
 */
export const MIN_SAMPLES_FOR_LEARNING = 30;

/**
 * Minimum samples for pattern-specific learning
 * 
 * Lower threshold because pattern-specific is more targeted.
 */
export const MIN_SAMPLES_FOR_PATTERN = 10;

/**
 * Confidence threshold for learning
 * 
 * Only learn when confidence in the pattern is high.
 */
export const MIN_CONFIDENCE_FOR_LEARNING = 0.7;

/**
 * Stability window size
 * 
 * How many recent executions to consider for stability.
 */
export const STABILITY_WINDOW_SIZE = 50;

/**
 * Minimum success rate variance for instability detection
 * 
 * If variance is below this, strategy is STABLE (no adjustment needed).
 */
export const STABILITY_VARIANCE_THRESHOLD = 0.1;

// ============================================
// SAMPLE BUCKET
// ============================================

export interface SampleBucket {
  strategy: StrategyName;
  pattern?: string;
  
  // Sample counts
  totalSamples: number;
  successCount: number;
  failureCount: number;
  
  // Metrics
  averageQuality: number;
  averageTime: number;
  successRate: number;
  
  // Recent samples (for stability calculation)
  recentSamples: Array<{
    success: boolean;
    quality: number;
    time: number;
    timestamp: Date;
  }>;
  
  // Variance tracking
  qualityVariance: number;
  successRateVariance: number;
  
  // Stability assessment
  isStable: boolean;
  stabilityScore: number;  // 0-1, higher = more stable
  
  // Ready for learning?
  readyForLearning: boolean;
  
  // Last updated
  lastUpdated: Date;
}

// ============================================
// STABILITY ASSESSMENT
// ============================================

export interface StabilityAssessment {
  strategy: StrategyName;
  pattern?: string;
  
  hasEnoughSamples: boolean;
  samplesCollected: number;
  samplesRequired: number;
  
  isStable: boolean;
  stabilityScore: number;
  variance: number;
  
  readyForLearning: boolean;
  reason: string;
  
  recommendation: 'observe' | 'ready' | 'adjust';
}

// ============================================
// STRATEGY STABILITY GUARD
// ============================================

export class StrategyStabilityGuard {
  private buckets: Map<string, SampleBucket> = new Map();
  private minSamplesForLearning: number;
  private minSamplesForPattern: number;
  private stabilityWindowSize: number;
  private stabilityVarianceThreshold: number;
  
  constructor(
    minSamplesForLearning: number = MIN_SAMPLES_FOR_LEARNING,
    minSamplesForPattern: number = MIN_SAMPLES_FOR_PATTERN,
    stabilityWindowSize: number = STABILITY_WINDOW_SIZE,
    stabilityVarianceThreshold: number = STABILITY_VARIANCE_THRESHOLD
  ) {
    this.minSamplesForLearning = minSamplesForLearning;
    this.minSamplesForPattern = minSamplesForPattern;
    this.stabilityWindowSize = stabilityWindowSize;
    this.stabilityVarianceThreshold = stabilityVarianceThreshold;
  }
  
  /**
   * Get bucket key
   */
  private getBucketKey(strategy: StrategyName, pattern?: string): string {
    return pattern ? `${strategy}:${pattern}` : strategy;
  }
  
  /**
   * Record a sample
   * 
   * This is called AFTER each strategy execution.
   * The guard tracks samples but does NOT decide adjustments.
   */
  recordSample(
    strategy: StrategyName,
    success: boolean,
    quality: number,
    time: number,
    pattern?: string
  ): StabilityAssessment {
    const key = this.getBucketKey(strategy, pattern);
    let bucket = this.buckets.get(key);
    
    // Create bucket if needed
    if (!bucket) {
      bucket = {
        strategy,
        pattern,
        totalSamples: 0,
        successCount: 0,
        failureCount: 0,
        averageQuality: 0,
        averageTime: 0,
        successRate: 0,
        recentSamples: [],
        qualityVariance: 0,
        successRateVariance: 0,
        isStable: false,
        stabilityScore: 0,
        readyForLearning: false,
        lastUpdated: new Date(),
      };
      this.buckets.set(key, bucket);
    }
    
    // Update counts
    bucket.totalSamples++;
    if (success) {
      bucket.successCount++;
    } else {
      bucket.failureCount++;
    }
    
    // Update rates (exponential moving average)
    const alpha = 0.1;
    bucket.successRate = alpha * (success ? 1 : 0) + (1 - alpha) * bucket.successRate;
    bucket.averageQuality = alpha * quality + (1 - alpha) * bucket.averageQuality;
    bucket.averageTime = alpha * time + (1 - alpha) * bucket.averageTime;
    
    // Add to recent samples
    bucket.recentSamples.push({
      success,
      quality,
      time,
      timestamp: new Date(),
    });
    
    // Trim recent samples
    if (bucket.recentSamples.length > this.stabilityWindowSize) {
      bucket.recentSamples = bucket.recentSamples.slice(-this.stabilityWindowSize);
    }
    
    // Recalculate stability
    this.recalculateStability(bucket);
    
    bucket.lastUpdated = new Date();
    
    // Return assessment
    return this.assess(strategy, pattern);
  }
  
  /**
   * Recalculate stability metrics for a bucket
   */
  private recalculateStability(bucket: SampleBucket): void {
    const samples = bucket.recentSamples;
    
    if (samples.length < 10) {
      // Not enough samples for stability calculation
      bucket.isStable = false;
      bucket.stabilityScore = 0;
      bucket.qualityVariance = 0;
      bucket.successRateVariance = 0;
      bucket.readyForLearning = false;
      return;
    }
    
    // Calculate variance in quality
    const qualities = samples.map(s => s.quality);
    const qualityMean = qualities.reduce((a, b) => a + b, 0) / qualities.length;
    const qualityVariance = qualities.reduce((a, q) => a + Math.pow(q - qualityMean, 2), 0) / qualities.length;
    bucket.qualityVariance = qualityVariance;
    
    // Calculate variance in success rate (using rolling window)
    const windowSize = 10;
    const successRates: number[] = [];
    for (let i = 0; i <= samples.length - windowSize; i++) {
      const window = samples.slice(i, i + windowSize);
      const rate = window.filter(s => s.success).length / windowSize;
      successRates.push(rate);
    }
    const rateMean = successRates.reduce((a, b) => a + b, 0) / successRates.length;
    const rateVariance = successRates.reduce((a, r) => a + Math.pow(r - rateMean, 2), 0) / successRates.length;
    bucket.successRateVariance = rateVariance;
    
    // Determine stability
    // Stable = low variance (consistent behavior)
    const maxVariance = Math.max(qualityVariance, rateVariance);
    bucket.isStable = maxVariance < this.stabilityVarianceThreshold;
    
    // Stability score (0-1, higher = more stable)
    bucket.stabilityScore = 1 - Math.min(1, maxVariance * 5);
    
    // Ready for learning?
    const minSamples = bucket.pattern ? this.minSamplesForPattern : this.minSamplesForLearning;
    bucket.readyForLearning = bucket.totalSamples >= minSamples && bucket.isStable;
  }
  
  /**
   * Assess if a strategy is ready for learning
   */
  assess(strategy: StrategyName, pattern?: string): StabilityAssessment {
    const key = this.getBucketKey(strategy, pattern);
    const bucket = this.buckets.get(key);
    const minSamples = pattern ? this.minSamplesForPattern : this.minSamplesForLearning;
    
    if (!bucket) {
      return {
        strategy,
        pattern,
        hasEnoughSamples: false,
        samplesCollected: 0,
        samplesRequired: minSamples,
        isStable: false,
        stabilityScore: 0,
        variance: 0,
        readyForLearning: false,
        reason: 'No samples collected yet',
        recommendation: 'observe',
      };
    }
    
    // Build reason
    const reasons: string[] = [];
    
    if (bucket.totalSamples < minSamples) {
      reasons.push(`Need ${minSamples - bucket.totalSamples} more samples`);
    }
    
    if (!bucket.isStable) {
      reasons.push(`Variance too high: ${(bucket.successRateVariance * 100).toFixed(1)}%`);
    }
    
    // Determine recommendation
    let recommendation: 'observe' | 'ready' | 'adjust';
    
    if (!bucket.readyForLearning) {
      recommendation = 'observe';
    } else if (bucket.stabilityScore > 0.8) {
      recommendation = 'adjust';
    } else {
      recommendation = 'ready';
    }
    
    return {
      strategy,
      pattern,
      hasEnoughSamples: bucket.totalSamples >= minSamples,
      samplesCollected: bucket.totalSamples,
      samplesRequired: minSamples,
      isStable: bucket.isStable,
      stabilityScore: bucket.stabilityScore,
      variance: bucket.successRateVariance,
      readyForLearning: bucket.readyForLearning,
      reason: reasons.length > 0 ? reasons.join('; ') : 'Ready for learning',
      recommendation,
    };
  }
  
  /**
   * Check if adjustment is allowed
   * 
   * This is the MAIN GATE for learning.
   * Returns true ONLY if:
   * - Enough samples collected
   * - Strategy behavior is stable
   */
  canAdjust(strategy: StrategyName, pattern?: string): {
    allowed: boolean;
    reason: string;
    assessment: StabilityAssessment;
  } {
    const assessment = this.assess(strategy, pattern);
    
    return {
      allowed: assessment.readyForLearning,
      reason: assessment.reason,
      assessment,
    };
  }
  
  /**
   * Get all buckets
   */
  getAllBuckets(): Map<string, SampleBucket> {
    return new Map(this.buckets);
  }
  
  /**
   * Get bucket for a strategy/pattern
   */
  getBucket(strategy: StrategyName, pattern?: string): SampleBucket | undefined {
    return this.buckets.get(this.getBucketKey(strategy, pattern));
  }
  
  /**
   * Get samples collected for a strategy
   */
  getSampleCount(strategy: StrategyName, pattern?: string): number {
    const bucket = this.buckets.get(this.getBucketKey(strategy, pattern));
    return bucket?.totalSamples || 0;
  }
  
  /**
   * Get overall learning readiness
   */
  getLearningReadiness(): {
    ready: boolean;
    strategies: Array<{
      strategy: StrategyName;
      samples: number;
      stable: boolean;
      readyForLearning: boolean;
    }>;
    overallSamples: number;
    message: string;
  } {
    const strategies: Array<{
      strategy: StrategyName;
      samples: number;
      stable: boolean;
      readyForLearning: boolean;
    }> = [];
    
    let totalSamples = 0;
    
    const strategyNames: StrategyName[] = ['fast', 'deep', 'react', 'research', 'verification'];
    
    for (const strategy of strategyNames) {
      const bucket = this.buckets.get(strategy);
      if (bucket) {
        strategies.push({
          strategy,
          samples: bucket.totalSamples,
          stable: bucket.isStable,
          readyForLearning: bucket.readyForLearning,
        });
        totalSamples += bucket.totalSamples;
      } else {
        strategies.push({
          strategy,
          samples: 0,
          stable: false,
          readyForLearning: false,
        });
      }
    }
    
    const readyCount = strategies.filter(s => s.readyForLearning).length;
    
    return {
      ready: readyCount >= 3, // At least 3 strategies ready
      strategies,
      overallSamples: totalSamples,
      message: readyCount < 3
        ? `Only ${readyCount}/5 strategies ready for learning. Need more samples.`
        : `${readyCount}/5 strategies ready for learning.`,
    };
  }
  
  /**
   * Get stability report
   */
  getStabilityReport(): {
    summary: string;
    strategies: Array<{
      strategy: StrategyName;
      pattern?: string;
      samples: number;
      successRate: number;
      qualityVariance: number;
      stable: boolean;
      readyForLearning: boolean;
    }>;
    warnings: string[];
  } {
    const strategies: Array<{
      strategy: StrategyName;
      pattern?: string;
      samples: number;
      successRate: number;
      qualityVariance: number;
      stable: boolean;
      readyForLearning: boolean;
    }> = [];
    
    const warnings: string[] = [];
    
    for (const [key, bucket] of this.buckets) {
      strategies.push({
        strategy: bucket.strategy,
        pattern: bucket.pattern,
        samples: bucket.totalSamples,
        successRate: bucket.successRate,
        qualityVariance: bucket.qualityVariance,
        stable: bucket.isStable,
        readyForLearning: bucket.readyForLearning,
      });
      
      // Generate warnings
      if (bucket.totalSamples >= this.minSamplesForLearning && !bucket.isStable) {
        warnings.push(
          `${bucket.strategy}${bucket.pattern ? ` (${bucket.pattern})` : ''} has ` +
          `${bucket.totalSamples} samples but is unstable (variance: ${(bucket.qualityVariance * 100).toFixed(1)}%)`
        );
      }
    }
    
    const readyCount = strategies.filter(s => s.readyForLearning).length;
    const summary = `${strategies.length} buckets tracked, ${readyCount} ready for learning, ${warnings.length} warnings`;
    
    return {
      summary,
      strategies: strategies.sort((a, b) => b.samples - a.samples),
      warnings,
    };
  }
  
  /**
   * Clear all samples
   */
  clear(): void {
    this.buckets.clear();
  }
  
  /**
   * Export state for persistence
   */
  exportState(): Record<string, unknown> {
    const state: Record<string, unknown> = {};
    
    for (const [key, bucket] of this.buckets) {
      state[key] = {
        totalSamples: bucket.totalSamples,
        successCount: bucket.successCount,
        failureCount: bucket.failureCount,
        averageQuality: bucket.averageQuality,
        averageTime: bucket.averageTime,
        successRate: bucket.successRate,
        qualityVariance: bucket.qualityVariance,
        successRateVariance: bucket.successRateVariance,
        isStable: bucket.isStable,
        stabilityScore: bucket.stabilityScore,
        readyForLearning: bucket.readyForLearning,
      };
    }
    
    return state;
  }
  
  /**
   * Import state from persistence
   */
  importState(state: Record<string, unknown>): void {
    for (const [key, data] of Object.entries(state)) {
      if (typeof data === 'object' && data !== null) {
        const d = data as Record<string, unknown>;
        const [strategy, pattern] = key.split(':');
        
        const bucket: SampleBucket = {
          strategy: strategy as StrategyName,
          pattern: pattern || undefined,
          totalSamples: d.totalSamples as number || 0,
          successCount: d.successCount as number || 0,
          failureCount: d.failureCount as number || 0,
          averageQuality: d.averageQuality as number || 0,
          averageTime: d.averageTime as number || 0,
          successRate: d.successRate as number || 0,
          recentSamples: [],
          qualityVariance: d.qualityVariance as number || 0,
          successRateVariance: d.successRateVariance as number || 0,
          isStable: d.isStable as boolean || false,
          stabilityScore: d.stabilityScore as number || 0,
          readyForLearning: d.readyForLearning as boolean || false,
          lastUpdated: new Date(),
        };
        
        this.buckets.set(key, bucket);
      }
    }
  }
}

// ============================================
// SINGLETON INSTANCE
// ============================================

let stabilityGuardInstance: StrategyStabilityGuard | null = null;

export function getStrategyStabilityGuard(): StrategyStabilityGuard {
  if (!stabilityGuardInstance) {
    stabilityGuardInstance = new StrategyStabilityGuard();
  }
  return stabilityGuardInstance;
}

export function createStrategyStabilityGuard(
  minSamplesForLearning?: number,
  minSamplesForPattern?: number,
  stabilityWindowSize?: number,
  stabilityVarianceThreshold?: number
): StrategyStabilityGuard {
  return new StrategyStabilityGuard(
    minSamplesForLearning,
    minSamplesForPattern,
    stabilityWindowSize,
    stabilityVarianceThreshold
  );
}
