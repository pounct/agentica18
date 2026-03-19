/**
 * Phoenix v4 - Unified Orchestrator
 * 
 * THE CENTRAL COORDINATION LAYER
 * 
 * This orchestrator coordinates all Phoenix phases:
 * 
 * Phase 1-2: OODA Loop (reasoning_loop.ts)
 * Phase 3:   Reliability (execution/)
 * Phase 4:   Intelligence (reflection/)
 * Phase 5:   Task Intelligence (orchestration/)
 * Phase 6:   Delegation (subagents - future)
 * Phase 7:   Strategy (strategy/)
 * Phase 8:   Learning (learning/)
 * Phase 9:   Gateway (gateway/)
 * Bridge:    Learning ↔ Gateway Integration (bridge/)
 * 
 * Key Principle: Unified Objective Score across all phases
 */

import type { StrategyName, GoalPattern, ModelClass } from '../strategy';
import { getStrategySelector, StrategySelector } from '../strategy';
import { getLearningMemory, LearningMemory } from '../learning';
import { getModelGateway, ModelGateway } from '../gateway';
import { getLearningGatewayBridge, LearningGatewayBridge } from '../bridge';
import type { ExecutionProfile, GatewayResult } from '../gateway';
import type { LearningObservation, AggregatedLearningMetrics } from '../learning';
import type { BridgeHealthReport } from '../bridge';
import { calculateObjectiveScore, OBJECTIVE_SCORE_WEIGHTS } from '../bridge';

// ============================================
// ORCHESTRATOR CONFIG
// ============================================

export interface PhoenixOrchestratorConfig {
  // Strategy settings
  defaultStrategy: StrategyName;
  strategyExplorationRate: number;
  
  // Learning settings
  learningEnabled: boolean;
  learningMinSamples: number;
  
  // Gateway settings
  gatewayEnabled: boolean;
  gatewayMaxCostPerRequest: number;
  
  // Bridge settings
  bridgeEnabled: boolean;
  bridgeAutoSync: boolean;
}

export const DEFAULT_ORCHESTRATOR_CONFIG: PhoenixOrchestratorConfig = {
  defaultStrategy: 'fast',
  strategyExplorationRate: 0.05,
  
  learningEnabled: true,
  learningMinSamples: 30,
  
  gatewayEnabled: true,
  gatewayMaxCostPerRequest: 0.10,
  
  bridgeEnabled: true,
  bridgeAutoSync: true,
};

// ============================================
// ORCHESTRATOR STATE
// ============================================

export interface OrchestratorState {
  // Status
  isRunning: boolean;
  currentPhase: string;
  
  // Session info
  sessionId: string;
  startTime: Date;
  
  // Counts
  tasksProcessed: number;
  observationsCollected: number;
  modelExecutions: number;
  
  // Performance
  averageTaskLatencyMs: number;
  averageQualityScore: number;
  totalCost: number;
  
  // Health
  healthStatus: 'healthy' | 'warning' | 'critical';
  lastHealthCheck: Date;
}

// ============================================
// ORCHESTRATION RESULT
// ============================================

export interface OrchestrationResult {
  // Execution
  success: boolean;
  strategyUsed: StrategyName;
  modelUsed: string;
  
  // Output
  output: string;
  qualityScore: number;
  
  // Metrics
  latencyMs: number;
  cost: number;
  tokensUsed: number;
  
  // Learning
  observation: LearningObservation;
  
  // Health
  healthStatus: 'healthy' | 'warning' | 'critical';
}

// ============================================
// PHOENIX ORCHESTRATOR
// ============================================

export class PhoenixOrchestrator {
  private config: PhoenixOrchestratorConfig;
  private state: OrchestratorState;
  
  // Components
  private strategySelector: StrategySelector;
  private learningMemory: LearningMemory;
  private gateway: ModelGateway;
  private bridge: LearningGatewayBridge;
  
