/**
 * Phoenix v4 - Strategy Layer
 * 
 * STRATEGY = THINKING MODE
 * 
 * Strategy determines HOW Phoenix reasons, not WHAT it does.
 * This is the key to adaptive intelligence.
 * 
 * Key Principle: Strategy modifies execution approach, not core agent.
 * Strategies are plug-ins that change reasoning patterns.
 */

import type { Task, AgentState, Decision } from '../types';
import type { Plan } from '../planning/planner';

// ============================================
// GOAL ANALYSIS (Input to Strategy Selection)
// ============================================

export interface GoalAnalysis {
  // Original goal
  goal: string;
  
  // Complexity metrics (0-1)
  complexity: number;           // Overall complexity score
  estimatedSteps: number;       // How many steps needed
  uncertainty: number;          // How unknown the solution is
  
  // Characteristics
  requiresResearch: boolean;    // Needs information gathering
  requiresVerification: boolean;// Needs quality assurance
  requiresAnalysis: boolean;    // Needs deep thinking
  isTimeSensitive: boolean;     // Speed matters
  isCritical: boolean;          // Failure has high cost
  
  // Pattern detection
  pattern: GoalPattern;         // Recognized pattern type
  
  // Reasoning
  analysisReason: string;       // Why this analysis was made
}

export type GoalPattern = 
  | 'simple_query'      // Direct question, simple answer
  | 'complex_analysis'  // Multi-step reasoning needed
  | 'exploration'       // Unknown territory, try things
  | 'research'          // Information gathering
  | 'creation'          // Building something new
  | 'verification'      // Checking/validating
  | 'optimization'      // Improving existing
  | 'unknown';          // Cannot determine

// ============================================
// STRATEGY INTERFACE
// ============================================

export interface Strategy {
  // Identity
  name: StrategyName;
  description: string;
  
  // Selection
  canHandle(analysis: GoalAnalysis): boolean;
  getScore(analysis: GoalAnalysis): number; // 0-1, higher = better fit
  
  // Execution configuration
  configure(analysis: GoalAnalysis): StrategyConfig;
  
  // Optional: Custom execution hooks
  beforeExecute?(context: StrategyContext): Promise<void>;
  afterExecute?(context: StrategyContext, result: StrategyResult): Promise<void>;
}

export type StrategyName = 
  | 'fast'
  | 'deep'
  | 'react'
  | 'research'
  | 'verification';

// ============================================
// STRATEGY CONFIGURATION
// ============================================

export interface StrategyConfig {
  // Reasoning parameters
  maxIterations: number;        // Max reasoning iterations
  reflectionEnabled: boolean;   // Should Phoenix reflect?
  improvementEnabled: boolean;  // Should Phoenix try to improve?
  
  // Planning parameters
  planningDepth: 'shallow' | 'medium' | 'deep';
  decompositionEnabled: boolean;
  maxSubtasks: number;
  
  // Execution parameters
  parallelExecution: boolean;   // Allow parallel execution?
  retryOnFailure: boolean;
  maxRetries: number;
  
  // Evaluation parameters
  qualityThreshold: number;     // Minimum acceptable score (0-1)
  evaluationDepth: 'quick' | 'standard' | 'thorough';
  
  // Strategy-specific settings
  customSettings: Record<string, unknown>;
  
  // Reasoning for selection (for logging)
  selectionReason: string;
}

// ============================================
// STRATEGY CONTEXT
// ============================================

export interface StrategyContext {
  // Goal information
  goal: string;
  analysis: GoalAnalysis;
  config: StrategyConfig;
  
  // Agent state
  state: AgentState;
  currentTask?: Task;
  currentPlan?: Plan;
  
  // Execution tracking
  startTime: Date;
  iteration: number;
  previousResults: StrategyResult[];
}

// ============================================
// STRATEGY RESULT
// ============================================

export interface StrategyResult {
  // Outcome
  success: boolean;
  decision?: Decision;
  result?: unknown;
  
  // Metrics
  iterations: number;
  stepsCompleted: number;
  qualityScore: number;
  
  // Learning
  lessonsLearned: string[];
  patterns: string[];
  
  // Timing
  duration: number;
  
  // Strategy info
  strategyUsed: StrategyName;
  strategyReason: string;
}

// ============================================
// STRATEGY SELECTION RESULT
// ============================================

/**
 * Decision Trace - CRITICAL for debug and Phase 8 Learning
 * 
 * Phoenix must be able to explain WHY it chose a strategy.
 */
