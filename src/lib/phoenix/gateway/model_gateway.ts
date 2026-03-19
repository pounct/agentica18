/**
 * Phoenix v4 - Model Gateway
 * 
 * MAIN GATEWAY CONTROLLER
 * 
 * Phase 9 - The bridge between Strategy (Phase 7) + Learning (Phase 8) → Model Selection.
 */

import type {
  ModelType,
  ModelRegistryEntry,
  ExecutionProfile,
  RouteDecision,
  GatewayResult,
  GatewayConfig,
  GatewayHealthReport,
} from './gateway_types';
import { DEFAULT_GATEWAY_CONFIG } from './gateway_types';
import { ModelRouter, createDefaultModels, getModelRouter } from './model_router';
import { CostAnalyzer, getCostAnalyzer } from './cost_analyzer';
import { SimilarityMonitor, getSimilarityMonitor } from './similarity_monitor';
import { ModelManager, getModelManager } from './model_manager';

export class ModelGateway {
  private config: Omit<GatewayConfig, 'models'>;
  private router: ModelRouter;
  private costAnalyzer: CostAnalyzer;
  private similarityMonitor: SimilarityMonitor;
  private modelManager: ModelManager;
  private enabled: boolean = true;
  
  constructor(config?: Omit<GatewayConfig, 'models'>) {
    this.config = config || DEFAULT_GATEWAY_CONFIG;
    
    this.router = new ModelRouter(undefined, this.config);
    this.costAnalyzer = new CostAnalyzer(this.config);
    this.similarityMonitor = new SimilarityMonitor(this.config);
    this.modelManager = new ModelManager(this.config);
    
    // Register default models
    for (const [, model] of createDefaultModels()) {
      this.modelManager.registerModel(model);
    }
  }
  
  /**
   * Execute with gateway routing
   */
  async execute(
    profile: ExecutionProfile,
    executor: (modelId: string) => Promise<{
      output: string;
      promptTokens: number;
      completionTokens: number;
      latencyMs: number;
    }>
  ): Promise<GatewayResult> {
    const startTime = Date.now();
    
    if (!this.enabled) {
      throw new Error('Model Gateway is disabled');
    }
    
    // Route to model
    const route = this.router.route(profile);
    
    // Check budget
    const estimatedCost = this.estimateCost(route.primaryModel, profile);
    const budgetCheck = this.costAnalyzer.checkBudget(estimatedCost);
    
    if (!budgetCheck.allowed) {
      throw new Error(`Budget exceeded: ${budgetCheck.reason}`);
    }
    
    // Execute
    let result;
    let usedFallback = false;
    let fallbackReason: string | undefined;
    
    try {
      result = await executor(route.primaryModel.id);
      this.modelManager.recordUsage(route.primaryModel.id, true, result.latencyMs);
    } catch (error) {
      // Try fallback
      this.modelManager.recordUsage(route.primaryModel.id, false, 0);
      
      for (const fallback of route.fallbackChain) {
        try {
          result = await executor(fallback.id);
          usedFallback = true;
          fallbackReason = `Primary model failed`;
          this.modelManager.recordUsage(fallback.id, true, result.latencyMs);
          route.primaryModel = fallback;
          break;
        } catch {
          this.modelManager.recordUsage(fallback.id, false, 0);
        }
      }
      
      if (!result) {
        throw error;
      }
    }
    
    // Analyze cost
    const costAnalysis = this.costAnalyzer.analyze(
      route.primaryModel,
      result.promptTokens,
      result.completionTokens,
      0.8,
      result.latencyMs
    );
    
    // Check similarity
    const similarityCheck = this.similarityMonitor.checkSimilarity(
      profile.strategyName,
      result.output,
      route.primaryModel.modelType,
      route.primaryModel.capabilities.modelName,
      result.completionTokens,
      0.8
    );
    
    // Calculate quality
    const qualityScore = this.calculateQualityScore(result, similarityCheck);
    
    return {
      success: true,
      modelUsed: route.primaryModel,
      modelType: route.primaryModel.modelType,
      output: result.output,
      outputTokens: result.completionTokens,
      latencyMs: result.latencyMs,
      actualCost: costAnalysis.totalTokenCost,
      qualityScore,
      similarityCheck,
      costAnalysis,
      usedFallback,
      fallbackReason,
      executionObservation: {
        strategyName: profile.strategyName,
        modelType: route.primaryModel.modelType,
        success: true,
        qualityScore,
        latencyMs: result.latencyMs,
        cost: costAnalysis.totalTokenCost,
        similarityScore: similarityCheck.similarityScore,
      },
    };
  }
  
