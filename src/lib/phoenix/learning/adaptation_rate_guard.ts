/**
 * Phoenix v4 - Adaptation Rate Guard
 * 
 * TEMPORAL GUARD - The Missing Safety Layer
 * 
 * Problem it solves:
 * 
 * Even with magnitude guards (±15%) and sample guards (30 min),
 * frequent small adaptations accumulate:
 * 
 *   5% × 20 cycles = 100% drift
 * 
 * This guard enforces:
 *   MAX 1 adaptation per strategy per N executions
 *   OR
 *   MAX 1 adaptation per strategy per X minutes
 * 
 * This is the THIRD type of guard every serious agent needs:
 *   1. Magnitude Guard (±15%)     ✓ Already have
 *   2. Statistical Guard (30 samples) ✓ Already have
 *   3. Temporal Guard (rate limit)    ← THIS MODULE
 */

import type { StrategyName } from '../strategy';

// ============================================
// TYPES
// ============================================

export interface AdaptationRecord {
  strategy: StrategyName;
  timestamp: Date;
  signalId: string;
  magnitude: number;
  reason: string;
}

export interface StrategyAdaptationState {
  strategy: StrategyName;
  
  // Execution-based rate limit
  totalExecutions: number;
  executionsSinceLastAdaptation: number;
  lastAdaptationExecution: number;
  
  // Time-based rate limit
  lastAdaptationTime: Date | null;
  
  // History
  adaptationHistory: AdaptationRecord[];
  
  // Stats
  totalAdaptations: number;
  rejectedByRateLimit: number;
}

export interface AdaptationRateConfig {
  // Minimum executions between adaptations (per strategy)
  minExecutionsBetweenAdaptations: number;
  
  // Minimum time between adaptations (milliseconds)
  minTimeBetweenAdaptationsMs: number;
  
  // Maximum adaptations per strategy per day
  maxAdaptationsPerStrategyPerDay: number;
  
  // Maximum total adaptations per day (across all strategies)
  maxTotalAdaptationsPerDay: number;
  
  // Enable/disable specific guards
  executionGuardEnabled: boolean;
  timeGuardEnabled: boolean;
  dailyCapEnabled: boolean;
  
  // History size
  maxHistoryPerStrategy: number;
}

export const DEFAULT_ADAPTATION_RATE_CONFIG: AdaptationRateConfig = {
  minExecutionsBetweenAdaptations: 50,  // 50 executions minimum
  minTimeBetweenAdaptationsMs: 30 * 60 * 1000, // 30 minutes
  maxAdaptationsPerStrategyPerDay: 10,
  maxTotalAdaptationsPerDay: 30,
  
  executionGuardEnabled: true,
  timeGuardEnabled: true,
  dailyCapEnabled: true,
  
  maxHistoryPerStrategy: 100,
};

export interface AdaptationCheckResult {
  allowed: boolean;
  reason: string;
  waitTime?: number;        // ms until next adaptation allowed
  executionsRemaining?: number;
  dailyRemaining?: number;
  
  // Detailed status
  status: {
    executionGuard: {
      passed: boolean;
      current: number;
      required: number;
    };
    timeGuard: {
      passed: boolean;
      timeSinceLastMs: number;
      requiredMs: number;
    };
    dailyCap: {
      passed: boolean;
      usedToday: number;
      maxPerDay: number;
    };
  };
}

// ============================================
// ADAPTATION RATE GUARD
// ============================================

export class AdaptationRateGuard {
  private config: AdaptationRateConfig;
  private strategyStates: Map<StrategyName, StrategyAdaptationState>;
  private totalAdaptationsToday: number;
  private dayStartDate: Date;
  
  constructor(config?: Partial<AdaptationRateConfig>) {
    this.config = { ...DEFAULT_ADAPTATION_RATE_CONFIG, ...config };
    this.strategyStates = new Map();
    this.totalAdaptationsToday = 0;
    this.dayStartDate = this.getStartOfDay(new Date());
  }
  
