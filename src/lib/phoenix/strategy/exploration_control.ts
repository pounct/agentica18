/**
 * Phoenix v4 - Exploration vs Exploitation Control
 * 
 * CRITICAL: Prevents Cognitive Stagnation
 * 
 * Without controlled exploration:
 * - Phoenix over-optimizes to what works now
 * - Stops trying alternatives
 * - Becomes "stuck" in local optima
 * 
 * Key Principle: 95% EXPLOIT best, 5% EXPLORE alternatives
 * 
 * This is NOT random selection.
 * It's CONTROLLED exploration based on:
 * - Confidence level
 * - Sample size
 * - Time since last exploration
 */

import type { StrategyName, GoalPattern } from './strategy';
import { getStrategyPerformanceStore } from './strategy_performance_store';
import { getStrategyBaselineLock, BASELINE_PATTERN_PREFERENCES } from './strategy_baseline';

// ============================================
// EXPLORATION PARAMETERS
// ============================================

/**
 * Base exploration rate
 * 
 * 5% means 1 in 20 selections will explore alternatives.
 * This is enough to discover new patterns without disrupting performance.
 */
export const BASE_EXPLORATION_RATE = 0.05; // 5%

/**
 * Confidence threshold for exploration
 * 
 * When confidence < 0.75, exploration is ALLOWED.
 * When confidence >= 0.75, exploration is RESTRICTED.
 * 
 * This ensures we explore more when uncertain,
 * and exploit more when confident.
 */
export const EXPLORATION_CONFIDENCE_THRESHOLD = 0.75;

/**
 * Minimum time between explorations for same pattern
 * 
 * Don't explore the same pattern twice in a row.
 * This prevents exploration from becoming noise.
 */
export const MIN_EXPLORATION_INTERVAL_MS = 60000; // 1 minute

/**
 * Exploration boost for new patterns
 * 
 * When a pattern has < 5 samples, boost exploration rate.
 */
export const NEW_PATTERN_EXPLORATION_BOOST = 0.15; // 15%

/**
 * Maximum viable alternatives to consider
 * 
 * Only explore strategies that are VIABLE (score > 0.4).
 * Don't waste time exploring clearly bad options.
 */
export const MIN_VIABLE_SCORE = 0.4;

// ============================================
// EXPLORATION RECORD
// ============================================

export interface ExplorationRecord {
  pattern: string;
  selectedStrategy: StrategyName;
  normalChoice: StrategyName;
  wasExploration: boolean;
  reason: string;
  confidence: number;
  timestamp: Date;
}

// ============================================
// EXPLORATION DECISION
// ============================================

export interface ExplorationDecision {
  shouldExplore: boolean;
  selectedStrategy: StrategyName;
  normalChoice: StrategyName;
  explorationType: 'none' | 'controlled' | 'forced' | 'boosted';
  reason: string;
  confidence: number;
  viableAlternatives: StrategyName[];
}

// ============================================
// EXPLORATION VS EXPLOITATION CONTROL
// ============================================

export class ExplorationControl {
  private explorationRate: number;
  private confidenceThreshold: number;
  private minIntervalMs: number;
  private newPatternBoost: number;
  private minViableScore: number;
  
  private recentExplorations: Map<string, Date> = new Map();
  private explorationHistory: ExplorationRecord[] = [];
  private maxHistory: number = 500;
  
  private performanceStore = getStrategyPerformanceStore();
  private baselineLock = getStrategyBaselineLock();
  
  constructor(
    explorationRate: number = BASE_EXPLORATION_RATE,
    confidenceThreshold: number = EXPLORATION_CONFIDENCE_THRESHOLD,
    minIntervalMs: number = MIN_EXPLORATION_INTERVAL_MS,
    newPatternBoost: number = NEW_PATTERN_EXPLORATION_BOOST,
    minViableScore: number = MIN_VIABLE_SCORE
  ) {
    this.explorationRate = explorationRate;
    this.confidenceThreshold = confidenceThreshold;
    this.minIntervalMs = minIntervalMs;
    this.newPatternBoost = newPatternBoost;
    this.minViableScore = minViableScore;
  }
  
