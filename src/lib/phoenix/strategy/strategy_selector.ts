/**
 * Phoenix v4 - Strategy Selector
 * 
 * THE KEY COMPONENT for adaptive intelligence.
 * 
 * This is what makes Phoenix truly intelligent:
 * It doesn't just decide WHAT to do, it decides HOW to think.
 * 
 * Selection is DETERMINISTIC (rule-based), not LLM-based.
 * This ensures stability and predictability.
 */

import type { 
  StrategyName, 
  GoalAnalysis, 
  GoalPattern,
  StrategySelection,
  StrategyConfig,
  DecisionTrace,
} from './strategy';
import { StrategyRegistry, getStrategyRegistry } from './strategy_registry';
import { getStrategyBaselineLock } from './strategy_baseline';
import { getStrategyStabilityGuard } from './strategy_stability_guard';
import { getStrategyPerformanceStore } from './strategy_performance_store';
import { getExplorationControl } from './exploration_control';

// ============================================
// SCORING RESULT WITH FACTORS
// ============================================

interface ScoredStrategy {
  strategy: StrategyName;
  score: number;
  reason: string;
  factors: string[];  // For decision trace
}

// ============================================
// GOAL ANALYZER
// ============================================

export class GoalAnalyzer {
  /**
   * Analyze a goal to determine its characteristics
   * This is the intelligence behind strategy selection
   */
  analyze(goal: string): GoalAnalysis {
    const lowerGoal = goal.toLowerCase();
    
    // Detect pattern
    const pattern = this.detectPattern(goal, lowerGoal);
    
    // Calculate complexity
    const complexity = this.calculateComplexity(goal, pattern);
    
    // Estimate steps
    const estimatedSteps = this.estimateSteps(goal, pattern, complexity);
    
    // Calculate uncertainty
    const uncertainty = this.calculateUncertainty(goal, pattern);
    
    // Determine characteristics
    const requiresResearch = this.detectResearchNeed(goal, lowerGoal);
    const requiresVerification = this.detectVerificationNeed(goal, lowerGoal);
    const requiresAnalysis = this.detectAnalysisNeed(goal, lowerGoal);
    const isTimeSensitive = this.detectTimeSensitivity(goal, lowerGoal);
    const isCritical = this.detectCriticality(goal, lowerGoal);
    
    // Build reason
    const analysisReason = this.buildAnalysisReason({
      pattern,
      complexity,
      estimatedSteps,
      uncertainty,
      requiresResearch,
      requiresVerification,
      requiresAnalysis,
      isTimeSensitive,
      isCritical,
    });
    
    return {
      goal,
      complexity,
      estimatedSteps,
      uncertainty,
      requiresResearch,
      requiresVerification,
      requiresAnalysis,
      isTimeSensitive,
      isCritical,
      pattern,
      analysisReason,
    };
  }

