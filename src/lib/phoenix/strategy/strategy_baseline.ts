/**
 * Phoenix v4 - Strategy Baseline Lock
 * 
 * CRITICAL: Prevents Strategy Drift
 * 
 * Without baseline locking, learning will cause strategy scores to drift.
 * Fast might become "best" for everything because it's fast, not because it's good.
 * 
 * This is the FIRST LINE OF DEFENSE against unstable learning.
 * 
 * Key Principle: Learning can ADJUST, not REDEFINE.
 */

import type { StrategyName } from './strategy';

// ============================================
// BASELINE STRATEGY SCORES
// ============================================

/**
 * Baseline Strategy Scores
 * 
 * These are the "ground truth" scores for each strategy.
 * They represent the designed effectiveness of each strategy.
 * 
 * Learning can adjust these by MAX ±15%, but never more.
 * This prevents strategy scores from drifting too far from design.
 */
export const BASELINE_STRATEGY_SCORES: Record<StrategyName, number> = {
  fast: 0.65,        // Good for simple tasks, not complex
  deep: 0.82,        // Best for complex analysis
  react: 0.74,       // Good for exploration
  research: 0.78,    // Good for information gathering
  verification: 0.80, // Good for validation
};

/**
 * Baseline by Pattern
 * 
 * Default strategy preferences for each goal pattern.
 * These are the "expected best" strategies for each pattern.
 */
export const BASELINE_PATTERN_PREFERENCES: Record<string, StrategyName> = {
  'simple_query': 'fast',
  'complex_analysis': 'deep',
  'exploration': 'react',
  'research': 'research',
  'verification': 'verification',
  'creation': 'deep',
  'optimization': 'deep',
  'unknown': 'react',
};

// ============================================
// ADJUSTMENT LIMITS
// ============================================

/**
 * Maximum adjustment allowed from baseline
 * 
 * Learning can only adjust scores by ±15% from baseline.
 * This prevents runaway drift while allowing adaptation.
 */
export const MAX_ADJUSTMENT_PERCENT = 0.15; // 15%

/**
 * Minimum adjustment before applying (noise filter)
 * 
 * Adjustments smaller than 2% are considered noise.
 */
export const MIN_ADJUSTMENT_PERCENT = 0.02; // 2%

/**
 * Adjustment decay factor
 * 
 * Older adjustments have less weight.
 * This prevents old bad experiences from permanently affecting scores.
 */
export const ADJUSTMENT_DECAY = 0.95; // 5% decay per day

// ============================================
// STRATEGY ADJUSTMENT RECORD
// ============================================

export interface StrategyAdjustment {
  strategy: StrategyName;
  pattern?: string;              // Pattern-specific adjustment
  
  baselineScore: number;         // Original baseline
  currentAdjustment: number;     // Current adjustment (-0.15 to +0.15)
  effectiveScore: number;        // baseline + adjustment (clamped)
  
  adjustmentHistory: Array<{
    delta: number;               // What was changed
    reason: string;              // Why it was changed
    timestamp: Date;
    sampleCount: number;         // How many samples this is based on
  }>;
  
  lastAdjusted: Date;
  totalAdjustments: number;
}

// ============================================
// STRATEGY BASELINE LOCK
// ============================================

export class StrategyBaselineLock {
  private adjustments: Map<string, StrategyAdjustment> = new Map();
  private maxAdjustment: number;
  private minAdjustment: number;
  private decay: number;
  
  constructor(
    maxAdjustment: number = MAX_ADJUSTMENT_PERCENT,
    minAdjustment: number = MIN_ADJUSTMENT_PERCENT,
    decay: number = ADJUSTMENT_DECAY
  ) {
    this.maxAdjustment = maxAdjustment;
    this.minAdjustment = minAdjustment;
    this.decay = decay;
    
    // Initialize adjustments for all strategies
    this.initializeAdjustments();
  }
  
  /**
   * Initialize adjustments for all strategies
   */
  private initializeAdjustments(): void {
    for (const [strategy, baseline] of Object.entries(BASELINE_STRATEGY_SCORES)) {
      const key = this.getAdjustmentKey(strategy as StrategyName);
      this.adjustments.set(key, {
        strategy: strategy as StrategyName,
        baselineScore: baseline,
        currentAdjustment: 0,
        effectiveScore: baseline,
        adjustmentHistory: [],
        lastAdjusted: new Date(),
        totalAdjustments: 0,
      });
    }
  }
  
  /**
   * Get adjustment key (strategy + optional pattern)
   */
  private getAdjustmentKey(strategy: StrategyName, pattern?: string): string {
    return pattern ? `${strategy}:${pattern}` : strategy;
  }
  
