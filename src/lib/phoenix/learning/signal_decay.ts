/**
 * Phoenix v4 - Signal Decay System
 * 
 * CONFIDENCE FRESHNESS
 * 
 * Problem it solves:
 * 
 * Learning signals have a confidence score, but that confidence
 * doesn't decay over time. A signal generated 24 hours ago has
 * the same weight as one generated 1 minute ago.
 * 
 * This leads to:
 *   - Stale signals influencing decisions
 *   - Old patterns overriding new observations
 *   - Slow adaptation to changing conditions
 * 
 * Solution:
 *   confidence = baseConfidence × freshnessFactor
 *   freshnessFactor = exp(-age / halfLife)
 * 
 * A signal's influence naturally fades over time.
 */

import type { LearningSignal } from './learning_types';

// ============================================
// TYPES
// ============================================

export interface DecayConfig {
  // Half-life in milliseconds (time for confidence to drop to 50%)
  defaultHalfLifeMs: number;
  
  // Per-strategy half-lives (some strategies adapt faster)
  strategyHalfLives: Record<string, number>;
  
  // Minimum confidence threshold (below this = signal ignored)
  minConfidenceThreshold: number;
  
  // Maximum age (signals older than this are discarded)
  maxSignalAgeMs: number;
  
  // Decay function type
  decayType: 'exponential' | 'linear' | 'step';
  
  // Step decay config (if decayType is 'step')
  stepDecayIntervals?: Array<{
    ageMs: number;
    multiplier: number;
  }>;
}

export const DEFAULT_DECAY_CONFIG: DecayConfig = {
  defaultHalfLifeMs: 6 * 60 * 60 * 1000, // 6 hours
  
  strategyHalfLives: {
    fast: 2 * 60 * 60 * 1000,        // 2 hours - fast adapts quickly
    deep: 12 * 60 * 60 * 1000,       // 12 hours - deep adapts slowly
    react: 4 * 60 * 60 * 1000,       // 4 hours
    research: 8 * 60 * 60 * 1000,    // 8 hours
    verification: 24 * 60 * 60 * 1000, // 24 hours - very stable
  },
  
  minConfidenceThreshold: 0.3,  // Below 30% confidence, ignore
  maxSignalAgeMs: 48 * 60 * 60 * 1000, // 48 hours max
  
  decayType: 'exponential',
  
  stepDecayIntervals: [
    { ageMs: 1 * 60 * 60 * 1000, multiplier: 1.0 },   // 0-1h: 100%
    { ageMs: 6 * 60 * 60 * 1000, multiplier: 0.75 },  // 1-6h: 75%
    { ageMs: 24 * 60 * 60 * 1000, multiplier: 0.5 },  // 6-24h: 50%
    { ageMs: 48 * 60 * 60 * 1000, multiplier: 0.25 }, // 24-48h: 25%
  ],
};

export interface DecayResult {
  originalConfidence: number;
  decayedConfidence: number;
  freshnessFactor: number;
  ageMs: number;
  isExpired: boolean;
  shouldApply: boolean;
  reason: string;
}

export interface SignalWithDecay extends LearningSignal {
  decayInfo?: DecayResult;
}

// ============================================
// SIGNAL DECAY CALCULATOR
// ============================================

export class SignalDecayCalculator {
  private config: DecayConfig;
  
  constructor(config?: Partial<DecayConfig>) {
    this.config = { ...DEFAULT_DECAY_CONFIG, ...config };
  }
  
  // ============================================
  // MAIN API
  // ============================================
  