  /**
   * Detect goal pattern
   */
  private detectPattern(goal: string, lowerGoal: string): GoalPattern {
    // Simple query patterns
    const simplePatterns = [
      /^(what|who|when|where|is|are|can|does|do)\s/i,
      /^(give me|tell me|show me|get)\s/i,
      /^(summarize|summarise|brief|quick)\s/i,
    ];
    
    // Complex analysis patterns
    const complexPatterns = [
      /(analyze|analyse|evaluate|assess|compare|contrast)/i,
      /(design|architect|build|create|develop|implement)/i,
      /(explain|describe|elaborate|detail)\s+(how|why|what)/i,
      /(step[- ]by[- ]step|comprehensive|thorough)/i,
    ];
    
    // Exploration patterns
    const explorationPatterns = [
      /(explore|investigate|try|experiment|discover)/i,
      /(figure out|find out|work out)/i,
      /(i don't know|not sure|unclear)/i,
    ];
    
    // Research patterns
    const researchPatterns = [
      /(research|search|find|gather|collect)\s+(information|data|facts)/i,
      /(look up|search for|find out about)/i,
      /(what are|compare|best|review)/i,
    ];
    
    // Verification patterns
    const verificationPatterns = [
      /(verify|validate|check|confirm|ensure)/i,
      /(test|debug|fix|correct|review)/i,
      /(is (this|it) correct|right|accurate)/i,
    ];
    
    // Creation patterns
    const creationPatterns = [
      /(create|make|build|generate|write|compose)/i,
      /(design|develop|implement|code|program)/i,
    ];
    
    // Optimization patterns
    const optimizationPatterns = [
      /(optimize|optimise|improve|enhance|refine)/i,
      /(better|faster|more efficient)/i,
      /(reduce|increase|maximize|minimize)/i,
    ];
    
    // Check patterns in order of specificity
    if (verificationPatterns.some(p => p.test(goal))) {
      return 'verification';
    }
    if (explorationPatterns.some(p => p.test(goal))) {
      return 'exploration';
    }
    if (researchPatterns.some(p => p.test(goal))) {
      return 'research';
    }
    if (optimizationPatterns.some(p => p.test(goal))) {
      return 'optimization';
    }
    if (creationPatterns.some(p => p.test(goal))) {
      return 'creation';
    }
    if (complexPatterns.some(p => p.test(goal))) {
      return 'complex_analysis';
    }
    if (simplePatterns.some(p => p.test(goal))) {
      return 'simple_query';
    }
    
    return 'unknown';
  }

  /**
   * Calculate complexity score (0-1)
   */
  private calculateComplexity(goal: string, pattern: GoalPattern): number {
    let complexity = 0.3; // Base complexity
    
    // Pattern-based adjustments
    const patternComplexity: Record<GoalPattern, number> = {
      simple_query: -0.2,
      complex_analysis: 0.4,
      exploration: 0.3,
      research: 0.2,
      creation: 0.3,
      verification: 0.2,
      optimization: 0.3,
      unknown: 0,
    };
    complexity += patternComplexity[pattern] || 0;
    
    // Length factor (longer = more complex)
    const wordCount = goal.split(/\s+/).length;
    if (wordCount > 20) complexity += 0.15;
    if (wordCount > 40) complexity += 0.1;
    
    // Multiple clauses
    const clauses = (goal.match(/[,;]/g) || []).length;
    complexity += clauses * 0.05;
    
    // Keywords suggesting complexity
    const complexKeywords = [
      'multiple', 'several', 'various', 'complex', 'comprehensive',
      'thorough', 'detailed', 'extensive', 'deep', 'complete'
    ];
    for (const keyword of complexKeywords) {
      if (goal.toLowerCase().includes(keyword)) {
        complexity += 0.05;
      }
    }
    
    return Math.min(1, Math.max(0, complexity));
  }

  /**
   * Estimate number of steps needed
   */
  private estimateSteps(goal: string, pattern: GoalPattern, complexity: number): number {
    // Base steps by pattern
    const baseSteps: Record<GoalPattern, number> = {
      simple_query: 1,
      complex_analysis: 5,
      exploration: 4,
      research: 4,
      creation: 5,
      verification: 3,
      optimization: 4,
      unknown: 3,
    };
    
    let steps = baseSteps[pattern] || 3;
    
    // Adjust by complexity
    steps += Math.round(complexity * 3);
    
    // Word count adjustment
    const wordCount = goal.split(/\s+/).length;
    if (wordCount > 30) steps += 1;
    if (wordCount > 50) steps += 1;
    
    return Math.min(10, Math.max(1, steps));
  }

  /**
   * Calculate uncertainty score (0-1)
   */
  private calculateUncertainty(goal: string, pattern: GoalPattern): number {
    let uncertainty = 0.3;
    
    // Exploration = high uncertainty
    if (pattern === 'exploration') uncertainty += 0.4;
    if (pattern === 'unknown') uncertainty += 0.3;
    
    // Keywords suggesting uncertainty
    const uncertainKeywords = [
      'might', 'maybe', 'perhaps', 'possibly', 'could',
      'not sure', 'unclear', 'uncertain', 'unknown'
    ];
    for (const keyword of uncertainKeywords) {
      if (goal.toLowerCase().includes(keyword)) {
        uncertainty += 0.1;
      }
    }
    
    // Known = lower uncertainty
    const certainKeywords = [
      'exactly', 'specifically', 'precisely', 'definitely'
    ];
    for (const keyword of certainKeywords) {
      if (goal.toLowerCase().includes(keyword)) {
        uncertainty -= 0.1;
      }
    }
    
    return Math.min(1, Math.max(0, uncertainty));
  }

  /**
   * Detect if research is needed
   */
  private detectResearchNeed(goal: string, lowerGoal: string): boolean {
    const researchKeywords = [
      'research', 'search', 'find', 'gather', 'collect',
      'look up', 'information', 'data', 'facts', 'sources'
    ];
    return researchKeywords.some(k => lowerGoal.includes(k));
  }

  /**
   * Detect if verification is needed
   */
  private detectVerificationNeed(goal: string, lowerGoal: string): boolean {
    const verificationKeywords = [
      'verify', 'validate', 'check', 'confirm', 'ensure',
      'test', 'correct', 'accurate', 'right', 'proper'
    ];
    return verificationKeywords.some(k => lowerGoal.includes(k));
  }

  /**
   * Detect if deep analysis is needed
   */
  private detectAnalysisNeed(goal: string, lowerGoal: string): boolean {
    const analysisKeywords = [
      'analyze', 'analyse', 'evaluate', 'assess', 'compare',
      'explain', 'reason', 'understand', 'why', 'how'
    ];
    return analysisKeywords.some(k => lowerGoal.includes(k));
  }

  /**
   * Detect if time is critical
   */
  private detectTimeSensitivity(goal: string, lowerGoal: string): boolean {
    const timeKeywords = [
      'quick', 'fast', 'urgent', 'asap', 'immediately',
      'now', 'hurry', 'brief', 'short', 'concise'
    ];
    return timeKeywords.some(k => lowerGoal.includes(k));
  }

  /**
   * Detect if the task is critical
   */
  private detectCriticality(goal: string, lowerGoal: string): boolean {
    const criticalKeywords = [
      'critical', 'important', 'crucial', 'essential', 'vital',
      'must', 'required', 'necessary', 'key', 'major'
    ];
    return criticalKeywords.some(k => lowerGoal.includes(k));
  }

  /**
   * Build human-readable analysis reason
   */
  private buildAnalysisReason(params: {
    pattern: GoalPattern;
    complexity: number;
    estimatedSteps: number;
    uncertainty: number;
    requiresResearch: boolean;
    requiresVerification: boolean;
    requiresAnalysis: boolean;
    isTimeSensitive: boolean;
    isCritical: boolean;
  }): string {
    const reasons: string[] = [];
    
    reasons.push(`Pattern: ${params.pattern}`);
    reasons.push(`Complexity: ${(params.complexity * 100).toFixed(0)}%`);
    reasons.push(`Est. steps: ${params.estimatedSteps}`);
    
    if (params.requiresResearch) reasons.push('needs research');
    if (params.requiresVerification) reasons.push('needs verification');
    if (params.requiresAnalysis) reasons.push('needs analysis');
    if (params.isTimeSensitive) reasons.push('time-sensitive');
    if (params.isCritical) reasons.push('critical');
    if (params.uncertainty > 0.5) reasons.push(`uncertainty: ${(params.uncertainty * 100).toFixed(0)}%`);
    
    return reasons.join(', ');
  }
}

// ============================================
// STRATEGY SELECTOR
// ============================================

export class StrategySelector {
  private registry: StrategyRegistry;
  private analyzer: GoalAnalyzer;
  
