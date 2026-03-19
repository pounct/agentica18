/**
 * Phoenix v4 - Phase 8 ↔ Phase 9 Bridge
 * 
 * THE CRITICAL INTEGRATION LAYER
 * 
 * This bridge connects:
 * - Phase 8 (Learning) → Phase 9 (Gateway): Execution Profiles
 * - Phase 9 (Gateway) → Phase 8 (Learning): Execution Observations
 * 
 * Key Responsibilities:
 * 1. Generate Execution Profiles from Learning observations
 * 2. Feed Gateway results back to Learning
 * 3. Coordinate Similarity Checks across strategies
 * 4. Manage Cost vs Quality Balance
 * 5. Maintain Unified Objective Score consistency
 */

import type { StrategyName, GoalPattern, ModelClass } from '../strategy';
import type { 
  LearningObservation, 
  AggregatedLearningMetrics,
  LearningMemory,
} from '../learning';
import { getLearningMemory } from '../learning';
import type {
  ModelType,
  ExecutionProfile,
  GatewayResult,
  ModelRegistryEntry,
} from '../gateway';
import { getModelGateway, getModelRouter } from '../gateway';
import type {
  StrategyExecutionProfile,
  LearningToGatewaySignal,
  GatewayToLearningSignal,
  CostQualityBalance,
  SimilarityCoordinationResult,
  BridgeState,
  BridgeConfig,
  BridgeHealthReport,
  ObjectiveScoreComponents,
} from './bridge_types';
import {
  DEFAULT_BRIDGE_CONFIG,
  calculateObjectiveScore,
  OBJECTIVE_SCORE_WEIGHTS,
} from './bridge_types';

export class LearningGatewayBridge {
  private config: BridgeConfig;
  private state: BridgeState;
  private enabled: boolean = true;
  
  constructor(config?: Partial<BridgeConfig>) {
    this.config = { ...DEFAULT_BRIDGE_CONFIG, ...config };
    
    this.state = {
      version: '1.0.0',
      strategyProfiles: new Map(),
      pendingLearningSignals: [],
      pendingGatewaySignals: [],
      costQualityBalance: {
        currentBalance: {
          costWeight: this.config.defaultCostWeight,
          qualityWeight: this.config.defaultQualityWeight,
        },
        target: 'balanced',
        constraints: {
          maxCostPerRequest: 0.10,
          minQualityScore: 0.75,
          maxLatencyMs: 5000,
        },
        status: {
          averageCostPerRequest: 0,
          averageQualityScore: 0,
          averageLatencyMs: 0,
          withinConstraints: true,
        },
      },
      statistics: {
        totalSignalsProcessed: 0,
        profilesGenerated: 0,
        balanceAdjustments: 0,
        similarityChecks: 0,
        averageBridgeLatencyMs: 0,
      },
      health: {
        status: 'healthy',
        lastSync: new Date(),
        syncErrors: 0,
      },
    };
  }
  
  // ============================================
  // EXECUTION PROFILE GENERATION
  // ============================================
  