  constructor(config?: Partial<PhoenixOrchestratorConfig>) {
    this.config = { ...DEFAULT_ORCHESTRATOR_CONFIG, ...config };
    
    // Initialize state
    this.state = {
      isRunning: false,
      currentPhase: 'idle',
      sessionId: this.generateSessionId(),
      startTime: new Date(),
      tasksProcessed: 0,
      observationsCollected: 0,
      modelExecutions: 0,
      averageTaskLatencyMs: 0,
      averageQualityScore: 0,
      totalCost: 0,
      healthStatus: 'healthy',
      lastHealthCheck: new Date(),
    };
    
    // Initialize components
    this.strategySelector = getStrategySelector();
    this.learningMemory = getLearningMemory();
    this.gateway = getModelGateway();
    this.bridge = getLearningGatewayBridge();
    
    // Sync enabled states
    if (!this.config.learningEnabled) {
      this.learningMemory.disable?.();
    }
    if (!this.config.gatewayEnabled) {
      this.gateway.disable();
    }
    if (!this.config.bridgeEnabled) {
      this.bridge.disable();
    }
  }
  
  // ============================================
  // MAIN EXECUTION FLOW
  // ============================================
  
  /**
   * Execute a task through the complete Phoenix pipeline
   * 
   * Flow:
   * 1. Analyze goal → Determine pattern
   * 2. Select strategy (Phase 7)
   * 3. Generate execution profile (Bridge)
   * 4. Route to model (Phase 9)
   * 5. Execute and collect results
   * 6. Feed back to learning (Phase 8)
   */
  async execute(params: {
    goal: string;
    context?: string;
    preferredStrategy?: StrategyName;
    overrideRequirements?: Partial<ExecutionProfile['requirements']>;
  }): Promise<OrchestrationResult> {
    const startTime = Date.now();
    this.state.isRunning = true;
    this.state.currentPhase = 'executing';
    
    try {
      // 1. Analyze goal pattern
      const goalPattern = this.analyzeGoalPattern(params.goal);
      
      // 2. Select strategy
      const strategyResult = this.strategySelector.selectStrategy(
        params.goal,
        goalPattern,
        params.preferredStrategy
      );
      const strategyName = strategyResult.selected;
      
      // 3. Generate execution profile (Bridge: Phase 8 → Phase 9)
      const profile = this.bridge.generateExecutionProfile(
        strategyName,
        goalPattern,
        params.overrideRequirements
      );
      
      // 4. Route to model (Phase 9)
      const route = this.gateway.route(profile);
      
      // 5. Execute (simulated - in production would call actual model)
      const executionResult = await this.simulateExecution(
        params.goal,
        route.primaryModel,
        params.context
      );
      
      // 6. Process through gateway
      const gatewayResult: GatewayResult = {
        success: executionResult.success,
        modelUsed: route.primaryModel,
        modelType: route.primaryModel.modelType,
        output: executionResult.output,
        outputTokens: executionResult.tokens,
        latencyMs: executionResult.latencyMs,
        actualCost: executionResult.cost,
        qualityScore: executionResult.qualityScore,
        usedFallback: false,
        executionObservation: {
          strategyName,
          modelType: route.primaryModel.modelType,
          success: executionResult.success,
          qualityScore: executionResult.qualityScore,
          latencyMs: executionResult.latencyMs,
          cost: executionResult.cost,
        },
      };
      
      // 7. Feed back to learning (Bridge: Phase 9 → Phase 8)
      const learningSignal = this.bridge.processGatewayResult(gatewayResult);
      
      // 8. Create observation
      const observation: LearningObservation = {
        id: `obs-${Date.now()}`,
        timestamp: new Date(),
        strategy: strategyName,
        goalPattern,
        goalHash: this.hashGoal(params.goal),
        outcome: executionResult.success ? 'success' : 'failure',
        success: executionResult.success,
        qualityScore: executionResult.qualityScore,
        normalizedScore: this.calculateNormalizedScore(executionResult),
        executionCost: {
          promptTokens: Math.floor(executionResult.tokens * 0.6),
          completionTokens: Math.floor(executionResult.tokens * 0.4),
          totalTokens: executionResult.tokens,
          estimatedCost: executionResult.cost,
          latencyMs: executionResult.latencyMs,
        },
        reflectionsUsed: 0,
        correctionsApplied: 0,
        toolsUsed: 1,
        iterations: 1,
        modelUsed: route.primaryModel.capabilities.modelName,
        selectionConfidence: strategyResult.confidence,
        wasExploration: strategyResult.exploration,
        recovered: false,
      };
      
      // Store observation
      this.learningMemory.store(observation);
      
      // Update state
      this.updateState(executionResult, Date.now() - startTime);
      
      return {
        success: executionResult.success,
        strategyUsed: strategyName,
        modelUsed: route.primaryModel.capabilities.modelName,
        output: executionResult.output,
        qualityScore: executionResult.qualityScore,
        latencyMs: executionResult.latencyMs,
        cost: executionResult.cost,
        tokensUsed: executionResult.tokens,
        observation,
        healthStatus: this.state.healthStatus,
      };
      
    } finally {
      this.state.isRunning = false;
      this.state.currentPhase = 'idle';
    }
  }
  