  // Protection mechanisms for Strategy Drift prevention
  private baselineLock = getStrategyBaselineLock();
  private stabilityGuard = getStrategyStabilityGuard();
  private performanceStore = getStrategyPerformanceStore();
  private explorationControl = getExplorationControl();
  
  // Option to disable protection (for testing)
  private useProtection: boolean;
  
  constructor(registry?: StrategyRegistry, useProtection: boolean = true) {
    this.registry = registry || getStrategyRegistry();
    this.analyzer = new GoalAnalyzer();
    this.useProtection = useProtection;
  }

  /**
   * Select the best strategy for a goal
   * 
   * This is the CORE INTELLIGENCE of the Strategy Layer.
   * Uses deterministic rules, NOT LLM.
   * 
   * NOW WITH STRATEGY DRIFT PROTECTION:
   * 1. Baseline Lock - scores can only adjust ±15%
   * 2. Stability Guard - need 30 samples before learning
   * 3. Exploration Control - 5% controlled exploration
   */
  select(goal: string): StrategySelection {
    // Step 1: Analyze the goal
    const analysis = this.analyzer.analyze(goal);
    
    // Step 2: Score all strategies (with factors for trace)
    const scores = this.scoreAllStrategies(analysis);
    
    // Step 3: Apply baseline adjustments (if protection enabled)
    const adjustedScores = this.useProtection 
      ? this.applyBaselineAdjustments(scores, analysis.pattern)
      : scores;
    
    // Step 4: Select best strategy
    const sortedScores = adjustedScores.sort((a, b) => b.score - a.score);
    let winner = sortedScores[0];
    const second = sortedScores[1];
    
    // Step 5: Apply exploration control (if protection enabled)
    if (this.useProtection) {
      const explorationDecision = this.explorationControl.decide(
        winner.strategy,
        sortedScores.slice(1).map(s => ({ strategy: s.strategy, score: s.score })),
        analysis.pattern,
        this.calculateConfidence(sortedScores)
      );
      
      if (explorationDecision.shouldExplore) {
        // Find the selected strategy in sorted scores
        const exploredStrategy = sortedScores.find(s => s.strategy === explorationDecision.selectedStrategy);
        if (exploredStrategy) {
          winner = exploredStrategy;
          winner.factors.push(`[EXPLORATION: ${explorationDecision.reason}]`);
        }
      }
    }
    
    // Step 6: Calculate confidence and gap
    const winnerGap = second ? winner.score - second.score : 1;
    const winnerMargin = second ? (winnerGap / second.score) * 100 : 100;
    const confidence = this.calculateConfidence(sortedScores);
    
    // Step 7: Build decision trace (CRITICAL for debug and learning)
    const decisionTrace: DecisionTrace = {
      complexityScore: analysis.complexity,
      uncertaintyScore: analysis.uncertainty,
      detectedPattern: analysis.pattern,
      patternConfidence: this.calculatePatternConfidence(analysis),
      keywordMatches: this.extractKeywordMatches(goal),
      flags: {
        requiresResearch: analysis.requiresResearch,
        requiresVerification: analysis.requiresVerification,
        requiresAnalysis: analysis.requiresAnalysis,
        isTimeSensitive: analysis.isTimeSensitive,
        isCritical: analysis.isCritical,
      },
      strategyScores: sortedScores.map(s => ({
        strategy: s.strategy,
        score: s.score,
        factors: s.factors,
      })),
      winnerGap,
      winnerMargin,
      timestamp: new Date(),
    };
    
    // Step 8: Build selection result
    return {
      selected: winner.strategy,
      confidence,
      reason: winner.reason,
      alternatives: sortedScores.slice(1, 3).map(s => ({
        strategy: s.strategy,
        score: s.score,
        reason: s.reason,
      })),
      analysis,
      decisionTrace,
    };
  }
  
