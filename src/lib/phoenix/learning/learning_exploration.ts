/**
 * Phoenix v4 - Learning Exploration
 * 
 * INTEGRATES LEARNING WITH EXPLORATION CONTROL
 * 
 * This module bridges Phase 8 Learning with Phase 7+ ExplorationControl.
 * 
 * The learning system can:
 * 1. Suggest exploration of under-explored strategies
 * 2. Boost exploration for strategies with potential
 * 3. Track exploration outcomes for learning
 * 
 * Key Principle: Exploration is CONTROLLED (5%), not random.
 */

import type { LearningConfig } from './learning_types';
import { DEFAULT_LEARNING_CONFIG } from './learning_types';
import type { StrategyName, GoalPattern } from '../strategy';
import { getLearningMemory } from './learning_memory';
import { getExplorationControl } from '../strategy/exploration_control';
import { getStrategyBaselineLock, BASELINE_STRATEGY_SCORES } from '../strategy/strategy_baseline';

// ============================================
// EXPLORATION RECOMMENDATION
// ============================================

export interface ExplorationRecommendation {
  strategy: StrategyName;
  reason: string;
  priority: 'high' | 'medium' | 'low';
  expectedBenefit: number;  // 0-1, how much we expect to learn
}

// ============================================
// LEARNING EXPLORATION MANAGER
// ============================================

export class LearningExplorationManager {
  private config: LearningConfig;
  private memory = getLearningMemory();
  private explorationControl = getExplorationControl();
  private baselineLock = getStrategyBaselineLock();
  
  constructor(config: LearningConfig = DEFAULT_LEARNING_CONFIG) {
    this.config = config;
  }
  
  /**
   * Get exploration recommendations
   * 
   * Suggests strategies that would benefit from exploration.
   */
  getExplorationRecommendations(pattern?: GoalPattern): ExplorationRecommendation[] {
    const recommendations: ExplorationRecommendation[] = [];
    const strategies: StrategyName[] = ['fast', 'deep', 'react', 'research', 'verification'];
    
    for (const strategy of strategies) {
      const sampleCount = pattern
        ? this.memory.getForStrategyAndPattern(strategy, pattern).length
        : this.memory.getCountForStrategy(strategy);
      
      // Under-explored strategy
      if (sampleCount < 10) {
        recommendations.push({
          strategy,
          reason: `Under-explored: only ${sampleCount} samples`,
          priority: 'high',
          expectedBenefit: 1 - (sampleCount / 10),
        });
      }
      // Strategy with potential (baseline is high but samples are low)
      else if (sampleCount < 30) {
        const baseline = BASELINE_STRATEGY_SCORES[strategy];
        const aggMetrics = this.memory.getAggregatedMetrics(strategy, pattern);
        
        if (aggMetrics && aggMetrics.normalizedScore > baseline * 0.9) {
          recommendations.push({
            strategy,
            reason: `Potential: score ${(aggMetrics.normalizedScore * 100).toFixed(0)}% near baseline`,
            priority: 'medium',
            expectedBenefit: 0.5,
          });
        }
      }
    }
    
    // Sort by priority and expected benefit
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    return recommendations.sort((a, b) => {
      const priorityDiff = priorityOrder[a.priority] - priorityOrder[b.priority];
      if (priorityDiff !== 0) return priorityDiff;
      return b.expectedBenefit - a.expectedBenefit;
    });
  }
  
  /**
   * Check if a strategy should be explored
   */
  shouldExplore(strategy: StrategyName, pattern?: GoalPattern): {
    shouldExplore: boolean;
    reason: string;
  } {
    const sampleCount = pattern
      ? this.memory.getForStrategyAndPattern(strategy, pattern).length
      : this.memory.getCountForStrategy(strategy);
    
    // Always explore if under-explored
    if (sampleCount < 5) {
      return {
        shouldExplore: true,
        reason: `Under-explored (${sampleCount} samples)`,
      };
    }
    
    // Check exploration statistics
    const stats = this.explorationControl.getStatistics();
    
    // Check if exploration rate is within budget
    if (stats.explorationRate >= this.config.explorationRate * 1.5) {
      return {
        shouldExplore: false,
        reason: 'Exploration budget exceeded',
      };
    }
    
    // Default: use exploration control's decision
    return {
      shouldExplore: stats.explorationRate < this.config.explorationRate,
      reason: `Current exploration rate: ${(stats.explorationRate * 100).toFixed(1)}%`,
    };
  }
  
