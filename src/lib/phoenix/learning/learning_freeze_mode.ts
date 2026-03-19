/**
 * Phoenix v4 - Learning Freeze Mode
 * 
 * ARCHITECTURE TESTING MODE
 * 
 * Problem it solves:
 * 
 * Before giving an agent autonomy (Phase 10), we must verify:
 *   "Can the agent function WITHOUT learning?"
 * 
 * If an agent collapses when learning is disabled:
 *   → Learning is too central
 *   → Architecture is fragile
 *   → NOT ready for autonomy
 * 
 * Learning should be:
 *   OPTIMIZER, not ENGINE
 * 
 * This module provides:
 *   1. Complete learning freeze (no adaptations)
 *   2. Partial freeze (observe but don't adapt)
 *   3. Statistics collection during freeze
 *   4. Before/after comparison
 */

import type { StrategyName } from '../strategy';
import type { LearningSignal, LearningResult } from './learning_types';

// ============================================
// TYPES
// ============================================

export type FreezeLevel = 
  | 'none'           // Normal operation
  | 'observe_only'   // Collect data but don't adapt
  | 'signal_block'   // Generate signals but don't apply
  | 'full_freeze';   // Complete freeze - no learning activity

export interface FreezeConfig {
  // Default freeze level
  defaultLevel: FreezeLevel;
  
  // Allow runtime level changes
  allowRuntimeChanges: boolean;
  
  // Log all blocked operations
  logBlockedOperations: boolean;
  
  // Collect statistics during freeze
  collectStatistics: boolean;
  
  // Auto-unfreeze after duration (0 = no auto-unfreeze)
  autoUnfreezeAfterMs: number;
  
  // Alert threshold for performance degradation
  performanceDegradationThreshold: number; // percent
}

export const DEFAULT_FREEZE_CONFIG: FreezeConfig = {
  defaultLevel: 'none',
  allowRuntimeChanges: true,
  logBlockedOperations: true,
  collectStatistics: true,
  autoUnfreezeAfterMs: 0,
  performanceDegradationThreshold: 20, // 20% degradation = warning
};

export interface FreezeStatistics {
  // Timing
  freezeStartTime: Date | null;
  freezeDuration: number; // ms
  
  // Blocked operations
  signalsBlocked: number;
  adaptationsBlocked: number;
  observationsRecorded: number; // Still recorded, just not used
  
  // Performance comparison (before freeze vs during freeze)
  performance: {
    baselineQuality: number;      // Quality before freeze
    currentQuality: number;       // Quality during freeze
    baselineSuccessRate: number;
    currentSuccessRate: number;
    baselineLatency: number;
    currentLatency: number;
    degradationPercent: number;
  };
  
  // Per-strategy stats
  strategyStats: Map<StrategyName, {
    signalsBlocked: number;
    baselineScore: number;
    currentScore: number;
  }>;
  
  // Warnings
  warnings: string[];
}

export interface BlockedOperation {
  timestamp: Date;
  operation: 'signal_generation' | 'signal_application' | 'adaptation';
  strategy: StrategyName;
  reason: string;
  details?: Record<string, unknown>;
}

// ============================================
// LEARNING FREEZE MODE
// ============================================

export class LearningFreezeMode {
  private config: FreezeConfig;
  private currentLevel: FreezeLevel;
  private statistics: FreezeStatistics;
  private blockedOperations: BlockedOperation[];
  private freezeStartTime: Date | null = null;
  private autoUnfreezeTimer: ReturnType<typeof setTimeout> | null = null;
  
  // Baseline metrics (captured when freeze starts)
  private baselineMetrics: {
    quality: number;
    successRate: number;
    latency: number;
    strategyScores: Map<StrategyName, number>;
  };
  
  constructor(config?: Partial<FreezeConfig>) {
    this.config = { ...DEFAULT_FREEZE_CONFIG, ...config };
    this.currentLevel = this.config.defaultLevel;
    this.blockedOperations = [];
    
    this.statistics = {
      freezeStartTime: null,
      freezeDuration: 0,
      signalsBlocked: 0,
      adaptationsBlocked: 0,
      observationsRecorded: 0,
      performance: {
        baselineQuality: 0,
        currentQuality: 0,
        baselineSuccessRate: 0,
        currentSuccessRate: 0,
        baselineLatency: 0,
        currentLatency: 0,
        degradationPercent: 0,
      },
      strategyStats: new Map(),
      warnings: [],
    };
    
    this.baselineMetrics = {
      quality: 0,
      successRate: 0,
      latency: 0,
      strategyScores: new Map(),
    };
  }
  