  /**
   * Apply baseline adjustments to scores
   * 
   * This ensures learning doesn't drift scores too far from baseline.
   */
  private applyBaselineAdjustments(
    scores: ScoredStrategy[],
    pattern: GoalPattern
  ): ScoredStrategy[] {
    return scores.map(scored => {
      // Get effective score from baseline lock
      const effectiveBaseline = this.baselineLock.getEffectiveScore(scored.strategy, pattern);
      
      // Calculate adjustment factor
      // The baseline adjustment should nudge the score towards the effective baseline
      const adjustmentFactor = effectiveBaseline / this.baselineLock.getBaselineScore(scored.strategy);
      
      // Apply adjustment (weighted average of raw score and baseline-adjusted score)
      // 70% raw score, 30% baseline influence
      const adjustedScore = scored.score * 0.7 + (scored.score * adjustmentFactor) * 0.3;
      
      // Add factor for trace
      if (Math.abs(adjustmentFactor - 1) > 0.01) {
        scored.factors.push(`baseline adjustment: ${adjustmentFactor > 1 ? '+' : ''}${((adjustmentFactor - 1) * 100).toFixed(1)}%`);
      }
      
      return {
        ...scored,
        score: Math.min(1, Math.max(0, adjustedScore)),
      };
    });
  }

  /**
   * Calculate pattern confidence
   */
  private calculatePatternConfidence(analysis: GoalAnalysis): number {
    // Higher confidence for clearer patterns
    const clearPatterns: GoalPattern[] = ['simple_query', 'verification', 'exploration'];
    const ambiguousPatterns: GoalPattern[] = ['unknown', 'optimization'];
    
    if (clearPatterns.includes(analysis.pattern)) {
      return 0.85;
    } else if (ambiguousPatterns.includes(analysis.pattern)) {
      return 0.5;
    }
    return 0.7;
  }