  /**
   * Get effective score for a strategy
   * 
   * This is the BASELINE + APPROVED ADJUSTMENT.
   * Learning cannot push this beyond max adjustment.
   */
  getEffectiveScore(strategy: StrategyName, pattern?: string): number {
    const key = this.getAdjustmentKey(strategy, pattern);
    const adjustment = this.adjustments.get(key);
    
    if (!adjustment) {
      // No adjustment exists, return baseline
      return BASELINE_STRATEGY_SCORES[strategy];
    }
    
    // Apply decay if needed
    this.applyDecay(adjustment);
    
    return adjustment.effectiveScore;
  }
  
  /**
   * Get baseline score (before any adjustment)
   */
  getBaselineScore(strategy: StrategyName): number {
    return BASELINE_STRATEGY_SCORES[strategy];
  }
  
  /**
   * Get current adjustment for a strategy
   */
  getCurrentAdjustment(strategy: StrategyName, pattern?: string): number {
    const key = this.getAdjustmentKey(strategy, pattern);
    const adjustment = this.adjustments.get(key);
    return adjustment?.currentAdjustment || 0;
  }
  
  /**
   * Request an adjustment to a strategy score
   * 
   * This is the MAIN ENTRY POINT for learning.
   * Learning asks to adjust, but baseline lock CONTROLS the adjustment.
   * 
   * Returns: The ACTUAL adjustment applied (may be less than requested)
   */
  requestAdjustment(
    strategy: StrategyName,
    requestedDelta: number,
    reason: string,
    sampleCount: number,
    pattern?: string
  ): {
    applied: boolean;
    requestedDelta: number;
    actualDelta: number;
    reason: string;
    effectiveScore: number;
    message: string;
  } {
    const key = this.getAdjustmentKey(strategy, pattern);
    let adjustment = this.adjustments.get(key);
    
    // Create pattern-specific adjustment if needed
    if (!adjustment && pattern) {
      adjustment = {
        strategy,
        pattern,
        baselineScore: BASELINE_STRATEGY_SCORES[strategy],
        currentAdjustment: 0,
        effectiveScore: BASELINE_STRATEGY_SCORES[strategy],
        adjustmentHistory: [],
        lastAdjusted: new Date(),
        totalAdjustments: 0,
      };
      this.adjustments.set(key, adjustment);
    }
    
    if (!adjustment) {
      return {
        applied: false,
        requestedDelta,
        actualDelta: 0,
        reason,
        effectiveScore: BASELINE_STRATEGY_SCORES[strategy],
        message: 'Strategy not found in baseline',
      };
    }
    
    // Apply decay first
    this.applyDecay(adjustment);
    
    // Filter noise (too small adjustments)
    if (Math.abs(requestedDelta) < this.minAdjustment) {
      return {
        applied: false,
        requestedDelta,
        actualDelta: 0,
        reason,
        effectiveScore: adjustment.effectiveScore,
        message: `Adjustment too small (min: ${(this.minAdjustment * 100).toFixed(1)}%)`,
      };
    }
    
    // Calculate what adjustment would be
    const newAdjustment = adjustment.currentAdjustment + requestedDelta;
    
    // Clamp to max adjustment
    const clampedAdjustment = Math.max(
      -this.maxAdjustment,
      Math.min(this.maxAdjustment, newAdjustment)
    );
    
    const actualDelta = clampedAdjustment - adjustment.currentAdjustment;
    
    // Check if we're hitting the limit
    if (Math.abs(clampedAdjustment) >= this.maxAdjustment * 0.95) {
      console.warn(`[StrategyBaseline] Strategy ${strategy} near adjustment limit (${(clampedAdjustment * 100).toFixed(1)}%)`);
    }
    
    // Apply the adjustment
    adjustment.currentAdjustment = clampedAdjustment;
    adjustment.effectiveScore = adjustment.baselineScore + clampedAdjustment;
    adjustment.adjustmentHistory.push({
      delta: actualDelta,
      reason,
      timestamp: new Date(),
      sampleCount,
    });
    adjustment.lastAdjusted = new Date();
    adjustment.totalAdjustments++;
    
    return {
      applied: true,
      requestedDelta,
      actualDelta,
      reason,
      effectiveScore: adjustment.effectiveScore,
      message: actualDelta !== requestedDelta
        ? `Adjustment clamped to max ±${(this.maxAdjustment * 100).toFixed(0)}%`
        : 'Adjustment applied',
    };
  }
  
  /**
   * Apply decay to old adjustments
   * 
   * This ensures old bad experiences don't permanently affect scores.
   */
  private applyDecay(adjustment: StrategyAdjustment): void {
    const now = new Date();
    const hoursSinceLastAdjust = (now.getTime() - adjustment.lastAdjusted.getTime()) / (1000 * 60 * 60);
    
    // Only decay if more than 24 hours
    if (hoursSinceLastAdjust < 24) {
      return;
    }
    
    // Calculate decay factor (5% per day)
    const daysSinceLastAdjust = hoursSinceLastAdjust / 24;
    const decayFactor = Math.pow(this.decay, daysSinceLastAdjust);
    
    // Apply decay to adjustment
    const decayedAdjustment = adjustment.currentAdjustment * decayFactor;
    
    // Only update if significant
    if (Math.abs(decayedAdjustment - adjustment.currentAdjustment) > 0.001) {
      adjustment.currentAdjustment = decayedAdjustment;
      adjustment.effectiveScore = adjustment.baselineScore + decayedAdjustment;
    }
  }
  