  // ============================================
  // PHASE COORDINATION
  // ============================================
  
  /**
   * Get metrics from all phases
   */
  getPhaseMetrics(): {
    strategy: ReturnType<StrategySelector['getStatistics']>;
    learning: ReturnType<LearningMemory['getStatistics']>;
    gateway: ReturnType<ModelGateway['getStatistics']>;
    bridge: ReturnType<LearningGatewayBridge['getStatistics']>;
  } {
    return {
      strategy: this.strategySelector.getStatistics(),
      learning: this.learningMemory.getStatistics(),
      gateway: this.gateway.getStatistics(),
      bridge: this.bridge.getStatistics(),
    };
  }
  
  /**
   * Get health from all phases
   */
  getPhaseHealth(): {
    strategy: ReturnType<StrategySelector['getHealthStatus']>;
    learning: ReturnType<LearningMemory['getHealthReport']>;
    gateway: ReturnType<ModelGateway['getHealthReport']>;
    bridge: BridgeHealthReport;
  } {
    return {
      strategy: this.strategySelector.getHealthStatus(),
      learning: this.learningMemory.getHealthReport(),
      gateway: this.gateway.getHealthReport(),
      bridge: this.bridge.getHealthReport(),
    };
  }
  
  /**
   * Get unified objective score for a strategy
   */
  getUnifiedScore(strategy: StrategyName, pattern?: GoalPattern): number {
    const metrics = this.learningMemory.getAggregatedMetrics(strategy, pattern);
    
    if (!metrics || metrics.sampleCount === 0) {
      return 0.75; // Default score
    }
    
    return metrics.normalizedScore;
  }
  
  /**
   * Get execution profile for a strategy
   */
  getExecutionProfile(strategy: StrategyName, pattern: GoalPattern): ExecutionProfile {
    return this.bridge.generateExecutionProfile(strategy, pattern);
  }
  
  /**
   * Get learning metrics for a strategy
   */
  getLearningMetrics(strategy: StrategyName, pattern?: GoalPattern): AggregatedLearningMetrics | null {
    return this.learningMemory.getAggregatedMetrics(strategy, pattern);
  }
  
  // ============================================
  // STATE MANAGEMENT
  // ============================================
  
  getState(): OrchestratorState {
    return { ...this.state };
  }
  
  getConfig(): PhoenixOrchestratorConfig {
    return { ...this.config };
  }
  
  reset(): void {
    this.state = {
      isRunning: false,
      currentPhase: 'idle',
      sessionId: this.generateSessionId(),
      startTime: new Date(),
      tasksProcessed: 0,
      observationsCollected: 0,
      modelExecutions: 0,
      averageTaskLatencyMs: 0,
      averageQualityScore: 0,
      totalCost: 0,
      healthStatus: 'healthy',
      lastHealthCheck: new Date(),
    };
    
    this.bridge.reset();
  }
  
  // ============================================
  // HELPER METHODS
  // ============================================
  