  // ============================================
  // FREEZE CONTROL
  // ============================================
  
  /**
   * Set freeze level
   */
  setLevel(level: FreezeLevel, baselineMetrics?: {
    quality: number;
    successRate: number;
    latency: number;
    strategyScores?: Map<StrategyName, number>;
  }): void {
    if (!this.config.allowRuntimeChanges && this.currentLevel !== 'none') {
      throw new Error('Runtime changes not allowed while frozen');
    }
    
    const wasFrozen = this.currentLevel !== 'none';
    const willFreeze = level !== 'none';
    
    // Starting freeze
    if (!wasFrozen && willFreeze && baselineMetrics) {
      this.startFreeze(baselineMetrics);
    }
    
    // Ending freeze
    if (wasFrozen && !willFreeze) {
      this.endFreeze();
    }
    
    this.currentLevel = level;
    
    // Set auto-unfreeze timer
    if (willFreeze && this.config.autoUnfreezeAfterMs > 0) {
      this.setAutoUnfreezeTimer();
    }
  }
  
  /**
   * Freeze learning completely
   */
  freeze(baselineMetrics?: {
    quality: number;
    successRate: number;
    latency: number;
    strategyScores?: Map<StrategyName, number>;
  }): void {
    this.setLevel('full_freeze', baselineMetrics);
  }
  
  /**
   * Unfreeze learning
   */
  unfreeze(): void {
    this.setLevel('none');
  }
  
  /**
   * Enable observe-only mode
   */
  observeOnly(baselineMetrics?: {
    quality: number;
    successRate: number;
    latency: number;
  }): void {
    this.setLevel('observe_only', baselineMetrics);
  }
  
  // ============================================
  // OPERATION CHECKS
  // ============================================
  
  /**
   * Check if signal generation is allowed
   */
  canGenerateSignal(): boolean {
    if (this.currentLevel === 'full_freeze') {
      this.recordBlocked('signal_generation', 'fast', 'Full freeze active');
      return false;
    }
    return true;
  }
  
  /**
   * Check if signal application is allowed
   */
  canApplySignal(strategy: StrategyName): boolean {
    if (this.currentLevel === 'full_freeze' || 
        this.currentLevel === 'signal_block' ||
        this.currentLevel === 'observe_only') {
      this.recordBlocked('signal_application', strategy, `Freeze level: ${this.currentLevel}`);
      this.statistics.signalsBlocked++;
      return false;
    }
    return true;
  }
  
  /**
   * Check if adaptation is allowed
   */
  canAdapt(strategy: StrategyName): boolean {
    if (this.currentLevel !== 'none') {
      this.recordBlocked('adaptation', strategy, `Freeze level: ${this.currentLevel}`);
      this.statistics.adaptationsBlocked++;
      return false;
    }
    return true;
  }
  
  /**
   * Check if observation recording is allowed
   */
  canRecordObservation(): boolean {
    // Observations are always allowed (just not used)
    if (this.currentLevel !== 'none') {
      this.statistics.observationsRecorded++;
    }
    return true;
  }
  
  // ============================================
  // PERFORMANCE TRACKING
  // ============================================
  
  /**
   * Update current performance metrics
   */
  updatePerformance(metrics: {
    quality: number;
    successRate: number;
    latency: number;
  }): void {
    if (this.currentLevel === 'none') return;
    
    this.statistics.performance.currentQuality = metrics.quality;
    this.statistics.performance.currentSuccessRate = metrics.successRate;
    this.statistics.performance.currentLatency = metrics.latency;
    
    // Calculate degradation
    if (this.baselineMetrics.quality > 0) {
      const qualityDegradation = 
        ((this.baselineMetrics.quality - metrics.quality) / this.baselineMetrics.quality) * 100;
      
      this.statistics.performance.degradationPercent = Math.max(0, qualityDegradation);
      
      // Check threshold
      if (qualityDegradation > this.config.performanceDegradationThreshold) {
        this.statistics.warnings.push(
          `Performance degradation ${qualityDegradation.toFixed(1)}% exceeds threshold ${this.config.performanceDegradationThreshold}%`
        );
      }
    }
  }
  