export interface DecisionTrace {
  // Analysis scores
  complexityScore: number;
  uncertaintyScore: number;
  
  // Pattern detection
  detectedPattern: GoalPattern;
  patternConfidence: number;
  
  // Keywords that influenced selection
  keywordMatches: string[];
  
  // Characteristic flags
  flags: {
    requiresResearch: boolean;
    requiresVerification: boolean;
    requiresAnalysis: boolean;
    isTimeSensitive: boolean;
    isCritical: boolean;
  };
  
  // Scoring breakdown for each strategy
  strategyScores: Array<{
    strategy: StrategyName;
    score: number;
    factors: string[];  // What contributed to this score
  }>;
  
  // Selection logic
  winnerGap: number;           // Score difference between 1st and 2nd
  winnerMargin: number;        // As percentage
  
  // Timestamp
  timestamp: Date;
}

export interface StrategySelection {
  selected: StrategyName;
  confidence: number;           // How confident in selection
  reason: string;               // Why this strategy was chosen
  alternatives: Array<{
    strategy: StrategyName;
    score: number;
    reason: string;
  }>;
  
  // Full analysis for logging
  analysis: GoalAnalysis;
  
  // CRITICAL: Decision trace for debug and learning
  decisionTrace: DecisionTrace;
}

// ============================================
// STRATEGY OUTCOME CLASSIFICATION (CRITICAL FOR LEARNING)
// ============================================

/**
 * Strategy Outcome - CRITICAL for Learning Phase 8
 * 
 * Not just success/failure, but nuanced outcomes for better learning.
 */
export type StrategyOutcome = 
  | 'SUCCESS'           // Goal achieved, high quality
  | 'PARTIAL_SUCCESS'   // Goal partially achieved, acceptable quality
  | 'FAILURE'           // Goal not achieved
  | 'RECOVERED_FAILURE' // Failed initially but recovered via improvement loop
  | 'TIMEOUT'           // Exceeded time/iteration limits
  | 'CANCELLED';        // User or system cancelled

/**
 * Failure Types - For Failure Memory
 * 
 * Learning what DOESN'T work is as important as what works.
 */
export type FailureType = 
  | 'timeout'
  | 'hallucination'
  | 'tool_failure'
  | 'reasoning_breakdown'
  | 'bad_decomposition'
  | 'loop_detected'
  | 'resource_exhausted'
  | 'quality_below_threshold'
  | 'invalid_output'
  | 'dependency_failure';

export interface FailureRecord {
  type: FailureType;
  strategy: StrategyName;
  goalPattern: string;
  timestamp: Date;
  context: string;
  recoverable: boolean;
  recoveryAttempted: boolean;
  recoverySuccessful?: boolean;
}

// ============================================
// EXECUTION COST TRACKING (FOR PHASE 9 GATEWAY)
// ============================================

/**
 * Execution Cost - CRITICAL for Model Gateway optimization
 * 
 * Without this, Gateway cannot make informed decisions.
 */
export interface ExecutionCost {
  // Token usage
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  
  // Model information
  modelUsed: string;
  modelClass: ModelClass;
  
  // Actual cost (if available)
  estimatedCost: number;       // In USD or credits
  
  // Time cost
  executionTimeMs: number;
  latencyMs: number;           // API latency
  
  // Tool costs
  toolCalls: number;
  toolErrors: number;
  
  // Cognitive cost
  reasoningSteps: number;
  reflectionCycles: number;
  replans: number;
}

/**
 * Model Class - For Gateway routing decisions
 */
export type ModelClass = 
  | 'fast'           // Quick, cheap models
  | 'reasoning'      // Models optimized for reasoning
  | 'long_context'   // Models with large context windows
  | 'cheap'          // Ultra-low cost models
  | 'precise';       // Low hallucination models

// ============================================
// STRATEGY EXECUTION PROFILE (FOR PHASE 9 GATEWAY)
// ============================================

/**
 * Strategy Execution Profile - CRITICAL coupling between Strategy and Gateway
 * 
 * Strategy tells Gateway WHAT kind of execution it needs.
 * Gateway chooses WHICH model to use.
 * 
 * This is the MISSING LINK in most agent architectures.
 */
export interface StrategyExecutionProfile {
  // Reasoning requirements
  reasoningDepth: 'low' | 'medium' | 'high';
  explorationLevel: 'low' | 'medium' | 'high';
  verificationLevel: 'low' | 'medium' | 'high';
  
  // Cost constraints
  maxCostLevel: 'low' | 'medium' | 'high';
  latencyTolerance: 'strict' | 'moderate' | 'relaxed';
  