  /**
   * Calculate decayed confidence for a signal
   */
  calculateDecay(signal: LearningSignal): DecayResult {
    const now = Date.now();
    const signalTime = signal.generatedAt.getTime();
    const ageMs = now - signalTime;
    
    // Check if expired
    if (ageMs > this.config.maxSignalAgeMs) {
      return {
        originalConfidence: signal.confidence,
        decayedConfidence: 0,
        freshnessFactor: 0,
        ageMs,
        isExpired: true,
        shouldApply: false,
        reason: 'Signal expired (too old)',
      };
    }
    
    // Calculate freshness factor
    const freshnessFactor = this.calculateFreshnessFactor(signal.strategy, ageMs);
    
    // Apply decay
    const decayedConfidence = signal.confidence * freshnessFactor;
    
    // Check threshold
    const shouldApply = decayedConfidence >= this.config.minConfidenceThreshold;
    
    // Determine reason
    let reason: string;
    if (!shouldApply) {
      reason = `Confidence below threshold: ${decayedConfidence.toFixed(2)} < ${this.config.minConfidenceThreshold}`;
    } else if (freshnessFactor < 0.5) {
      reason = `Signal aging (freshness: ${(freshnessFactor * 100).toFixed(0)}%)`;
    } else {
      reason = 'Signal fresh';
    }
    
    return {
      originalConfidence: signal.confidence,
      decayedConfidence,
      freshnessFactor,
      ageMs,
      isExpired: false,
      shouldApply,
      reason,
    };
  }
  
  /**
   * Apply decay to a signal
   * 
   * Returns a new signal with decayed confidence
   */
  applyDecay(signal: LearningSignal): SignalWithDecay {
    const decayInfo = this.calculateDecay(signal);
    
    return {
      ...signal,
      confidence: decayInfo.decayedConfidence,
      decayInfo,
      shouldApply: decayInfo.shouldApply,
    };
  }
  
  /**
   * Filter signals by freshness
   */
  filterByFreshness(signals: LearningSignal[]): LearningSignal[] {
    return signals.filter(signal => {
      const decay = this.calculateDecay(signal);
      return decay.shouldApply;
    });
  }
  
  /**
   * Sort signals by effective confidence (decayed)
   */
  sortByEffectiveConfidence(signals: LearningSignal[]): LearningSignal[] {
    return [...signals].sort((a, b) => {
      const decayA = this.calculateDecay(a);
      const decayB = this.calculateDecay(b);
      return decayB.decayedConfidence - decayA.decayedConfidence;
    });
  }
  
  /**
   * Get the most relevant signal (highest decayed confidence)
   */
  getMostRelevantSignal(signals: LearningSignal[]): LearningSignal | null {
    const validSignals = this.filterByFreshness(signals);
    if (validSignals.length === 0) return null;
    
    const sorted = this.sortByEffectiveConfidence(validSignals);
    return sorted[0];
  }
  
  // ============================================
  // FRESHNESS CALCULATION
  // ============================================
  
  private calculateFreshnessFactor(strategy: string, ageMs: number): number {
    switch (this.config.decayType) {
      case 'exponential':
        return this.exponentialDecay(strategy, ageMs);
      case 'linear':
        return this.linearDecay(strategy, ageMs);
      case 'step':
        return this.stepDecay(ageMs);
      default:
        return this.exponentialDecay(strategy, ageMs);
    }
  }
  
  /**
   * Exponential decay: freshness = exp(-age / halfLife)
   */
  private exponentialDecay(strategy: string, ageMs: number): number {
    const halfLife = this.getHalfLife(strategy);
    return Math.exp(-ageMs / halfLife);
  }
  
  /**
   * Linear decay: freshness = 1 - (age / maxAge)
   */
  private linearDecay(strategy: string, ageMs: number): number {
    const maxAge = this.getHalfLife(strategy) * 4; // Use 4x half-life as max
    return Math.max(0, 1 - (ageMs / maxAge));
  }
  
  /**
   * Step decay: freshness drops in discrete steps
   */
  private stepDecay(ageMs: number): number {
    const intervals = this.config.stepDecayIntervals || DEFAULT_DECAY_CONFIG.stepDecayIntervals!;
    
    for (let i = intervals.length - 1; i >= 0; i--) {
      if (ageMs >= intervals[i].ageMs) {
        return intervals[i].multiplier;
      }
    }
    
    return 1.0; // Fresh
  }
  
