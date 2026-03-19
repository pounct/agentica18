/**
 * Phoenix v4 - Fast Strategy
 * 
 * FOR: Simple, quick, low-complexity tasks
 * 
 * Pattern:
 * - Minimal planning
 * - Direct execution
 * - Quick evaluation
 * 
 * Objective: SPEED
 */

import type { Strategy, StrategyName, GoalAnalysis, StrategyConfig } from '../strategy';
import { createDefaultConfig } from '../strategy';

// ============================================
// FAST STRATEGY IMPLEMENTATION
// ============================================

export class FastStrategy implements Strategy {
  name: StrategyName = 'fast';
  description = 'Quick execution for simple tasks. Minimal planning, direct execution, fast results.';

  /**
   * Can handle simple, low-complexity goals
   */
  canHandle(analysis: GoalAnalysis): boolean {
    return (
      analysis.complexity < 0.4 ||
      analysis.pattern === 'simple_query' ||
      analysis.isTimeSensitive ||
      analysis.estimatedSteps <= 2
    );
  }

  /**
   * Score for strategy selection
   */
  getScore(analysis: GoalAnalysis): number {
    let score = 0.5;

    // High score for simple patterns
    if (analysis.pattern === 'simple_query') {
      score += 0.35;
    }

    // High score for low complexity
    if (analysis.complexity < 0.3) {
      score += 0.25;
    } else if (analysis.complexity < 0.5) {
      score += 0.1;
    }

    // High score for time sensitivity
    if (analysis.isTimeSensitive) {
      score += 0.2;
    }

    // Low estimated steps
    if (analysis.estimatedSteps <= 2) {
      score += 0.15;
    }

    // Penalize for complexity
    if (analysis.complexity > 0.6) {
      score -= 0.3;
    }

    // Penalize for research/verification needs
    if (analysis.requiresResearch) score -= 0.1;
    if (analysis.requiresVerification) score -= 0.1;

    return Math.min(1, Math.max(0, score));
  }

  /**
   * Configure for fast execution
   */
  configure(analysis: GoalAnalysis): StrategyConfig {
    const reason = this.buildSelectionReason(analysis);
    
    return {
      ...createDefaultConfig('fast', reason),
      
      // Fast strategy overrides
      maxIterations: Math.min(3, analysis.estimatedSteps + 1),
      reflectionEnabled: false,
      improvementEnabled: false,
      planningDepth: 'shallow',
      decompositionEnabled: false,
      maxSubtasks: 1,
      parallelExecution: false,
      retryOnFailure: false,
      maxRetries: 0,
      qualityThreshold: analysis.isCritical ? 0.6 : 0.5,
      evaluationDepth: 'quick',
    };
  }

  /**
   * Build selection reason
   */
  private buildSelectionReason(analysis: GoalAnalysis): string {
    const reasons: string[] = [];
    
    if (analysis.pattern === 'simple_query') {
      reasons.push('simple query detected');
    }
    if (analysis.complexity < 0.3) {
      reasons.push('low complexity');
    }
    if (analysis.isTimeSensitive) {
      reasons.push('time-sensitive');
    }
    if (analysis.estimatedSteps <= 2) {
      reasons.push('few steps needed');
    }
    
    if (reasons.length === 0) {
      reasons.push('default fast approach');
    }
    
    return `Fast strategy selected: ${reasons.join(', ')}`;
  }
}

// ============================================
// FACTORY FUNCTION
// ============================================

export function createFastStrategy(): FastStrategy {
  return new FastStrategy();
}