  /**
   * Reset adjustment for a strategy
   */
  resetAdjustment(strategy: StrategyName, pattern?: string): void {
    const key = this.getAdjustmentKey(strategy, pattern);
    const adjustment = this.adjustments.get(key);
    
    if (adjustment) {
      adjustment.currentAdjustment = 0;
      adjustment.effectiveScore = adjustment.baselineScore;
      adjustment.adjustmentHistory.push({
        delta: -adjustment.currentAdjustment,
        reason: 'Manual reset',
        timestamp: new Date(),
        sampleCount: 0,
      });
      adjustment.lastAdjusted = new Date();
    }
  }
  
  /**
   * Reset all adjustments
   */
  resetAll(): void {
    this.adjustments.clear();
    this.initializeAdjustments();
  }
  
  /**
   * Get all adjustments
   */
  getAllAdjustments(): Map<string, StrategyAdjustment> {
    return new Map(this.adjustments);
  }
  
  /**
   * Get adjustment status for a strategy
   */
  getAdjustmentStatus(strategy: StrategyName, pattern?: string): {
    baseline: number;
    adjustment: number;
    effective: number;
    percentUsed: number;
    nearLimit: boolean;
  } {
    const baseline = BASELINE_STRATEGY_SCORES[strategy];
    const adjustment = this.getCurrentAdjustment(strategy, pattern);
    const effective = this.getEffectiveScore(strategy, pattern);
    
    const percentUsed = this.maxAdjustment > 0
      ? Math.abs(adjustment) / this.maxAdjustment
      : 0;
    
    return {
      baseline,
      adjustment,
      effective,
      percentUsed,
      nearLimit: percentUsed > 0.8,
    };
  }
  
  /**
   * Check if learning is healthy
   * 
   * Returns warnings if any strategy is near its adjustment limit
   */
  checkHealth(): {
    healthy: boolean;
    warnings: string[];
    strategiesNearLimit: StrategyName[];
  } {
    const warnings: string[] = [];
    const strategiesNearLimit: StrategyName[] = [];
    
    for (const [strategy, baseline] of Object.entries(BASELINE_STRATEGY_SCORES)) {
      const status = this.getAdjustmentStatus(strategy as StrategyName);
      
      if (status.nearLimit) {
        strategiesNearLimit.push(strategy as StrategyName);
        warnings.push(
          `Strategy ${strategy} near adjustment limit: ` +
          `baseline ${(baseline * 100).toFixed(0)}% → ` +
          `effective ${(status.effective * 100).toFixed(0)}% ` +
          `(${(status.percentUsed * 100).toFixed(0)}% of limit used)`
        );
      }
    }
    
    return {
      healthy: warnings.length === 0,
      warnings,
      strategiesNearLimit,
    };
  }
  
  /**
   * Export state for persistence
   */
  exportState(): Record<string, unknown> {
    const state: Record<string, unknown> = {};
    
    for (const [key, adjustment] of this.adjustments) {
      state[key] = {
        currentAdjustment: adjustment.currentAdjustment,
        effectiveScore: adjustment.effectiveScore,
        totalAdjustments: adjustment.totalAdjustments,
        lastAdjusted: adjustment.lastAdjusted,
      };
    }
    
    return state;
  }
  
  /**
   * Import state from persistence
   */
  importState(state: Record<string, unknown>): void {
    for (const [key, data] of Object.entries(state)) {
      const [strategy, pattern] = key.split(':');
      const adjustment = this.adjustments.get(key);
      
      if (adjustment && typeof data === 'object' && data !== null) {
        const d = data as Record<string, unknown>;
        adjustment.currentAdjustment = d.currentAdjustment as number || 0;
        adjustment.effectiveScore = d.effectiveScore as number || adjustment.baselineScore;
        adjustment.totalAdjustments = d.totalAdjustments as number || 0;
        adjustment.lastAdjusted = d.lastAdjusted as Date || new Date();
      }
    }
  }
}

// ============================================
// SINGLETON INSTANCE
// ============================================

let baselineLockInstance: StrategyBaselineLock | null = null;

export function getStrategyBaselineLock(): StrategyBaselineLock {
  if (!baselineLockInstance) {
    baselineLockInstance = new StrategyBaselineLock();
  }
  return baselineLockInstance;
}

export function createStrategyBaselineLock(
  maxAdjustment?: number,
  minAdjustment?: number,
  decay?: number
): StrategyBaselineLock {
  return new StrategyBaselineLock(maxAdjustment, minAdjustment, decay);
}