  private getHalfLife(strategy: string): number {
    return this.config.strategyHalfLives[strategy] || this.config.defaultHalfLifeMs;
  }
  
  // ============================================
  // UTILITIES
  // ============================================
  
  /**
   * Get the effective half-life for a strategy
   */
  getEffectiveHalfLife(strategy: string): number {
    return this.getHalfLife(strategy);
  }
  
  /**
   * Estimate remaining relevance time
   */
  estimateRemainingRelevance(signal: LearningSignal): number {
    const decay = this.calculateDecay(signal);
    
    if (decay.isExpired || !decay.shouldApply) {
      return 0;
    }
    
    // Time until confidence drops below threshold
    // For exponential: decayed = original * exp(-age / halfLife)
    // We want: threshold = original * exp(-age / halfLife)
    // So: age = -halfLife * ln(threshold / original)
    
    const halfLife = this.getHalfLife(signal.strategy);
    const threshold = this.config.minConfidenceThreshold;
    const original = signal.confidence;
    
    if (original <= threshold) {
      return 0;
    }
    
    const ageAtThreshold = -halfLife * Math.log(threshold / original);
    const remaining = ageAtThreshold - decay.ageMs;
    
    return Math.max(0, remaining);
  }
  
  /**
   * Get statistics about signal freshness
   */
  getStatistics(signals: LearningSignal[]): {
    total: number;
    fresh: number;
    aging: number;
    expired: number;
    averageFreshness: number;
  } {
    let fresh = 0;
    let aging = 0;
    let expired = 0;
    let totalFreshness = 0;
    
    for (const signal of signals) {
      const decay = this.calculateDecay(signal);
      
      if (decay.isExpired) {
        expired++;
      } else if (decay.freshnessFactor >= 0.75) {
        fresh++;
      } else {
        aging++;
      }
      
      totalFreshness += decay.freshnessFactor;
    }
    
    return {
      total: signals.length,
      fresh,
      aging,
      expired,
      averageFreshness: signals.length > 0 ? totalFreshness / signals.length : 0,
    };
  }
  
  // ============================================
  // CONFIG
  // ============================================
  
  getConfig(): DecayConfig {
    return { ...this.config };
  }
  
  updateConfig(updates: Partial<DecayConfig>): void {
    this.config = { ...this.config, ...updates };
  }
}

// ============================================
// SINGLETON
// ============================================

let instance: SignalDecayCalculator | null = null;

export function getSignalDecayCalculator(): SignalDecayCalculator {
  if (!instance) {
    instance = new SignalDecayCalculator();
  }
  return instance;
}

export function createSignalDecayCalculator(config?: Partial<DecayConfig>): SignalDecayCalculator {
  return new SignalDecayCalculator(config);
}

// ============================================
// CONVENIENCE FUNCTIONS
// ============================================

/**
 * Quick decay calculation
 */
export function calculateSignalDecay(signal: LearningSignal): DecayResult {
  return getSignalDecayCalculator().calculateDecay(signal);
}

/**
 * Quick freshness check
 */
export function isSignalFresh(signal: LearningSignal, threshold = 0.5): boolean {
  const decay = calculateSignalDecay(signal);
  return decay.freshnessFactor >= threshold && decay.shouldApply;
}

/**
 * Get age label for display
 */
export function getSignalAgeLabel(signal: LearningSignal): string {
  const ageMs = Date.now() - signal.generatedAt.getTime();
  
  const minutes = Math.floor(ageMs / 60000);
  const hours = Math.floor(ageMs / 3600000);
  const days = Math.floor(ageMs / 86400000);
  
  if (days > 0) return `${days}d old`;
  if (hours > 0) return `${hours}h old`;
  if (minutes > 0) return `${minutes}m old`;
  return 'just now';
}