  // Model preferences (for Gateway)
  preferredModelClass: ModelClass;
  fallbackModelClass: ModelClass;
  
  // Context requirements
  contextNeed: 'minimal' | 'moderate' | 'extensive';
  longContextRequired: boolean;
  
  // Reliability requirements
  reliabilityPriority: 'speed' | 'balanced' | 'quality';
  hallucinationRisk: 'low' | 'medium' | 'high';  // Risk tolerance
}

// ============================================
// DEFAULT EXECUTION PROFILES BY STRATEGY
// ============================================

export const DEFAULT_EXECUTION_PROFILES: Record<StrategyName, StrategyExecutionProfile> = {
  fast: {
    reasoningDepth: 'low',
    explorationLevel: 'low',
    verificationLevel: 'low',
    maxCostLevel: 'low',
    latencyTolerance: 'strict',
    preferredModelClass: 'fast',
    fallbackModelClass: 'cheap',
    contextNeed: 'minimal',
    longContextRequired: false,
    reliabilityPriority: 'speed',
    hallucinationRisk: 'high',  // Accept some risk for speed
  },
  
  deep: {
    reasoningDepth: 'high',
    explorationLevel: 'medium',
    verificationLevel: 'high',
    maxCostLevel: 'high',
    latencyTolerance: 'relaxed',
    preferredModelClass: 'reasoning',
    fallbackModelClass: 'fast',
    contextNeed: 'extensive',
    longContextRequired: false,
    reliabilityPriority: 'quality',
    hallucinationRisk: 'low',
  },
  
  react: {
    reasoningDepth: 'medium',
    explorationLevel: 'high',
    verificationLevel: 'medium',
    maxCostLevel: 'medium',
    latencyTolerance: 'moderate',
    preferredModelClass: 'reasoning',
    fallbackModelClass: 'fast',
    contextNeed: 'moderate',
    longContextRequired: false,
    reliabilityPriority: 'balanced',
    hallucinationRisk: 'medium',
  },
  
  research: {
    reasoningDepth: 'medium',
    explorationLevel: 'high',
    verificationLevel: 'medium',
    maxCostLevel: 'medium',
    latencyTolerance: 'relaxed',
    preferredModelClass: 'long_context',
    fallbackModelClass: 'reasoning',
    contextNeed: 'extensive',
    longContextRequired: true,
    reliabilityPriority: 'balanced',
    hallucinationRisk: 'medium',
  },
  
  verification: {
    reasoningDepth: 'medium',
    explorationLevel: 'low',
    verificationLevel: 'high',
    maxCostLevel: 'medium',
    latencyTolerance: 'relaxed',
    preferredModelClass: 'precise',
    fallbackModelClass: 'reasoning',
    contextNeed: 'moderate',
    longContextRequired: false,
    reliabilityPriority: 'quality',
    hallucinationRisk: 'low',
  },
};

// ============================================
// DEFAULT CONFIGURATIONS BY STRATEGY
// ============================================

export const DEFAULT_STRATEGY_CONFIGS: Record<StrategyName, Omit<StrategyConfig, 'selectionReason'>> = {
  fast: {
    maxIterations: 3,
    reflectionEnabled: false,
    improvementEnabled: false,
    planningDepth: 'shallow',
    decompositionEnabled: false,
    maxSubtasks: 1,
    parallelExecution: false,
    retryOnFailure: false,
    maxRetries: 0,
    qualityThreshold: 0.5,
    evaluationDepth: 'quick',
    customSettings: {},
  },
  
  deep: {
    maxIterations: 10,
    reflectionEnabled: true,
    improvementEnabled: true,
    planningDepth: 'deep',
    decompositionEnabled: true,
    maxSubtasks: 5,
    parallelExecution: false,
    retryOnFailure: true,
    maxRetries: 3,
    qualityThreshold: 0.8,
    evaluationDepth: 'thorough',
    customSettings: {},
  },
  
  react: {
    maxIterations: 15,
    reflectionEnabled: true,
    improvementEnabled: false,
    planningDepth: 'medium',
    decompositionEnabled: false,
    maxSubtasks: 3,
    parallelExecution: false,
    retryOnFailure: true,
    maxRetries: 2,
    qualityThreshold: 0.6,
    evaluationDepth: 'standard',
    customSettings: {
      observeOnEachStep: true,
      adaptOnFailure: true,
    },
  },
  
  research: {
    maxIterations: 12,
    reflectionEnabled: true,
    improvementEnabled: false,
    planningDepth: 'medium',
    decompositionEnabled: true,
    maxSubtasks: 5,
    parallelExecution: true,
    retryOnFailure: true,
    maxRetries: 2,
    qualityThreshold: 0.7,
    evaluationDepth: 'standard',
    customSettings: {
      gatherFirst: true,
      synthesizeAtEnd: true,
    },
  },
  
  verification: {
    maxIterations: 8,
    reflectionEnabled: true,
    improvementEnabled: true,
    planningDepth: 'medium',
    decompositionEnabled: true,
    maxSubtasks: 3,
    parallelExecution: false,
    retryOnFailure: true,
    maxRetries: 5,
    qualityThreshold: 0.95,
    evaluationDepth: 'thorough',
    customSettings: {
      checkAssumptions: true,
      crossValidate: true,
    },
  },
};