  // ============================================
  // MAIN API
  // ============================================
  
  /**
   * Check if adaptation is allowed for a strategy
   * 
   * Call this BEFORE applying any learning signal.
   */
  canAdapt(strategy: StrategyName): AdaptationCheckResult {
    this.checkDayReset();
    
    const state = this.getOrCreateState(strategy);
    
    // Build status
    const status = this.buildStatus(state);
    
    // Check each guard
    const guards: { passed: boolean; reason: string }[] = [];
    
    // 1. Execution guard
    if (this.config.executionGuardEnabled) {
      const executionPassed = state.executionsSinceLastAdaptation >= this.config.minExecutionsBetweenAdaptations;
      guards.push({
        passed: executionPassed,
        reason: executionPassed 
          ? 'Execution guard passed'
          : `Need ${this.config.minExecutionsBetweenAdaptations - state.executionsSinceLastAdaptation} more executions`,
      });
    }
    
    // 2. Time guard
    if (this.config.timeGuardEnabled && state.lastAdaptationTime) {
      const timeSince = Date.now() - state.lastAdaptationTime.getTime();
      const timePassed = timeSince >= this.config.minTimeBetweenAdaptationsMs;
      guards.push({
        passed: timePassed,
        reason: timePassed
          ? 'Time guard passed'
          : `Wait ${Math.ceil((this.config.minTimeBetweenAdaptationsMs - timeSince) / 60000)} more minutes`,
      });
    }
    
    // 3. Daily cap (per strategy)
    if (this.config.dailyCapEnabled) {
      const adaptationsToday = this.getAdaptationsTodayForStrategy(state);
      const strategyCapPassed = adaptationsToday < this.config.maxAdaptationsPerStrategyPerDay;
      guards.push({
        passed: strategyCapPassed,
        reason: strategyCapPassed
          ? 'Daily strategy cap OK'
          : `Strategy daily cap reached (${adaptationsToday}/${this.config.maxAdaptationsPerStrategyPerDay})`,
      });
      
      // 4. Global daily cap
      const globalCapPassed = this.totalAdaptationsToday < this.config.maxTotalAdaptationsPerDay;
      guards.push({
        passed: globalCapPassed,
        reason: globalCapPassed
          ? 'Global daily cap OK'
          : `Global daily cap reached (${this.totalAdaptationsToday}/${this.config.maxTotalAdaptationsPerDay})`,
      });
    }
    
    // Determine overall result
    const allPassed = guards.every(g => g.passed);
    const failedGuard = guards.find(g => !g.passed);
    
    // Calculate wait time and executions remaining
    let waitTime: number | undefined;
    let executionsRemaining: number | undefined;
    
    if (!status.timeGuard.passed && state.lastAdaptationTime) {
      const timeSince = Date.now() - state.lastAdaptationTime.getTime();
      waitTime = this.config.minTimeBetweenAdaptationsMs - timeSince;
    }
    
    if (!status.executionGuard.passed) {
      executionsRemaining = this.config.minExecutionsBetweenAdaptations - state.executionsSinceLastAdaptation;
    }
    
    return {
      allowed: allPassed,
      reason: allPassed 
        ? 'All guards passed'
        : failedGuard?.reason || 'Rate limit exceeded',
      waitTime: waitTime && waitTime > 0 ? waitTime : undefined,
      executionsRemaining,
      dailyRemaining: this.config.maxTotalAdaptationsPerDay - this.totalAdaptationsToday,
      status,
    };
  }
  
  /**
   * Record an execution for a strategy
   * 
   * Call this after every strategy execution, regardless of outcome.
   */
  recordExecution(strategy: StrategyName): void {
    this.checkDayReset();
    
    const state = this.getOrCreateState(strategy);
    state.totalExecutions++;
    state.executionsSinceLastAdaptation++;
  }
  