  /**
   * Record exploration outcome
   * 
   * Called after exploring a strategy.
   */
  recordExplorationOutcome(
    strategy: StrategyName,
    pattern: GoalPattern,
    wasSuccessful: boolean,
    qualityScore: number
  ): void {
    // This is tracked through the normal observation pipeline
    // The exploration control tracks its own statistics
  }
  
  /**
   * Get exploration statistics
   */
  getStatistics(): {
    totalExplorations: number;
    explorationRate: number;
    byStrategy: Record<StrategyName, number>;
    successRate: number;
  } {
    const stats = this.explorationControl.getStatistics();
    
    // Calculate strategy-specific exploration counts
    const byStrategy: Record<StrategyName, number> = {
      fast: 0,
      deep: 0,
      react: 0,
      research: 0,
      verification: 0,
    };
    
    const history = this.explorationControl.getHistory();
    for (const entry of history) {
      if (entry.wasExploration) {
        byStrategy[entry.selectedStrategy]++;
      }
    }
    
    // Calculate success rate of explorations
    const explorationObservations = this.memory.getAll().filter(o => o.wasExploration);
    const successRate = explorationObservations.length > 0
      ? explorationObservations.filter(o => o.success).length / explorationObservations.length
      : 0;
    
    return {
      totalExplorations: stats.explorationCount,
      explorationRate: stats.explorationRate,
      byStrategy,
      successRate,
    };
  }
  
  /**
   * Get exploration health
   */
  getHealth(): {
    healthy: boolean;
    warnings: string[];
    recommendations: string[];
  } {
    const health = this.explorationControl.checkHealth();
    const stats = this.getStatistics();
    
    const warnings: string[] = [...health.warnings];
    const recommendations: string[] = [];
    
    // Check if we're exploring enough
    if (stats.explorationRate < 0.02 && stats.totalExplorations > 50) {
      warnings.push('Very low exploration rate may lead to stagnation');
      recommendations.push('Consider increasing exploration rate');
    }
    
    // Check if explorations are successful
    if (stats.successRate < 0.3 && stats.totalExplorations > 10) {
      warnings.push(`Low exploration success rate: ${(stats.successRate * 100).toFixed(0)}%`);
      recommendations.push('Review exploration strategy selection');
    }
    
    // Check if some strategies are never explored
    const neverExplored = Object.entries(stats.byStrategy)
      .filter(([_, count]) => count === 0)
      .map(([strategy]) => strategy);
    
    if (neverExplored.length > 0 && stats.totalExplorations > 20) {
      warnings.push(`Strategies never explored: ${neverExplored.join(', ')}`);
      recommendations.push('Consider forced exploration of these strategies');
    }
    
    return {
      healthy: warnings.length === 0,
      warnings,
      recommendations,
    };
  }
  
  /**
   * Set exploration rate
   * 
   * This affects both learning exploration and strategy selection exploration.
   */
  setExplorationRate(rate: number): void {
    this.config.explorationRate = Math.max(0, Math.min(0.3, rate));
    this.explorationControl.setExplorationRate(this.config.explorationRate);
  }
  
  /**
   * Get current exploration rate
   */
  getExplorationRate(): number {
    return this.config.explorationRate;
  }
}

// ============================================
// SINGLETON INSTANCE
// ============================================

let explorationManagerInstance: LearningExplorationManager | null = null;

export function getLearningExplorationManager(): LearningExplorationManager {
  if (!explorationManagerInstance) {
    explorationManagerInstance = new LearningExplorationManager();
  }
  return explorationManagerInstance;
}

export function createLearningExplorationManager(config?: LearningConfig): LearningExplorationManager {
  return new LearningExplorationManager(config);
}