  private analyzeGoalPattern(goal: string): GoalPattern {
    const lowerGoal = goal.toLowerCase();
    
    if (lowerGoal.includes('analyze') || lowerGoal.includes('research')) {
      return 'exploratory';
    }
    if (lowerGoal.includes('create') || lowerGoal.includes('build') || lowerGoal.includes('generate')) {
      return 'creative';
    }
    if (lowerGoal.includes('decide') || lowerGoal.includes('choose')) {
      return 'decision';
    }
    if (lowerGoal.includes('verify') || lowerGoal.includes('check') || lowerGoal.includes('validate')) {
      return 'verification';
    }
    
    return 'factual';
  }
  
  private hashGoal(goal: string): string {
    // Simple hash for goal identification
    let hash = 0;
    for (let i = 0; i < goal.length; i++) {
      const char = goal.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(16);
  }
  
  private calculateNormalizedScore(result: {
    success: boolean;
    qualityScore: number;
    cost: number;
    latencyMs: number;
  }): number {
    return calculateObjectiveScore({
      quality: result.qualityScore,
      success: result.success ? 1 : 0,
      costEfficiency: Math.max(0, Math.min(1, 1 - (result.cost / 0.10))),
      speed: Math.max(0, Math.min(1, 1 - (result.latencyMs / 5000))),
    });
  }
  
  private async simulateExecution(
    goal: string,
    model: { capabilities: { modelName: string } },
    context?: string
  ): Promise<{
    success: boolean;
    output: string;
    tokens: number;
    latencyMs: number;
    cost: number;
    qualityScore: number;
  }> {
    // Simulate execution
    const latencyMs = 500 + Math.random() * 1500;
    const tokens = 200 + Math.floor(Math.random() * 800);
    const cost = tokens * 0.00002;
    
    await new Promise(resolve => setTimeout(resolve, 10)); // Minimal delay
    
    return {
      success: true,
      output: `Executed: ${goal.substring(0, 50)}... using ${model.capabilities.modelName}`,
      tokens,
      latencyMs,
      cost,
      qualityScore: 0.75 + Math.random() * 0.2,
    };
  }
  
  private updateState(
    result: { success: boolean; qualityScore: number; cost: number; latencyMs: number },
    totalLatency: number
  ): void {
    this.state.tasksProcessed++;
    this.state.observationsCollected++;
    this.state.modelExecutions++;
    
    // Update averages
    const n = this.state.tasksProcessed;
    this.state.averageTaskLatencyMs = (this.state.averageTaskLatencyMs * (n - 1) + totalLatency) / n;
    this.state.averageQualityScore = (this.state.averageQualityScore * (n - 1) + result.qualityScore) / n;
    this.state.totalCost += result.cost;
    
    // Update health
    this.state.lastHealthCheck = new Date();
    if (result.qualityScore < 0.6) {
      this.state.healthStatus = 'warning';
    }
  }
  
  private generateSessionId(): string {
    return `phoenix-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}

// ============================================
// SINGLETON INSTANCE
// ============================================

let instance: PhoenixOrchestrator | null = null;

export function getPhoenixOrchestrator(): PhoenixOrchestrator {
  if (!instance) {
    instance = new PhoenixOrchestrator();
  }
  return instance;
}

export function createPhoenixOrchestrator(config?: Partial<PhoenixOrchestratorConfig>): PhoenixOrchestrator {
  return new PhoenixOrchestrator(config);
}

// ============================================
// CONVENIENCE EXPORTS
// ============================================

/**
 * Quick execution through Phoenix pipeline
 */
export async function phoenixExecute(
  goal: string,
  options?: {
    context?: string;
    preferredStrategy?: StrategyName;
  }
): Promise<OrchestrationResult> {
  const orchestrator = getPhoenixOrchestrator();
  return orchestrator.execute({ goal, ...options });
}

/**
 * Get Phoenix status
 */
export function getPhoenixStatus() {
  const orchestrator = getPhoenixOrchestrator();
  return {
    state: orchestrator.getState(),
    phaseMetrics: orchestrator.getPhaseMetrics(),
    phaseHealth: orchestrator.getPhaseHealth(),
    objectiveScoreWeights: OBJECTIVE_SCORE_WEIGHTS,
  };
}