  /**
   * Extract keyword matches for trace
   */
  private extractKeywordMatches(goal: string): string[] {
    const keywords = [
      'analyze', 'analyse', 'design', 'create', 'build', 'implement',
      'quick', 'fast', 'urgent', 'critical', 'important',
      'verify', 'validate', 'check', 'test',
      'research', 'search', 'find', 'compare',
      'explore', 'investigate', 'figure out',
    ];
    
    const lowerGoal = goal.toLowerCase();
    return keywords.filter(k => lowerGoal.includes(k));
  }

  /**
   * Score all strategies for the given analysis
   */
  private scoreAllStrategies(analysis: GoalAnalysis): ScoredStrategy[] {
    const scores: ScoredStrategy[] = [];

    // Score Fast Strategy
    scores.push(this.scoreFastStrategy(analysis));
    
    // Score Deep Strategy
    scores.push(this.scoreDeepStrategy(analysis));
    
    // Score ReAct Strategy
    scores.push(this.scoreReactStrategy(analysis));
    
    // Score Research Strategy
    scores.push(this.scoreResearchStrategy(analysis));
    
    // Score Verification Strategy
    scores.push(this.scoreVerificationStrategy(analysis));

    return scores;
  }

  /**
   * Score Fast Strategy
   * Best for: Simple, quick, low complexity tasks
   */
  private scoreFastStrategy(analysis: GoalAnalysis): ScoredStrategy {
    let score = 0.5; // Base score
    const factors: string[] = [];
    
    // High score for simple patterns
    if (analysis.pattern === 'simple_query') {
      score += 0.35;
      factors.push('+0.35: simple query pattern');
    }
    
    // High score for low complexity
    if (analysis.complexity < 0.3) {
      score += 0.25;
      factors.push('+0.25: low complexity');
    } else if (analysis.complexity < 0.5) {
      score += 0.1;
      factors.push('+0.10: moderate complexity');
    }
    
    // High score for time sensitivity
    if (analysis.isTimeSensitive) {
      score += 0.2;
      factors.push('+0.20: time-sensitive');
    }
    
    // Low estimated steps
    if (analysis.estimatedSteps <= 2) {
      score += 0.15;
      factors.push('+0.15: few steps needed');
    }
    
    // Penalize for complexity
    if (analysis.complexity > 0.6) {
      score -= 0.3;
      factors.push('-0.30: high complexity penalty');
    }
    
    // Penalize for research/verification needs
    if (analysis.requiresResearch) {
      score -= 0.1;
      factors.push('-0.10: needs research');
    }
    if (analysis.requiresVerification) {
      score -= 0.1;
      factors.push('-0.10: needs verification');
    }
    
    return {
      strategy: 'fast',
      score: Math.min(1, Math.max(0, score)),
      reason: factors.join('; ') || 'baseline fast strategy',
      factors,
    };
  }

  /**
   * Score Deep Strategy
   * Best for: Complex, analytical, multi-step tasks
   */
  private scoreDeepStrategy(analysis: GoalAnalysis): ScoredStrategy {
    let score = 0.3; // Base score (lower than fast, as it's more expensive)
    const factors: string[] = [];
    
    // High score for complex patterns
    if (analysis.pattern === 'complex_analysis') {
      score += 0.4;
      factors.push('+0.40: complex analysis pattern');
    }
    
    if (analysis.pattern === 'creation') {
      score += 0.3;
      factors.push('+0.30: creation pattern');
    }
    
    // High score for high complexity
    if (analysis.complexity > 0.6) {
      score += 0.25;
      factors.push('+0.25: high complexity');
    } else if (analysis.complexity > 0.4) {
      score += 0.15;
      factors.push('+0.15: moderate-high complexity');
    }
    
    // High score for analysis needs
    if (analysis.requiresAnalysis) {
      score += 0.2;
      factors.push('+0.20: requires analysis');
    }
    
    // Many steps needed
    if (analysis.estimatedSteps > 4) {
      score += 0.15;
      factors.push('+0.15: many steps needed');
    }
    
    // Critical task
    if (analysis.isCritical) {
      score += 0.15;
      factors.push('+0.15: critical task');
    }
    
    // Penalize for time sensitivity (deep takes longer)
    if (analysis.isTimeSensitive) {
      score -= 0.2;
      factors.push('-0.20: time sensitivity penalty');
    }
    
    return {
      strategy: 'deep',
      score: Math.min(1, Math.max(0, score)),
      reason: factors.join('; ') || 'baseline deep strategy',
      factors,
    };
  }