  route(profile: ExecutionProfile): RouteDecision {
    return this.router.route(profile);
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
  
  getComponents() {
    return {
      router: this.router,
      costAnalyzer: this.costAnalyzer,
      similarityMonitor: this.similarityMonitor,
      modelManager: this.modelManager,
    };
  }
  
  registerModel(entry: ModelRegistryEntry): void {
    this.modelManager.registerModel(entry);
    this.router.registerModel(entry);
  }
  
  getStatistics() {
    return {
      manager: this.modelManager.getStatistics(),
      cost: this.costAnalyzer.getStatistics(),
      similarity: this.similarityMonitor.getStatistics(),
      enabled: this.enabled,
    };
  }
  
  getHealthReport(): GatewayHealthReport {
    const health = this.modelManager.checkHealth();
    const budget = this.costAnalyzer.getBudgetStatus();
    const stats = this.modelManager.getStatistics();
    
    const warnings: string[] = [];
    const recommendations: string[] = [];
    
    if (health.unhealthy > 0) {
      warnings.push(`${health.unhealthy} models are unhealthy`);
    }
    
    if (budget.remainingBudget.session < this.config.budgets.maxCostPerSession * 0.2) {
      warnings.push('Session budget running low');
    }
    
    const modelAvailability: GatewayHealthReport['modelAvailability'] = {
      fast: { available: true, latency: 500, errorRate: 0 },
      reasoning: { available: true, latency: 3000, errorRate: 0 },
      long_context: { available: true, latency: 5000, errorRate: 0 },
      precise: { available: true, latency: 2500, errorRate: 0 },
      cheap: { available: true, latency: 400, errorRate: 0 },
    };
    
    for (const d of health.details) {
      modelAvailability[d.modelType] = {
        available: d.status !== 'unhealthy',
        latency: d.avgLatency,
        errorRate: d.errorRate,
      };
    }
    
    return {
      status: warnings.length === 0 ? 'healthy' : warnings.length <= 2 ? 'degraded' : 'critical',
      modelAvailability,
      budgetStatus: {
        sessionUsagePercent: (budget.currentSessionCost / budget.maxCostPerSession) * 100,
        dayUsagePercent: (budget.currentDayCost / budget.maxCostPerDay) * 100,
        approachingLimit: budget.remainingBudget.session < budget.maxCostPerSession * 0.2,
      },
      performanceMetrics: {
        avgLatency: 1000,
        avgCost: this.costAnalyzer.getStatistics().averageCost,
        successRate: 1 - stats.overallErrorRate,
        avgQuality: 0.85,
      },
      warnings,
      recommendations,
      generatedAt: new Date(),
    };
  }
  
  private estimateCost(model: ModelRegistryEntry, profile: ExecutionProfile): number {
    const tokens = profile.estimatedTokens || 1000;
    return (tokens / 1000) * model.capabilities.costPer1kPromptTokens +
           (tokens * 0.5 / 1000) * model.capabilities.costPer1kCompletionTokens;
  }
  
  private calculateQualityScore(
    result: { output: string; completionTokens: number; latencyMs: number },
    similarityCheck?: { similarityScore: number; isConsistent: boolean }
  ): number {
    let score = 0.8;
    if (similarityCheck) score *= (0.7 + 0.3 * similarityCheck.similarityScore);
    if (result.completionTokens > 50 && result.completionTokens < 4000) score *= 1.05;
    if (result.latencyMs < 2000) score *= 1.02;
    return Math.min(1, Math.max(0, score));
  }
  
  resetSession(): void {
    this.costAnalyzer.resetSession();
  }
}

let instance: ModelGateway | null = null;

export function getModelGateway(): ModelGateway {
  if (!instance) instance = new ModelGateway();
  return instance;
}

export function createModelGateway(config?: Omit<GatewayConfig, 'models'>): ModelGateway {
  return new ModelGateway(config);
}

// Re-export types and utilities
export { createDefaultModels } from './model_router';