// ============================================
// NORMALIZED STRATEGY SCORE (CRITICAL FOR CROSS-STRATEGY COMPARISON)
// ============================================

/**
 * Normalized Strategy Score
 * 
 * Allows comparing Fast (fast, cheap) vs Deep (slow, expensive) fairly.
 * Without this, Fast always "wins" because it's fast.
 */
export interface NormalizedScore {
  // Raw metrics
  rawQuality: number;          // 0-1
  rawSuccess: number;          // 0 or 1
  rawSpeed: number;            // execution time in ms
  rawIterations: number;
  
  // Normalized components (all 0-1)
  qualityComponent: number;
  successComponent: number;
  speedComponent: number;      // 1 for fastest, decreasing for slower
  efficiencyComponent: number; // 1 for fewest iterations
  
  // Final normalized score (0-1)
  score: number;
  
  // Breakdown for debugging
  breakdown: string;
}

/**
 * Weights for normalized score calculation
 */
export interface ScoreWeights {
  quality: number;      // Weight for quality score
  success: number;      // Weight for success/failure
  speed: number;        // Weight for execution speed
  efficiency: number;   // Weight for iteration efficiency
}

export const DEFAULT_SCORE_WEIGHTS: ScoreWeights = {
  quality: 0.4,     // Quality is most important
  success: 0.3,     // Success is critical
  speed: 0.15,      // Speed matters but not most
  efficiency: 0.15, // Efficiency matters but not most
};

/**
 * Calculate normalized score for cross-strategy comparison
 */
export function calculateNormalizedScore(
  qualityScore: number,
  success: boolean,
  executionTimeMs: number,
  iterations: number,
  baselineTime: number = 1000,    // 1 second baseline
  baselineIterations: number = 5, // 5 iterations baseline
  weights: ScoreWeights = DEFAULT_SCORE_WEIGHTS
): NormalizedScore {
  // Quality is already 0-1
  const qualityComponent = qualityScore;
  
  // Success is binary
  const successComponent = success ? 1 : 0;
  
  // Speed: normalize against baseline (faster = higher score)
  // Using inverse relationship: 1 - (time / (time + baseline))
  const speedComponent = baselineTime / (executionTimeMs + baselineTime);
  
  // Efficiency: normalize against baseline iterations
  const efficiencyComponent = baselineIterations / (iterations + baselineIterations);
  
  // Calculate weighted score
  const score = 
    weights.quality * qualityComponent +
    weights.success * successComponent +
    weights.speed * speedComponent +
    weights.efficiency * efficiencyComponent;
  
  const breakdown = 
    `Quality: ${(qualityComponent * 100).toFixed(0)}% (${(weights.quality * 100).toFixed(0)}% weight) + ` +
    `Success: ${(successComponent * 100).toFixed(0)}% (${(weights.success * 100).toFixed(0)}% weight) + ` +
    `Speed: ${(speedComponent * 100).toFixed(0)}% (${(weights.speed * 100).toFixed(0)}% weight) + ` +
    `Efficiency: ${(efficiencyComponent * 100).toFixed(0)}% (${(weights.efficiency * 100).toFixed(0)}% weight)`;
  
  return {
    rawQuality: qualityScore,
    rawSuccess: success ? 1 : 0,
    rawSpeed: executionTimeMs,
    rawIterations: iterations,
    qualityComponent,
    successComponent,
    speedComponent,
    efficiencyComponent,
    score,
    breakdown,
  };
}

// ============================================
// UTILITY FUNCTIONS
// ============================================

export function createDefaultConfig(
  strategyName: StrategyName,
  reason: string
): StrategyConfig {
  return {
    ...DEFAULT_STRATEGY_CONFIGS[strategyName],
    selectionReason: reason,
  };
}