  /**
   * Score ReAct Strategy
   * Best for: Exploration, unknown territory, adaptive execution
   */
  private scoreReactStrategy(analysis: GoalAnalysis): ScoredStrategy {
    let score = 0.25; // Base score
    const factors: string[] = [];
    
    // High score for exploration pattern
    if (analysis.pattern === 'exploration') {
      score += 0.45;
      factors.push('+0.45: exploration pattern');
    }
    
    // High score for high uncertainty
    if (analysis.uncertainty > 0.5) {
      score += 0.3;
      factors.push('+0.30: high uncertainty');
    } else if (analysis.uncertainty > 0.3) {
      score += 0.15;
      factors.push('+0.15: moderate uncertainty');
    }
    
    // Unknown pattern
    if (analysis.pattern === 'unknown') {
      score += 0.25;
      factors.push('+0.25: unknown pattern needs exploration');
    }
    
    // Good for research too
    if (analysis.requiresResearch) {
      score += 0.15;
      factors.push('+0.15: requires research');
    }
    
    // Penalize for simple patterns
    if (analysis.pattern === 'simple_query') {
      score -= 0.2;
      factors.push('-0.20: simple query penalty');
    }
    
    return {
      strategy: 'react',
      score: Math.min(1, Math.max(0, score)),
      reason: factors.join('; ') || 'baseline react strategy',
      factors,
    };
  }

  /**
   * Score Research Strategy
   * Best for: Information gathering, comparison, exploration
   */
  private scoreResearchStrategy(analysis: GoalAnalysis): ScoredStrategy {
    let score = 0.2; // Base score
    const factors: string[] = [];
    
    // High score for research pattern
    if (analysis.pattern === 'research') {
      score += 0.45;
      factors.push('+0.45: research pattern');
    }
    
    // High score for research need
    if (analysis.requiresResearch) {
      score += 0.35;
      factors.push('+0.35: requires information gathering');
    }
    
    // Good for comparison
    if (analysis.goal.toLowerCase().includes('compare')) {
      score += 0.2;
      factors.push('+0.20: comparison task');
    }
    
    return {
      strategy: 'research',
      score: Math.min(1, Math.max(0, score)),
      reason: factors.join('; ') || 'baseline research strategy',
      factors,
    };
  }

  /**
   * Score Verification Strategy
   * Best for: Testing, validation, quality assurance
   */
  private scoreVerificationStrategy(analysis: GoalAnalysis): ScoredStrategy {
    let score = 0.2; // Base score
    const factors: string[] = [];
    
    // High score for verification pattern
    if (analysis.pattern === 'verification') {
      score += 0.45;
      factors.push('+0.45: verification pattern');
    }
    
    // High score for verification need
    if (analysis.requiresVerification) {
      score += 0.35;
      factors.push('+0.35: requires verification');
    }
    
    // High score for critical tasks
    if (analysis.isCritical) {
      score += 0.2;
      factors.push('+0.20: critical task needs verification');
    }
    
    // Penalize for time sensitivity
    if (analysis.isTimeSensitive) {
      score -= 0.15;
      factors.push('-0.15: time sensitivity penalty');
    }
    
    return {
      strategy: 'verification',
      score: Math.min(1, Math.max(0, score)),
      reason: factors.join('; ') || 'baseline verification strategy',
      factors,
    };
  }

  /**
   * Calculate confidence in the selection
   * Higher gap between top and second = higher confidence
   */
  private calculateConfidence(
    sortedScores: Array<{ strategy: StrategyName; score: number; reason: string }>
  ): number {
    if (sortedScores.length < 2) return 1;
    
    const topScore = sortedScores[0].score;
    const secondScore = sortedScores[1].score;
    
    // Gap-based confidence
    const gap = topScore - secondScore;
    const confidence = 0.5 + (gap * 0.5);
    
    // Boost confidence if top score is very high
    if (topScore > 0.8) {
      return Math.min(1, confidence + 0.1);
    }
    
    // Reduce confidence if scores are close
    if (gap < 0.1) {
      return Math.max(0.3, confidence - 0.2);
    }
    
    return Math.min(1, Math.max(0, confidence));
  }

  /**
   * Get the configuration for the selected strategy
   */
  getConfig(selection: StrategySelection): StrategyConfig {
    const strategy = this.registry.get(selection.selected);
    if (!strategy) {
      throw new Error(`Strategy not found: ${selection.selected}`);
    }
    return strategy.configure(selection.analysis);
  }
  