  /**
   * Record an adaptation that was applied
   * 
   * Call this AFTER successfully applying a learning signal.
   */
  recordAdaptation(
    strategy: StrategyName,
    signalId: string,
    magnitude: number,
    reason: string
  ): void {
    this.checkDayReset();
    
    const state = this.getOrCreateState(strategy);
    const now = new Date();
    
    // Update state
    state.executionsSinceLastAdaptation = 0;
    state.lastAdaptationExecution = state.totalExecutions;
    state.lastAdaptationTime = now;
    state.totalAdaptations++;
    
    // Add to history
    const record: AdaptationRecord = {
      strategy,
      timestamp: now,
      signalId,
      magnitude,
      reason,
    };
    
    state.adaptationHistory.push(record);
    
    // Trim history if needed
    if (state.adaptationHistory.length > this.config.maxHistoryPerStrategy) {
      state.adaptationHistory = state.adaptationHistory.slice(-this.config.maxHistoryPerStrategy);
    }
    
    // Update global counter
    this.totalAdaptationsToday++;
  }
  
  /**
   * Record a rejected adaptation
   */
  recordRejection(strategy: StrategyName): void {
    const state = this.getOrCreateState(strategy);
    state.rejectedByRateLimit++;
  }
  
  // ============================================
  // STATUS & DIAGNOSTICS
  // ============================================
  
  getState(strategy: StrategyName): StrategyAdaptationState | undefined {
    return this.strategyStates.get(strategy);
  }
  
  getAllStates(): Map<StrategyName, StrategyAdaptationState> {
    return new Map(this.strategyStates);
  }
  
  getStatistics(): {
    totalExecutions: number;
    totalAdaptations: number;
    totalRejections: number;
    adaptationsToday: number;
    strategiesTracked: number;
    averageExecutionsBetweenAdaptations: number;
  } {
    let totalExecutions = 0;
    let totalAdaptations = 0;
    let totalRejections = 0;
    let totalExecutionsBetween = 0;
    let strategiesWithAdaptations = 0;
    
    for (const state of this.strategyStates.values()) {
      totalExecutions += state.totalExecutions;
      totalAdaptations += state.totalAdaptations;
      totalRejections += state.rejectedByRateLimit;
      
      if (state.totalAdaptations > 0) {
        totalExecutionsBetween += state.totalExecutions / state.totalAdaptations;
        strategiesWithAdaptations++;
      }
    }
    
    return {
      totalExecutions,
      totalAdaptations,
      totalRejections,
      adaptationsToday: this.totalAdaptationsToday,
      strategiesTracked: this.strategyStates.size,
      averageExecutionsBetweenAdaptations: strategiesWithAdaptations > 0
        ? totalExecutionsBetween / strategiesWithAdaptations
        : 0,
    };
  }
  
  getHealth(): {
    status: 'healthy' | 'warning' | 'critical';
    warnings: string[];
    recommendations: string[];
  } {
    const warnings: string[] = [];
    const recommendations: string[] = [];
    
    // Check for strategies with many rejections
    for (const [strategy, state] of this.strategyStates) {
      if (state.rejectedByRateLimit > 10) {
        warnings.push(`Strategy ${strategy} has ${state.rejectedByRateLimit} rate-limited adaptations`);
      }
    }
    
    // Check global daily cap
    if (this.totalAdaptationsToday > this.config.maxTotalAdaptationsPerDay * 0.8) {
      warnings.push(`Approaching daily adaptation cap: ${this.totalAdaptationsToday}/${this.config.maxTotalAdaptationsPerDay}`);
    }
    
    // Check for strategies that haven't adapted despite many executions
    for (const [strategy, state] of this.strategyStates) {
      if (state.executionsSinceLastAdaptation > 100 && state.totalAdaptations === 0) {
        recommendations.push(`Strategy ${strategy} has ${state.executionsSinceLastAdaptation} executions but no adaptations - check if learning is working`);
      }
    }
    
    const status = warnings.length === 0 ? 'healthy' : warnings.length <= 2 ? 'warning' : 'critical';
    
    return { status, warnings, recommendations };
  }
  