  /**
   * Generate Execution Profile from Learning data
   * 
   * This is the PRIMARY integration point from Phase 8 → Phase 9.
   * Takes learning observations and creates a profile for model routing.
   */
  generateExecutionProfile(
    strategyName: StrategyName,
    goalPattern: GoalPattern,
    overrideRequirements?: Partial<ExecutionProfile['requirements']>
  ): ExecutionProfile {
    const startTime = Date.now();
    
    // Get aggregated metrics from learning
    const memory = getLearningMemory();
    const metrics = memory.getAggregatedMetrics(strategyName, goalPattern);
    
    // Get or create cached profile
    const cacheKey = `${strategyName}:${goalPattern}`;
    let profile = this.state.strategyProfiles.get(cacheKey);
    
    if (!profile || this.isProfileStale(profile)) {
      profile = this.createProfileFromMetrics(strategyName, goalPattern, metrics);
      this.state.strategyProfiles.set(cacheKey, profile);
      this.state.statistics.profilesGenerated++;
    }
    
    // Build ExecutionProfile for Gateway
    const executionProfile: ExecutionProfile = {
      strategyName,
      goalPattern,
      requirements: {
        reasoningDepth: profile.derivedRequirements.reasoningDepth,
        explorationLevel: 'medium',
        verificationLevel: profile.derivedRequirements.reasoningDepth === 'high' ? 'high' : 'medium',
        contextNeed: 'moderate',
        longContextRequired: false,
        ...overrideRequirements,
      },
      constraints: {
        maxCostLevel: profile.derivedRequirements.maxCostLevel,
        latencyTolerance: profile.derivedRequirements.latencyTolerance,
        reliabilityPriority: profile.derivedRequirements.reliabilityPriority,
        hallucinationRisk: 'medium',
      },
      preferredModelClass: profile.recommendedModelClass,
      fallbackModelClass: this.getFallbackModelClass(profile.recommendedModelClass),
      estimatedTokens: 1000,
      contextSize: 1000,
      normalizedScore: profile.averageNormalizedScore,
    };
    
    // Update bridge latency stats
    const latency = Date.now() - startTime;
    this.updateBridgeLatency(latency);
    
    return executionProfile;
  }
  
  /**
   * Create profile from learning metrics
   */
  private createProfileFromMetrics(
    strategyName: StrategyName,
    goalPattern: GoalPattern,
    metrics: AggregatedLearningMetrics | null
  ): StrategyExecutionProfile {
    const now = new Date();
    
    // Default values if no metrics
    const defaultProfile: StrategyExecutionProfile = {
      strategyName,
      goalPattern,
      averageNormalizedScore: 0.75,
      averageQuality: 0.75,
      successRate: 0.9,
      sampleCount: 0,
      averageCost: 0.02,
      costEfficiency: 0.8,
      averageLatencyMs: 1500,
      speedEfficiency: 0.8,
      recommendedModelClass: 'fast',
      recommendedModelType: 'fast',
      fallbackModelType: 'cheap',
      derivedRequirements: {
        reasoningDepth: 'medium',
        latencyTolerance: 'moderate',
        maxCostLevel: 'medium',
        reliabilityPriority: 'balanced',
      },
      lastUpdated: now,
      validUntil: new Date(now.getTime() + this.config.profileMaxAgeMs),
    };
    
    if (!metrics || metrics.sampleCount < 5) {
      return defaultProfile;
    }
    
    // Derive requirements from metrics
    const reasoningDepth = this.deriveReasoningDepth(metrics);
    const latencyTolerance = this.deriveLatencyTolerance(metrics);
    const maxCostLevel = this.deriveCostLevel(metrics);
    const reliabilityPriority = this.deriveReliabilityPriority(metrics);
    
    // Calculate efficiencies
    const costEfficiency = Math.max(0, Math.min(1, 1 - (metrics.averageCost / 0.10)));
    const speedEfficiency = Math.max(0, Math.min(1, 1 - (1500 / 5000)));
    
    // Determine recommended model
    const recommendedModelType = this.determineModelType(
      reasoningDepth,
      latencyTolerance,
      maxCostLevel,
      metrics
    );
    
    return {
      strategyName,
      goalPattern,
      averageNormalizedScore: metrics.normalizedScore,
      averageQuality: metrics.averageQuality,
      successRate: metrics.successRate,
      sampleCount: metrics.sampleCount,
      averageCost: metrics.averageCost,
      costEfficiency,
      averageLatencyMs: 1500,
      speedEfficiency,
      recommendedModelClass: recommendedModelType as ModelClass,
      recommendedModelType,
      fallbackModelType: this.getFallbackModelType(recommendedModelType),
      derivedRequirements: {
        reasoningDepth,
        latencyTolerance,
        maxCostLevel,
        reliabilityPriority,
      },
      lastUpdated: now,
      validUntil: new Date(now.getTime() + this.config.profileMaxAgeMs),
    };
  }
  