  /**
   * Update strategy-specific performance
   */
  updateStrategyPerformance(strategy: StrategyName, score: number): void {
    if (this.currentLevel === 'none') return;
    
    const stats = this.statistics.strategyStats.get(strategy) || {
      signalsBlocked: 0,
      baselineScore: this.baselineMetrics.strategyScores.get(strategy) || 0,
      currentScore: 0,
    };
    
    stats.currentScore = score;
    this.statistics.strategyStats.set(strategy, stats);
  }
  
  // ============================================
  // STATUS & STATISTICS
  // ============================================
  
  getLevel(): FreezeLevel {
    return this.currentLevel;
  }
  
  isFrozen(): boolean {
    return this.currentLevel !== 'none';
  }
  
  getStatistics(): FreezeStatistics {
    // Update duration if frozen
    if (this.freezeStartTime) {
      this.statistics.freezeDuration = Date.now() - this.freezeStartTime.getTime();
    }
    return { ...this.statistics };
  }
  
  getBlockedOperations(): BlockedOperation[] {
    return [...this.blockedOperations];
  }
  
  /**
   * Get a summary report
   */
  getReport(): {
    status: 'healthy' | 'degraded' | 'critical';
    level: FreezeLevel;
    duration: string;
    blockedOperations: number;
    performanceImpact: string;
    recommendation: string;
  } {
    const stats = this.getStatistics();
    
    let status: 'healthy' | 'degraded' | 'critical';
    let performanceImpact: string;
    let recommendation: string;
    
    const degradation = stats.performance.degradationPercent;
    
    if (degradation < 5) {
      status = 'healthy';
      performanceImpact = 'Minimal - Agent stable without learning';
      recommendation = 'Architecture is healthy. Learning is an optimizer, not a dependency.';
    } else if (degradation < this.config.performanceDegradationThreshold) {
      status = 'healthy';
      performanceImpact = `Moderate (${degradation.toFixed(1)}% degradation)`;
      recommendation = 'Learning provides meaningful optimization but is not critical.';
    } else if (degradation < 40) {
      status = 'degraded';
      performanceImpact = `Significant (${degradation.toFixed(1)}% degradation)`;
      recommendation = 'Learning is important. Consider investigating architecture dependencies.';
    } else {
      status = 'critical';
      performanceImpact = `Severe (${degradation.toFixed(1)}% degradation)`;
      recommendation = 'WARNING: Agent is too dependent on learning. Not ready for autonomy.';
    }
    
    const duration = this.freezeStartTime
      ? `${Math.round(stats.freezeDuration / 60000)} minutes`
      : 'Not frozen';
    
    return {
      status,
      level: this.currentLevel,
      duration,
      blockedOperations: stats.signalsBlocked + stats.adaptationsBlocked,
      performanceImpact,
      recommendation,
    };
  }
  
  // ============================================
  // TESTING UTILITIES
  // ============================================
  