  /**
   * Decide whether to explore or exploit
   * 
   * This is the MAIN ENTRY POINT for exploration decisions.
   * 
   * Returns: Decision with selected strategy and reasoning
   */
  decide(
    normalChoice: StrategyName,
    alternatives: Array<{ strategy: StrategyName; score: number }>,
    pattern: GoalPattern,
    confidence: number
  ): ExplorationDecision {
    const now = new Date();
    
    // Get viable alternatives (score > minimum)
    const viableAlternatives = alternatives
      .filter(a => a.score > this.minViableScore && a.strategy !== normalChoice)
      .map(a => a.strategy);
    
    // Check if exploration is needed
    
    // Case 1: No viable alternatives - must exploit
    if (viableAlternatives.length === 0) {
      return {
        shouldExplore: false,
        selectedStrategy: normalChoice,
        normalChoice,
        explorationType: 'none',
        reason: 'No viable alternatives available',
        confidence,
        viableAlternatives: [],
      };
    }
    
    // Case 2: Low confidence - forced exploration
    if (confidence < this.confidenceThreshold) {
      const selected = this.selectAlternative(viableAlternatives, normalChoice);
      this.recordExploration(pattern, selected, normalChoice, true, 'Low confidence forced exploration', confidence);
      
      return {
        shouldExplore: true,
        selectedStrategy: selected,
        normalChoice,
        explorationType: 'forced',
        reason: `Confidence ${(confidence * 100).toFixed(0)}% < threshold, forcing exploration`,
        confidence,
        viableAlternatives,
      };
    }
    
    // Case 3: New pattern - boosted exploration
    const patternSamples = this.getPatternSampleCount(pattern);
    if (patternSamples < 5) {
      const exploreDecision = this.randomDecision(this.newPatternBoost);
      if (exploreDecision) {
        const selected = this.selectAlternative(viableAlternatives, normalChoice);
        this.recordExploration(pattern, selected, normalChoice, true, 'New pattern boosted exploration', confidence);
        
        return {
          shouldExplore: true,
          selectedStrategy: selected,
          normalChoice,
          explorationType: 'boosted',
          reason: `New pattern (${patternSamples} samples), boosted exploration`,
          confidence,
          viableAlternatives,
        };
      }
    }
    
    // Case 4: Rate-limited exploration - check interval
    const lastExploration = this.recentExplorations.get(pattern);
    if (lastExploration && (now.getTime() - lastExploration.getTime()) < this.minIntervalMs) {
      // Too soon for exploration
      return {
        shouldExplore: false,
        selectedStrategy: normalChoice,
        normalChoice,
        explorationType: 'none',
        reason: 'Too soon since last exploration for this pattern',
        confidence,
        viableAlternatives,
      };
    }
    
    // Case 5: Normal controlled exploration
    const exploreDecision = this.randomDecision(this.explorationRate);
    if (exploreDecision) {
      const selected = this.selectAlternative(viableAlternatives, normalChoice);
      this.recordExploration(pattern, selected, normalChoice, true, 'Controlled exploration', confidence);
      
      return {
        shouldExplore: true,
        selectedStrategy: selected,
        normalChoice,
        explorationType: 'controlled',
        reason: `Random exploration (${(this.explorationRate * 100).toFixed(0)}% rate)`,
        confidence,
        viableAlternatives,
      };
    }
    
    // Default: Exploit
    return {
      shouldExplore: false,
      selectedStrategy: normalChoice,
      normalChoice,
      explorationType: 'none',
      reason: 'Exploiting best strategy',
      confidence,
      viableAlternatives,
    };
  }
  
  /**
   * Select an alternative strategy
   * 
   * Uses weighted selection based on baseline scores.
   * Better strategies are more likely to be explored.
   */
  private selectAlternative(
    alternatives: StrategyName[],
    normalChoice: StrategyName
  ): StrategyName {
    // Weight by effective score from baseline lock
    const weighted = alternatives.map(strategy => ({
      strategy,
      weight: this.baselineLock.getEffectiveScore(strategy),
    }));
    
    // Normalize weights
    const totalWeight = weighted.reduce((sum, w) => sum + w.weight, 0);
    const normalized = weighted.map(w => ({
      strategy: w.strategy,
      probability: w.weight / totalWeight,
    }));
    
    // Random selection based on weights
    const random = Math.random();
    let cumulative = 0;
    
    for (const item of normalized) {
      cumulative += item.probability;
      if (random < cumulative) {
        return item.strategy;
      }
    }
    
    // Fallback to first alternative
    return alternatives[0];
  }
  
  /**
   * Random decision based on probability
   */
  private randomDecision(probability: number): boolean {
    return Math.random() < probability;
  }
  
  /**
   * Get sample count for a pattern
   */
  private getPatternSampleCount(pattern: GoalPattern): number {
    let total = 0;
    const strategies: StrategyName[] = ['fast', 'deep', 'react', 'research', 'verification'];
    
    for (const strategy of strategies) {
      const agg = this.performanceStore.getAggregated(strategy, pattern);
      if (agg) {
        total += agg.sampleCount;
      }
    }
    
    return total;
  }
  
