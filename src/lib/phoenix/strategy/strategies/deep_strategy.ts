/**
 * Phoenix v4 - Deep Strategy
 * 
 * FOR: Complex, analytical, multi-step tasks
 * 
 * Pattern:
 * - Decomposition
 * - Multi-step planning
 * - Reflection loops
 * - Improvement cycles
 * 
 * Objective: QUALITY
 */

import type { Strategy, StrategyName, GoalAnalysis, StrategyConfig } from '../strategy';
import { createDefaultConfig } from '../strategy';

// ============================================
// DEEP STRATEGY IMPLEMENTATION
// ============================================

export class DeepStrategy implements Strategy {
  name: StrategyName = 'deep';
  description = 'Thorough execution for complex tasks. Full decomposition, reflection loops, and quality optimization.';

  /**
   * Can handle complex, analytical goals
   */
  canHandle(analysis: GoalAnalysis): boolean {
    return (
      analysis.complexity > 0.5 ||
      analysis.pattern === 'complex_analysis' ||
      analysis.pattern === 'creation' ||
      analysis.requiresAnalysis ||
      analysis.estimatedSteps > 4
    );
  }

  /**
   * Score for strategy selection
   */
  getScore(analysis: GoalAnalysis): number {
    let score = 0.3;

    // High score for complex patterns
    if (analysis.pattern === 'complex_analysis') {
      score += 0.4;
    }

    if (analysis.pattern === 'creation') {
      score += 0.3;
    }

    // High score for high complexity
    if (analysis.complexity > 0.6) {
      score += 0.25;
    } else if (analysis.complexity > 0.4) {
      score += 0.15;
    }

    // High score for analysis needs
    if (analysis.requiresAnalysis) {
      score += 0.2;
    }

    // Many steps needed
    if (analysis.estimatedSteps > 4) {
      score += 0.15;
    }

    // Critical task
    if (analysis.isCritical) {
      score += 0.15;
    }

    // Penalize for time sensitivity (deep takes longer)
    if (analysis.isTimeSensitive) {
      score -= 0.2;
    }

    return Math.min(1, Math.max(0, score));
  }

  /**
   * Configure for deep execution
   */
  configure(analysis: GoalAnalysis): StrategyConfig {
    const reason = this.buildSelectionReason(analysis);
    
    // Calculate iterations based on complexity
    const baseIterations = 8;
    const complexityBonus = Math.round(analysis.complexity * 4);
    const maxIterations = Math.min(12, baseIterations + complexityBonus);
    
    // Calculate subtasks based on estimated steps
    const maxSubtasks = Math.min(7, Math.max(3, analysis.estimatedSteps));
    
    return {
      ...createDefaultConfig('deep', reason),
      
      // Deep strategy overrides
      maxIterations,
      reflectionEnabled: true,
      improvementEnabled: true,
      planningDepth: 'deep',
      decompositionEnabled: true,
      maxSubtasks,
      parallelExecution: false, // Deep is sequential for quality
      retryOnFailure: true,
      maxRetries: analysis.isCritical ? 5 : 3,
      qualityThreshold: analysis.isCritical ? 0.9 : 0.8,
      evaluationDepth: 'thorough',
      customSettings: {
        enableReflectionLoops: true,
        enableSelfCorrection: true,
        trackProgress: true,
      },
    };
  }

  /**
   * Build selection reason
   */
  private buildSelectionReason(analysis: GoalAnalysis): string {
    const reasons: string[] = [];
    
    if (analysis.pattern === 'complex_analysis') {
      reasons.push('complex analysis detected');
    }
    if (analysis.pattern === 'creation') {
      reasons.push('creation task');
    }
    if (analysis.complexity > 0.6) {
      reasons.push('high complexity');
    }
    if (analysis.requiresAnalysis) {
      reasons.push('requires analysis');
    }
    if (analysis.estimatedSteps > 4) {
      reasons.push('many steps needed');
    }
    if (analysis.isCritical) {
      reasons.push('critical task');
    }
    
    if (reasons.length === 0) {
      reasons.push('deep analysis required');
    }
    
    return `Deep strategy selected: ${reasons.join(', ')}`;
  }
}

// ============================================
// FACTORY FUNCTION
// ============================================

export function createDeepStrategy(): DeepStrategy {
  return new DeepStrategy();
}