  /**
   * Run a freeze test
   */
  async runFreezeTest(
    baselineMetrics: {
      quality: number;
      successRate: number;
      latency: number;
    },
    testDuration: number,
    testExecutor: () => Promise<{
      quality: number;
      successRate: number;
      latency: number;
    }>
  ): Promise<{
    passed: boolean;
    report: ReturnType<LearningFreezeMode['getReport']>;
    details: FreezeStatistics;
  }> {
    // Capture baseline
    this.freeze(baselineMetrics);
    
    // Run test
    const startTime = Date.now();
    const results: Array<{ quality: number; successRate: number; latency: number }> = [];
    
    while (Date.now() - startTime < testDuration) {
      const result = await testExecutor();
      results.push(result);
      this.updatePerformance(result);
      
      // Small delay between tests
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    // Calculate averages
    if (results.length > 0) {
      const avgQuality = results.reduce((sum, r) => sum + r.quality, 0) / results.length;
      const avgSuccessRate = results.reduce((sum, r) => sum + r.successRate, 0) / results.length;
      const avgLatency = results.reduce((sum, r) => sum + r.latency, 0) / results.length;
      
      this.updatePerformance({
        quality: avgQuality,
        successRate: avgSuccessRate,
        latency: avgLatency,
      });
    }
    
    // Get report
    const report = this.getReport();
    const details = this.getStatistics();
    
    // Unfreeze
    this.unfreeze();
    
    // Determine if passed
    const passed = report.status !== 'critical';
    
    return { passed, report, details };
  }
  
  // ============================================
  // PRIVATE HELPERS
  // ============================================
  
  private startFreeze(baselineMetrics: {
    quality: number;
    successRate: number;
    latency: number;
    strategyScores?: Map<StrategyName, number>;
  }): void {
    this.freezeStartTime = new Date();
    this.statistics.freezeStartTime = this.freezeStartTime;
    
    this.baselineMetrics = {
      quality: baselineMetrics.quality,
      successRate: baselineMetrics.successRate,
      latency: baselineMetrics.latency,
      strategyScores: baselineMetrics.strategyScores || new Map(),
    };
    
    this.statistics.performance.baselineQuality = baselineMetrics.quality;
    this.statistics.performance.baselineSuccessRate = baselineMetrics.successRate;
    this.statistics.performance.baselineLatency = baselineMetrics.latency;
    
    // Reset counters
    this.statistics.signalsBlocked = 0;
    this.statistics.adaptationsBlocked = 0;
    this.statistics.observationsRecorded = 0;
    this.statistics.warnings = [];
  }
  
  private endFreeze(): void {
    if (this.freezeStartTime) {
      this.statistics.freezeDuration = Date.now() - this.freezeStartTime.getTime();
    }
    
    this.freezeStartTime = null;
    
    // Clear auto-unfreeze timer
    if (this.autoUnfreezeTimer) {
      clearTimeout(this.autoUnfreezeTimer);
      this.autoUnfreezeTimer = null;
    }
  }
  
  private recordBlocked(
    operation: BlockedOperation['operation'],
    strategy: StrategyName,
    reason: string,
    details?: Record<string, unknown>
  ): void {
    if (!this.config.logBlockedOperations) return;
    
    this.blockedOperations.push({
      timestamp: new Date(),
      operation,
      strategy,
      reason,
      details,
    });
    
    // Keep only last 1000 blocked operations
    if (this.blockedOperations.length > 1000) {
      this.blockedOperations = this.blockedOperations.slice(-1000);
    }
  }
  
  private setAutoUnfreezeTimer(): void {
    if (this.autoUnfreezeTimer) {
      clearTimeout(this.autoUnfreezeTimer);
    }
    
    this.autoUnfreezeTimer = setTimeout(() => {
      this.unfreeze();
    }, this.config.autoUnfreezeAfterMs);
  }
  
  // ============================================
  // RESET
  // ============================================
  
  reset(): void {
    this.currentLevel = this.config.defaultLevel;
    this.freezeStartTime = null;
    this.blockedOperations = [];
    this.statistics = {
      freezeStartTime: null,
      freezeDuration: 0,
      signalsBlocked: 0,
      adaptationsBlocked: 0,
      observationsRecorded: 0,
      performance: {
        baselineQuality: 0,
        currentQuality: 0,
        baselineSuccessRate: 0,
        currentSuccessRate: 0,
        baselineLatency: 0,
        currentLatency: 0,
        degradationPercent: 0,
      },
      strategyStats: new Map(),
      warnings: [],
    };
    this.baselineMetrics = {
      quality: 0,
      successRate: 0,
      latency: 0,
      strategyScores: new Map(),
    };
    
    if (this.autoUnfreezeTimer) {
      clearTimeout(this.autoUnfreezeTimer);
      this.autoUnfreezeTimer = null;
    }
  }
}

// ============================================
// SINGLETON
// ============================================

let instance: LearningFreezeMode | null = null;

export function getLearningFreezeMode(): LearningFreezeMode {
  if (!instance) {
    instance = new LearningFreezeMode();
  }
  return instance;
}

export function createLearningFreezeMode(config?: Partial<FreezeConfig>): LearningFreezeMode {
  return new LearningFreezeMode(config);
}

// ============================================
// CONVENIENCE FUNCTIONS
// ============================================

/**
 * Quick freeze check
 */
export function isLearningFrozen(): boolean {
  return getLearningFreezeMode().isFrozen();
}

/**
 * Quick freeze
 */
export function freezeLearning(baselineMetrics?: {
  quality: number;
  successRate: number;
  latency: number;
}): void {
  getLearningFreezeMode().freeze(baselineMetrics);
}

/**
 * Quick unfreeze
 */
export function unfreezeLearning(): void {
  getLearningFreezeMode().unfreeze();
}