  /**
   * Record an exploration
   */
  private recordExploration(
    pattern: GoalPattern,
    selectedStrategy: StrategyName,
    normalChoice: StrategyName,
    wasExploration: boolean,
    reason: string,
    confidence: number
  ): void {
    const now = new Date();
    
    // Update recent explorations
    this.recentExplorations.set(pattern, now);
    
    // Add to history
    this.explorationHistory.push({
      pattern,
      selectedStrategy,
      normalChoice,
      wasExploration,
      reason,
      confidence,
      timestamp: now,
    });
    
    // Trim history
    if (this.explorationHistory.length > this.maxHistory) {
      this.explorationHistory = this.explorationHistory.slice(-this.maxHistory);
    }
  }
  
  /**
   * Get exploration statistics
   */
  getStatistics(): {
    totalDecisions: number;
    explorationCount: number;
    explorationRate: number;
    forcedExplorations: number;
    controlledExplorations: number;
    boostedExplorations: number;
    recentExplorations: Array<{
      pattern: string;
      selected: StrategyName;
      normal: StrategyName;
      reason: string;
      timestamp: Date;
    }>;
  } {
    const explorations = this.explorationHistory.filter(e => e.wasExploration);
    
    let forced = 0;
    let controlled = 0;
    let boosted = 0;
    
    for (const e of explorations) {
      if (e.reason.includes('forced')) forced++;
      else if (e.reason.includes('boosted')) boosted++;
      else if (e.reason.includes('Controlled')) controlled++;
    }
    
    return {
      totalDecisions: this.explorationHistory.length,
      explorationCount: explorations.length,
      explorationRate: this.explorationHistory.length > 0
        ? explorations.length / this.explorationHistory.length
        : 0,
      forcedExplorations: forced,
      controlledExplorations: controlled,
      boostedExplorations: boosted,
      recentExplorations: explorations.slice(-10).map(e => ({
        pattern: e.pattern,
        selected: e.selectedStrategy,
        normal: e.normalChoice,
        reason: e.reason,
        timestamp: e.timestamp,
      })),
    };
  }
  
  /**
   * Get exploration history
   */
  getHistory(): ExplorationRecord[] {
    return [...this.explorationHistory];
  }
  
  /**
   * Set exploration rate
   */
  setExplorationRate(rate: number): void {
    this.explorationRate = Math.max(0, Math.min(0.3, rate)); // Cap at 30%
  }
  
  /**
   * Clear history
   */
  clearHistory(): void {
    this.explorationHistory = [];
    this.recentExplorations.clear();
  }
  
  /**
   * Check exploration health
   * 
   * Returns warnings if exploration is too high or too low
   */
  checkHealth(): {
    healthy: boolean;
    warnings: string[];
    recommendations: string[];
  } {
    const warnings: string[] = [];
    const recommendations: string[] = [];
    const stats = this.getStatistics();
    
    // Check if exploration rate is too low
    if (stats.totalDecisions >= 100 && stats.explorationRate < 0.02) {
      warnings.push(`Exploration rate very low: ${(stats.explorationRate * 100).toFixed(1)}%`);
      recommendations.push('Consider increasing exploration rate to discover new patterns');
    }
    
    // Check if exploration rate is too high
    if (stats.explorationRate > 0.15) {
      warnings.push(`Exploration rate very high: ${(stats.explorationRate * 100).toFixed(1)}%`);
      recommendations.push('Consider reducing exploration rate to improve consistency');
    }
    
    // Check if forced explorations are too frequent
    if (stats.totalDecisions >= 50) {
      const forcedRate = stats.forcedExplorations / stats.totalDecisions;
      if (forcedRate > 0.2) {
        warnings.push(`High forced exploration rate: ${(forcedRate * 100).toFixed(1)}%`);
        recommendations.push('Strategy selection confidence may be too low');
      }
    }
    
    return {
      healthy: warnings.length === 0,
      warnings,
      recommendations,
    };
  }
}

// ============================================
// SINGLETON INSTANCE
// ============================================

let explorationControlInstance: ExplorationControl | null = null;

export function getExplorationControl(): ExplorationControl {
  if (!explorationControlInstance) {
    explorationControlInstance = new ExplorationControl();
  }
  return explorationControlInstance;
}

export function createExplorationControl(
  explorationRate?: number,
  confidenceThreshold?: number,
  minIntervalMs?: number,
  newPatternBoost?: number,
  minViableScore?: number
): ExplorationControl {
  return new ExplorationControl(
    explorationRate,
    confidenceThreshold,
    minIntervalMs,
    newPatternBoost,
    minViableScore
  );
}
