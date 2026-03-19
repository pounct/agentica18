/**
 * Phoenix v4 - ReAct Strategy
 * 
 * FOR: Unknown territory, exploration, adaptive execution
 * 
 * Pattern:
 * - Think
 * - Act
 * - Observe
 * - Adapt
 * - Repeat
 * 
 * Objective: ADAPTATION
 */

import type { Strategy, StrategyName, GoalAnalysis, StrategyConfig } from '../strategy';
import { createDefaultConfig } from '../strategy';

// ============================================
// REACT STRATEGY IMPLEMENTATION
// ============================================

export class ReactStrategy implements Strategy {
  name: StrategyName = 'react';
  description = 'Adaptive execution for unknown territory. Think-Act-Observe-Adapt loops for exploration.';

  /**
   * Can handle exploration, high uncertainty goals
   */
  canHandle(analysis: GoalAnalysis): boolean {
    return (
      analysis.pattern === 'exploration' ||
      analysis.uncertainty > 0.5 ||
      analysis.pattern === 'unknown' ||
      analysis.requiresResearch
    );
  }

  /**
   * Score for strategy selection
   */
  getScore(analysis: GoalAnalysis): number {
    let score = 0.25;

    // High score for exploration pattern
    if (analysis.pattern === 'exploration') {
      score += 0.45;
    }

    // High score for high uncertainty
    if (analysis.uncertainty > 0.5) {
      score += 0.3;
    }

    // Unknown pattern
    if (analysis.pattern === 'unknown') {
      score += 0.25;
    }

    // Good for research too
    if (analysis.requiresResearch) {
      score += 0.15;
    }

    // Penalize for simple patterns
    if (analysis.pattern === 'simple_query') {
      score -= 0.2;
    }

    return Math.min(1, Math.max(0, score));
  }

  /**
   * Configure for ReAct execution
   */
  configure(analysis: GoalAnalysis): StrategyConfig {
    const reason = this.buildSelectionReason(analysis);
    
    // ReAct needs more iterations for exploration
    const baseIterations = 10;
    const uncertaintyBonus = Math.round(analysis.uncertainty * 5);
    const maxIterations = Math.min(18, baseIterations + uncertaintyBonus);
    
    return {
      ...createDefaultConfig('react', reason),
      
      // ReAct strategy overrides
      maxIterations,
      reflectionEnabled: true,
      improvementEnabled: false, // ReAct adapts, doesn't improve
      planningDepth: 'medium',
      decompositionEnabled: false, // ReAct discovers as it goes
      maxSubtasks: 3,
      parallelExecution: false, // ReAct is sequential by nature
      retryOnFailure: true,
      maxRetries: 2,
      qualityThreshold: 0.6,
      evaluationDepth: 'standard',
      customSettings: {
        // Core ReAct settings
        observeOnEachStep: true,
        adaptOnFailure: true,
        
        // Exploration settings
        exploreAlternatives: analysis.uncertainty > 0.6,
        trackObservations: true,
        learnFromActions: true,
        
        // Timeout for stuck situations
        stuckDetection: true,
        stuckThreshold: 3, // iterations without progress
      },
    };
  }

  /**
   * Build selection reason
   */
  private buildSelectionReason(analysis: GoalAnalysis): string {
    const reasons: string[] = [];
    
    if (analysis.pattern === 'exploration') {
      reasons.push('exploration pattern');
    }
    if (analysis.uncertainty > 0.5) {
      reasons.push('high uncertainty');
    }
    if (analysis.pattern === 'unknown') {
      reasons.push('unknown pattern');
    }
    if (analysis.requiresResearch) {
      reasons.push('requires research');
    }
    
    if (reasons.length === 0) {
      reasons.push('adaptive approach needed');
    }
    
    return `ReAct strategy selected: ${reasons.join(', ')}`;
  }
}

// ============================================
// FACTORY FUNCTION
// ============================================

export function createReactStrategy(): ReactStrategy {
  return new ReactStrategy();
}

// ============================================
// REACT EXECUTION STATE
// ============================================

export interface ReactState {
  // Current phase
  phase: 'think' | 'act' | 'observe' | 'adapt';
  
  // History
  thoughts: string[];
  actions: string[];
  observations: string[];
  adaptations: string[];
  
  // Tracking
  consecutiveFailures: number;
  lastProgress: number;
  isStuck: boolean;
}

export function createReactState(): ReactState {
  return {
    phase: 'think',
    thoughts: [],
    actions: [],
    observations: [],
    adaptations: [],
    consecutiveFailures: 0,
    lastProgress: 0,
    isStuck: false,
  };
}