  // ============================================
  // GATEWAY RESULT PROCESSING
  // ============================================
  
  /**
   * Process Gateway result and feed back to Learning
   * 
   * This is the PRIMARY integration point from Phase 9 → Phase 8.
   */
  processGatewayResult(result: GatewayResult): GatewayToLearningSignal {
    const signal: GatewayToLearningSignal = {
      id: `gwl-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: new Date(),
      modelType: result.modelType,
      strategyName: result.executionObservation?.strategyName || 'fast',
      observation: {
        strategy: result.executionObservation?.strategyName || 'fast',
        goalPattern: 'factual',
        goalHash: 'unknown',
        outcome: result.success ? 'success' : 'failure',
        success: result.success,
        qualityScore: result.qualityScore,
        normalizedScore: this.calculateResultNormalizedScore(result),
        executionCost: {
          promptTokens: 0,
          completionTokens: result.outputTokens,
          totalTokens: result.outputTokens,
          estimatedCost: result.actualCost,
          latencyMs: result.latencyMs,
        },
        reflectionsUsed: 0,
        correctionsApplied: 0,
        toolsUsed: 0,
        iterations: 1,
        modelUsed: result.modelUsed?.capabilities.modelName,
        selectionConfidence: 0.8,
        wasExploration: false,
        recovered: result.usedFallback,
      },
      gatewayContext: {
        routeDecision: result.usedFallback ? 'fallback' : 'primary',
        usedFallback: result.usedFallback,
        similarityScore: result.similarityCheck?.similarityScore,
        costAnalysisAvailable: !!result.costAnalysis,
      },
    };
    
    // Store in learning memory
    const memory = getLearningMemory();
    memory.store({
      ...signal.observation,
      id: `obs-${signal.id}`,
      timestamp: signal.timestamp,
    });
    
    // Queue signal for processing
    this.state.pendingGatewaySignals.push(signal);
    this.processPendingSignals();
    
    return signal;
  }
  
  /**
   * Calculate normalized score from gateway result
   */
  private calculateResultNormalizedScore(result: GatewayResult): number {
    const components: ObjectiveScoreComponents = {
      quality: result.qualityScore,
      success: result.success ? 1 : 0,
      costEfficiency: Math.max(0, Math.min(1, 1 - (result.actualCost / 0.10))),
      speed: Math.max(0, Math.min(1, 1 - (result.latencyMs / 5000))),
    };
    
    return calculateObjectiveScore(components);
  }
  
  // ============================================
  // COST VS QUALITY BALANCE
  // ============================================
  
  /**
   * Get current Cost vs Quality balance
   */
  getCostQualityBalance(): CostQualityBalance {
    return this.state.costQualityBalance;
  }
  
  /**
   * Update Cost vs Quality balance based on recent performance
   */
  updateCostQualityBalance(metrics: {
    averageCost: number;
    averageQuality: number;
    averageLatency: number;
  }): void {
    const balance = this.state.costQualityBalance;
    
    // Update status
    balance.status.averageCostPerRequest = metrics.averageCost;
    balance.status.averageQualityScore = metrics.averageQuality;
    balance.status.averageLatencyMs = metrics.averageLatency;
    
    // Check constraints
    const withinConstraints = 
      metrics.averageCost <= balance.constraints.maxCostPerRequest &&
      metrics.averageQuality >= balance.constraints.minQualityScore &&
      metrics.averageLatency <= balance.constraints.maxLatencyMs;
    
    balance.status.withinConstraints = withinConstraints;
    
    // Generate recommendation if needed
    if (!withinConstraints) {
      if (metrics.averageCost > balance.constraints.maxCostPerRequest) {
        balance.recommendation = {
          action: 'reduce_model_tier',
          reason: 'Cost exceeds maximum threshold',
          expectedImpact: {
            costChange: -0.02,
            qualityChange: -0.05,
          },
        };
      } else if (metrics.averageQuality < balance.constraints.minQualityScore) {
        balance.recommendation = {
          action: 'increase_model_tier',
          reason: 'Quality below minimum threshold',
          expectedImpact: {
            costChange: 0.02,
            qualityChange: 0.10,
          },
        };
      }
      
      this.state.statistics.balanceAdjustments++;
    } else {
      balance.recommendation = undefined;
    }
  }
  
  // ============================================
  // SIMILARITY COORDINATION
  // ============================================
  
  /**
   * Coordinate similarity checks across strategies
   */
  coordinateSimilarity(
    strategyOutputs: Array<{
      strategy: StrategyName;
      output: string;
    }>
  ): SimilarityCoordinationResult {
    this.state.statistics.similarityChecks++;
    
    const strategyComparisons = strategyOutputs.map(({ strategy, output }) => ({
      strategy,
      averageSimilarity: this.calculateSimilarityScore(output),
      variance: 0.1,
      sampleCount: 1,
    }));
    
    // Calculate cross-strategy similarity
    const crossStrategySimilarity = [];
    for (let i = 0; i < strategyOutputs.length; i++) {
      for (let j = i + 1; j < strategyOutputs.length; j++) {
        crossStrategySimilarity.push({
          strategyA: strategyOutputs[i].strategy,
          strategyB: strategyOutputs[j].strategy,
          similarity: this.calculateCrossSimilarity(
            strategyOutputs[i].output,
            strategyOutputs[j].output
          ),
          semanticAlignment: 0.8,
        });
      }
    }
    
    // Calculate overall similarity
    const overallSimilarity = strategyComparisons.reduce((sum, s) => sum + s.averageSimilarity, 0) 
      / Math.max(1, strategyComparisons.length);
    
    // Check for warnings
    const warnings = [];
    if (overallSimilarity < this.config.similarityCriticalThreshold) {
      warnings.push({
        type: 'low_similarity' as const,
        message: `Overall similarity ${overallSimilarity.toFixed(2)} below critical threshold`,
        affectedStrategies: strategyComparisons.filter(s => s.averageSimilarity < this.config.similarityWarningThreshold).map(s => s.strategy),
      });
    }
    
    // Determine recommendation
    let recommendation: 'accept' | 'investigate' | 'recalibrate' = 'accept';
    if (overallSimilarity < this.config.similarityCriticalThreshold) {
      recommendation = 'recalibrate';
    } else if (overallSimilarity < this.config.similarityWarningThreshold) {
      recommendation = 'investigate';
    }
    
    return {
      isConsistent: overallSimilarity >= this.config.similarityWarningThreshold,
      overallSimilarity,
      strategyComparisons,
      crossStrategySimilarity,
      warnings,
      recommendation,
    };
  }
  
  private calculateSimilarityScore(output: string): number {
    // Simplified similarity calculation
    // In production, would use semantic embeddings
    const hasStructure = output.includes('{') || output.includes('[');
    const hasLength = output.length > 100;
    return hasStructure && hasLength ? 0.85 : 0.70;
  }
  
  private calculateCrossSimilarity(outputA: string, outputB: string): number {
    // Simplified cross-similarity
    const lenDiff = Math.abs(outputA.length - outputB.length);
    const maxLen = Math.max(outputA.length, outputB.length);
    return Math.max(0.5, 1 - (lenDiff / maxLen));
  }
  
  // ============================================
  // SIGNAL PROCESSING
  // ============================================
  
  /**
   * Process pending signals
   */
  private processPendingSignals(): void {
    // Process gateway signals
    const gatewaySignals = this.state.pendingGatewaySignals.splice(0, this.config.signalBatchSize);
    
    for (const signal of gatewaySignals) {
      // Update profile based on new observation
      const cacheKey = `${signal.strategyName}:${signal.observation.goalPattern}`;
      const profile = this.state.strategyProfiles.get(cacheKey);
      
      if (profile) {
        // Invalidate cache to force refresh
        this.state.strategyProfiles.delete(cacheKey);
      }
      
      this.state.statistics.totalSignalsProcessed++;
    }
  }
  
  /**
   * Send learning signal to gateway
   */
  sendLearningSignal(signal: LearningToGatewaySignal): void {
    this.state.pendingLearningSignals.push(signal);
    
    // Process high priority signals immediately
    if (signal.priority === 'critical' || signal.priority === 'high') {
      this.processLearningSignals();
    }
  }
  
  private processLearningSignals(): void {
    const signals = this.state.pendingLearningSignals.splice(0, this.config.signalBatchSize);
    
    for (const signal of signals) {
      if (signal.type === 'profile_update' && signal.payload.profile) {
        const cacheKey = `${signal.strategy}:${signal.pattern || 'general'}`;
        this.state.strategyProfiles.set(cacheKey, signal.payload.profile);
      }
      
      this.state.statistics.totalSignalsProcessed++;
    }
  }
  
  // ============================================
  // HELPER METHODS
  // ============================================
  
  private isProfileStale(profile: StrategyExecutionProfile): boolean {
    return profile.validUntil < new Date();
  }
  
  private deriveReasoningDepth(metrics: AggregatedLearningMetrics): 'low' | 'medium' | 'high' {
    if (metrics.averageQuality > 0.9 && metrics.successRate > 0.95) return 'high';
    if (metrics.averageQuality < 0.7 || metrics.successRate < 0.8) return 'low';
    return 'medium';
  }
  
  private deriveLatencyTolerance(metrics: AggregatedLearningMetrics): 'strict' | 'moderate' | 'relaxed' {
    if (metrics.averageQuality > 0.85) return 'relaxed';
    if (metrics.successRate < 0.8) return 'strict';
    return 'moderate';
  }
  
  private deriveCostLevel(metrics: AggregatedLearningMetrics): 'low' | 'medium' | 'high' {
    if (metrics.costEfficiency > 0.9) return 'low';
    if (metrics.costEfficiency < 0.5) return 'high';
    return 'medium';
  }
  
  private deriveReliabilityPriority(metrics: AggregatedLearningMetrics): 'speed' | 'balanced' | 'quality' {
    if (metrics.successRate > 0.95 && metrics.averageQuality > 0.9) return 'speed';
    if (metrics.successRate < 0.85 || metrics.averageQuality < 0.75) return 'quality';
    return 'balanced';
  }
  
  private determineModelType(
    reasoningDepth: 'low' | 'medium' | 'high',
    latencyTolerance: 'strict' | 'moderate' | 'relaxed',
    maxCostLevel: 'low' | 'medium' | 'high',
    metrics: AggregatedLearningMetrics
  ): ModelType {
    // High reasoning depth needs reasoning model
    if (reasoningDepth === 'high') return 'reasoning';
    
    // Strict latency needs fast model
    if (latencyTolerance === 'strict') return 'fast';
    
    // Low cost budget needs cheap model
    if (maxCostLevel === 'low') return 'cheap';
    
    // Otherwise use fast as default
    return 'fast';
  }
  
  private getFallbackModelType(primary: ModelType): ModelType {
    const fallbacks: Record<ModelType, ModelType> = {
      fast: 'cheap',
      reasoning: 'fast',
      long_context: 'reasoning',
      precise: 'fast',
      cheap: 'cheap',
    };
    return fallbacks[primary] || 'cheap';
  }
  
  private getFallbackModelClass(primary: ModelClass): ModelClass {
    const fallbacks: Record<ModelClass, ModelClass> = {
      fast: 'cheap',
      reasoning: 'fast',
      long_context: 'reasoning',
      precise: 'fast',
      cheap: 'cheap',
    };
    return fallbacks[primary] || 'cheap';
  }
  
  private updateBridgeLatency(latencyMs: number): void {
    const stats = this.state.statistics;
    const prevAvg = stats.averageBridgeLatencyMs;
    const n = stats.profilesGenerated;
    stats.averageBridgeLatencyMs = (prevAvg * (n - 1) + latencyMs) / n;
  }
  
  // ============================================
  // STATE MANAGEMENT
  // ============================================
  
  getState(): BridgeState {
    return { ...this.state };
  }
  
  isEnabled(): boolean {
    return this.enabled;
  }
  
  enable(): void {
    this.enabled = true;
  }
  
  disable(): void {
    this.enabled = false;
  }
  
  /**
   * Get bridge health report
   */
  getHealthReport(): BridgeHealthReport {
    const stats = this.state.statistics;
    const health = this.state.health;
    
    const warnings: string[] = [];
    const recommendations: string[] = [];
    
    // Check for issues
    if (health.syncErrors > this.config.maxSyncErrors) {
      warnings.push('High number of sync errors');
    }
    
    if (stats.averageBridgeLatencyMs > 100) {
      warnings.push('Bridge latency is high');
      recommendations.push('Consider optimizing profile caching');
    }
    
    const status = warnings.length === 0 ? 'healthy' : warnings.length <= 2 ? 'warning' : 'critical';
    
    return {
      status,
      components: {
        profileGenerator: {
          status: 'ok',
          profilesGenerated: stats.profilesGenerated,
          lastUpdate: new Date(),
        },
        signalProcessor: {
          status: stats.averageBridgeLatencyMs > 100 ? 'warning' : 'ok',
          pendingSignals: this.state.pendingGatewaySignals.length + this.state.pendingLearningSignals.length,
          processedToday: stats.totalSignalsProcessed,
        },
        balanceManager: {
          status: this.state.costQualityBalance.status.withinConstraints ? 'ok' : 'warning',
          currentBalance: `${(this.state.costQualityBalance.currentBalance.costWeight * 100).toFixed(0)}% cost / ${(this.state.costQualityBalance.currentBalance.qualityWeight * 100).toFixed(0)}% quality`,
          adjustmentsToday: stats.balanceAdjustments,
        },
        similarityCoordinator: {
          status: 'ok',
          lastCheck: new Date(),
          averageSimilarity: 0.85,
        },
      },
      warnings,
      recommendations,
      generatedAt: new Date(),
    };
  }
  
  /**
   * Get statistics
   */
  getStatistics() {
    return {
      ...this.state.statistics,
      cachedProfiles: this.state.strategyProfiles.size,
      pendingLearningSignals: this.state.pendingLearningSignals.length,
      pendingGatewaySignals: this.state.pendingGatewaySignals.length,
      enabled: this.enabled,
    };
  }
  
  /**
   * Reset bridge state
   */
  reset(): void {
    this.state.strategyProfiles.clear();
    this.state.pendingLearningSignals = [];
    this.state.pendingGatewaySignals = [];
    this.state.statistics = {
      totalSignalsProcessed: 0,
      profilesGenerated: 0,
      balanceAdjustments: 0,
      similarityChecks: 0,
      averageBridgeLatencyMs: 0,
    };
    this.state.health = {
      status: 'healthy',
      lastSync: new Date(),
      syncErrors: 0,
    };
  }
}

// ============================================
// SINGLETON INSTANCE
// ============================================

let instance: LearningGatewayBridge | null = null;

export function getLearningGatewayBridge(): LearningGatewayBridge {
  if (!instance) {
    instance = new LearningGatewayBridge();
  }
  return instance;
}

export function createLearningGatewayBridge(config?: Partial<BridgeConfig>): LearningGatewayBridge {
  return new LearningGatewayBridge(config);
}