  /**
   * Get time until next adaptation is allowed for a strategy
   */
  getTimeUntilNextAdaptation(strategy: StrategyName): number {
    const state = this.strategyStates.get(strategy);
    
    if (!state || !state.lastAdaptationTime) {
      return 0; // Can adapt immediately
    }
    
    const timeSince = Date.now() - state.lastAdaptationTime.getTime();
    const remaining = this.config.minTimeBetweenAdaptationsMs - timeSince;
    
    return Math.max(0, remaining);
  }
  
  /**
   * Check if we're in a "cooling off" period
   */
  isInCooldown(strategy: StrategyName): boolean {
    return this.getTimeUntilNextAdaptation(strategy) > 0;
  }
  
  // ============================================
  // RESET
  // ============================================
  
  reset(): void {
    this.strategyStates.clear();
    this.totalAdaptationsToday = 0;
    this.dayStartDate = this.getStartOfDay(new Date());
  }
  
  resetStrategy(strategy: StrategyName): void {
    this.strategyStates.delete(strategy);
  }
  
  // ============================================
  // PRIVATE HELPERS
  // ============================================
  
  private getOrCreateState(strategy: StrategyName): StrategyAdaptationState {
    if (!this.strategyStates.has(strategy)) {
      this.strategyStates.set(strategy, {
        strategy,
        totalExecutions: 0,
        executionsSinceLastAdaptation: 0,
        lastAdaptationExecution: 0,
        lastAdaptationTime: null,
        adaptationHistory: [],
        totalAdaptations: 0,
        rejectedByRateLimit: 0,
      });
    }
    return this.strategyStates.get(strategy)!;
  }
  
  private buildStatus(state: StrategyAdaptationState): AdaptationCheckResult['status'] {
    const timeSinceLastMs = state.lastAdaptationTime
      ? Date.now() - state.lastAdaptationTime.getTime()
      : Infinity;
    
    return {
      executionGuard: {
        passed: state.executionsSinceLastAdaptation >= this.config.minExecutionsBetweenAdaptations,
        current: state.executionsSinceLastAdaptation,
        required: this.config.minExecutionsBetweenAdaptations,
      },
      timeGuard: {
        passed: timeSinceLastMs >= this.config.minTimeBetweenAdaptationsMs,
        timeSinceLastMs,
        requiredMs: this.config.minTimeBetweenAdaptationsMs,
      },
      dailyCap: {
        passed: this.totalAdaptationsToday < this.config.maxTotalAdaptationsPerDay,
        usedToday: this.totalAdaptationsToday,
        maxPerDay: this.config.maxTotalAdaptationsPerDay,
      },
    };
  }
  
  private getAdaptationsTodayForStrategy(state: StrategyAdaptationState): number {
    const today = this.getStartOfDay(new Date());
    return state.adaptationHistory.filter(
      r => r.timestamp.getTime() >= today.getTime()
    ).length;
  }
  
  private checkDayReset(): void {
    const currentDay = this.getStartOfDay(new Date());
    if (currentDay.getTime() > this.dayStartDate.getTime()) {
      // New day - reset daily counters
      this.totalAdaptationsToday = 0;
      this.dayStartDate = currentDay;
    }
  }
  
  private getStartOfDay(date: Date): Date {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    return d;
  }
}

// ============================================
// SINGLETON
// ============================================

let instance: AdaptationRateGuard | null = null;

export function getAdaptationRateGuard(): AdaptationRateGuard {
  if (!instance) {
    instance = new AdaptationRateGuard();
  }
  return instance;
}

export function createAdaptationRateGuard(config?: Partial<AdaptationRateConfig>): AdaptationRateGuard {
  return new AdaptationRateGuard(config);
}