  /**
   * Record strategy execution result
   * 
   * CRITICAL: This must be called after each strategy execution
   * to enable learning and stability tracking.
   * 
   * This is the FEEDBACK LOOP for Phase 8 Learning.
   */
  recordExecution(params: {
    strategy: StrategyName;
    pattern: GoalPattern;
    success: boolean;
    qualityScore: number;
    executionTime: number;
    iterations: number;
    reflectionsUsed?: number;
    corrections?: number;
    toolsUsed?: number;
    outcome?: 'SUCCESS' | 'PARTIAL_SUCCESS' | 'FAILURE' | 'RECOVERED_FAILURE' | 'TIMEOUT' | 'CANCELLED';
    cost?: {
      totalTokens: number;
      estimatedCost: number;
    };
    failureType?: string;
  }): void {
    if (!this.useProtection) return;
    
    // Record in stability guard
    this.stabilityGuard.recordSample(
      params.strategy,
      params.success,
      params.qualityScore,
      params.executionTime,
      params.pattern
    );
    
    // Record in performance store
    this.performanceStore.record({
      id: `${params.strategy}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      strategy: params.strategy,
      pattern: params.pattern,
      goalHash: '',
      outcome: params.outcome || (params.success ? 'SUCCESS' : 'FAILURE'),
      success: params.success,
      qualityScore: params.qualityScore,
      executionTime: params.executionTime,
      iterations: params.iterations,
      tokensUsed: params.cost?.totalTokens,
      estimatedCost: params.cost?.estimatedCost,
      reflectionsUsed: params.reflectionsUsed || 0,
      corrections: params.corrections || 0,
      toolsUsed: params.toolsUsed || 0,
      failureType: params.failureType as any,
      recovered: params.outcome === 'RECOVERED_FAILURE',
      startedAt: new Date(Date.now() - params.executionTime),
      completedAt: new Date(),
      complexity: 0,
      uncertainty: 0,
      selectionConfidence: 0,
    });
  }
  
  /**
   * Get protection status
   * 
   * Returns the current status of all protection mechanisms.
   */
  getProtectionStatus(): {
    enabled: boolean;
    baselineHealth: {
      healthy: boolean;
      warnings: string[];
    };
    stabilityReport: {
      summary: string;
      readyCount: number;
    };
    explorationHealth: {
      healthy: boolean;
      warnings: string[];
    };
    learningReadiness: boolean;
  } {
    if (!this.useProtection) {
      return {
        enabled: false,
        baselineHealth: { healthy: true, warnings: [] },
        stabilityReport: { summary: 'Protection disabled', readyCount: 0 },
        explorationHealth: { healthy: true, warnings: [] },
        learningReadiness: false,
      };
    }
    
    const baselineHealth = this.baselineLock.checkHealth();
    const stabilityReport = this.stabilityGuard.getStabilityReport();
    const explorationHealth = this.explorationControl.checkHealth();
    const learningReadiness = this.stabilityGuard.getLearningReadiness();
    
    return {
      enabled: true,
      baselineHealth: {
        healthy: baselineHealth.healthy,
        warnings: baselineHealth.warnings,
      },
      stabilityReport: {
        summary: stabilityReport.summary,
        readyCount: stabilityReport.strategies.filter(s => s.readyForLearning).length,
      },
      explorationHealth: {
        healthy: explorationHealth.healthy,
        warnings: explorationHealth.warnings,
      },
      learningReadiness: learningReadiness.ready,
    };
  }
  
  /**
   * Get access to underlying protection mechanisms (for advanced use)
   */
  getProtectionMechanisms() {
    return {
      baselineLock: this.baselineLock,
      stabilityGuard: this.stabilityGuard,
      performanceStore: this.performanceStore,
      explorationControl: this.explorationControl,
    };
  }
}

// ============================================
// SINGLETON INSTANCE
// ============================================

let selectorInstance: StrategySelector | null = null;

export function getStrategySelector(): StrategySelector {
  if (!selectorInstance) {
    selectorInstance = new StrategySelector();
  }
  return selectorInstance;
}

export function createStrategySelector(registry?: StrategyRegistry): StrategySelector {
  return new StrategySelector(registry);
}

// GoalAnalyzer is already exported via 'export class GoalAnalyzer' above
