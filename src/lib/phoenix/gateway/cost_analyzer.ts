/**
 * Phoenix v4 - Cost Analyzer
 * 
 * Analyzes computational costs for model executions.
 */

import type {
  ModelType,
  ModelRegistryEntry,
  CostAnalysisResult,
  CostBudget,
  GatewayConfig,
} from './gateway_types';
import { DEFAULT_GATEWAY_CONFIG } from './gateway_types';

interface CostRecord {
  timestamp: Date;
  modelType: ModelType;
  totalCost: number;
  qualityScore: number;
  latencyMs: number;
}

export class CostAnalyzer {
  private config: Omit<GatewayConfig, 'models'>;
  private history: CostRecord[] = [];
  private sessionCost: number = 0;
  private dayCost: number = 0;
  private dayStart: Date;
  
  constructor(config: Omit<GatewayConfig, 'models'> = DEFAULT_GATEWAY_CONFIG) {
    this.config = config;
    this.dayStart = new Date();
  }
  
  analyze(
    model: ModelRegistryEntry,
    promptTokens: number,
    completionTokens: number,
    qualityScore: number,
    latencyMs: number
  ): CostAnalysisResult {
    const promptCost = (promptTokens / 1000) * model.capabilities.costPer1kPromptTokens;
    const completionCost = (completionTokens / 1000) * model.capabilities.costPer1kCompletionTokens;
    const totalCost = promptCost + completionCost;
    const latencyCost = (latencyMs / 1000) * 0.001;
    const qualityAdjustedCost = qualityScore > 0 ? totalCost / qualityScore : totalCost;
    
    this.recordCost({
      timestamp: new Date(),
      modelType: model.modelType,
      totalCost,
      qualityScore,
      latencyMs,
    });
    
    return {
      promptTokenCost: promptCost,
      completionTokenCost: completionCost,
      totalTokenCost: totalCost,
      latencyCost,
      totalExecutionTime: latencyMs,
      qualityAdjustedCost,
      costComparedToAverage: this.getAverageCost() > 0 ? totalCost / this.getAverageCost() : 1,
      recommendations: [],
    };
  }
  
  checkBudget(estimatedCost: number): {
    allowed: boolean;
    reason: string;
    remainingBudget: CostBudget['remainingBudget'];
  } {
    this.updateDayIfNeeded();
    
    const budgets = this.config.budgets;
    
    if (estimatedCost > budgets.maxCostPerRequest) {
      return {
        allowed: false,
        reason: `Cost $${estimatedCost.toFixed(4)} exceeds max per request $${budgets.maxCostPerRequest}`,
        remainingBudget: budgets.remainingBudget,
      };
    }
    
    if (this.sessionCost + estimatedCost > budgets.maxCostPerSession) {
      return {
        allowed: false,
        reason: `Would exceed session budget`,
        remainingBudget: budgets.remainingBudget,
      };
    }
    
    return {
      allowed: true,
      reason: 'Within budget',
      remainingBudget: budgets.remainingBudget,
    };
  }
  
  getBudgetStatus(): CostBudget {
    this.updateDayIfNeeded();
    return {
      ...this.config.budgets,
      currentSessionCost: this.sessionCost,
      currentDayCost: this.dayCost,
      remainingBudget: {
        session: Math.max(0, this.config.budgets.maxCostPerSession - this.sessionCost),
        day: Math.max(0, this.config.budgets.maxCostPerDay - this.dayCost),
      },
    };
  }
  
  getStatistics() {
    return {
      totalRequests: this.history.length,
      totalCost: this.history.reduce((s, r) => s + r.totalCost, 0),
      averageCost: this.getAverageCost(),
      averageQuality: this.history.length > 0 
        ? this.history.reduce((s, r) => s + r.qualityScore, 0) / this.history.length 
        : 0,
      sessionCost: this.sessionCost,
      dayCost: this.dayCost,
    };
  }
  
  private recordCost(record: CostRecord): void {
    this.history.push(record);
    this.sessionCost += record.totalCost;
    this.dayCost += record.totalCost;
    
    if (this.history.length > 1000) {
      this.history = this.history.slice(-1000);
    }
  }
  
  private getAverageCost(): number {
    if (this.history.length === 0) return 0;
    return this.history.reduce((s, r) => s + r.totalCost, 0) / this.history.length;
  }
  
  private updateDayIfNeeded(): void {
    const now = new Date();
    if (now.getTime() - this.dayStart.getTime() > 24 * 60 * 60 * 1000) {
      this.dayStart = now;
      this.dayCost = 0;
    }
  }
  
  resetSession(): void {
    this.sessionCost = 0;
  }
}

let instance: CostAnalyzer | null = null;

export function getCostAnalyzer(): CostAnalyzer {
  if (!instance) instance = new CostAnalyzer();
  return instance;
}

export function createCostAnalyzer(config?: Omit<GatewayConfig, 'models'>): CostAnalyzer {
  return new CostAnalyzer(config);
}
