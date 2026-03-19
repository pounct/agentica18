/**
 * Phoenix v4 - Learning Controller
 * 
 * APPLIES ADJUSTMENTS WITH ALL GUARDS
 * 
 * This is the MAIN ENTRY POINT for Phase 8 Learning.
 * 
 * The Controller:
 * 1. Receives learning signals
 * 2. Validates against ALL guards
 * 3. Applies adjustments ONLY if all checks pass
 * 4. Tracks adjustment history
 * 
 * SAFETY RULES:
 * - NEVER adjust more than ±15% (BaselineLock)
 * - NEVER adjust with < 30 samples (StabilityGuard)
 * - NEVER bypass exploration budget (ExplorationControl)
 * - NEVER modify Phase 7 Strategy config directly
 */

import type {
  LearningObservation,
  LearningSignal,
  LearningResult,
  LearningConfig,
  LearningHealthReport,
} from './learning_types';
import { DEFAULT_LEARNING_CONFIG } from './learning_types';
import type { StrategyName, GoalPattern } from '../strategy';
import { getLearningMemory } from './learning_memory';
import { getLearningMetricsCalculator } from './learning_metrics';
import { getStrategyFeedbackProcessor } from './strategy_feedback';
import { getStrategyBaselineLock } from '../strategy/strategy_baseline';
import { getStrategyStabilityGuard } from '../strategy/strategy_stability_guard';
import { getExplorationControl } from '../strategy/exploration_control';

// ============================================
// ADJUSTMENT HISTORY ENTRY
// ============================================

interface AdjustmentHistoryEntry {
  timestamp: Date;
  signal: LearningSignal;
  result: LearningResult;
  healthWarning?: string;
}

// ============================================
// LEARNING CONTROLLER
// ============================================

export class LearningController {
  private config: LearningConfig;
  private memory = getLearningMemory();
  private metrics = getLearningMetricsCalculator();
  private feedback = getStrategyFeedbackProcessor();
  private baselineLock = getStrategyBaselineLock();
  private stabilityGuard = getStrategyStabilityGuard();
  private explorationControl = getExplorationControl();
  
  private adjustmentHistory: AdjustmentHistoryEntry[] = [];
  private maxHistory: number = 500;
  private enabled: boolean = true;
  
  constructor(config: LearningConfig = DEFAULT_LEARNING_CONFIG) {
    this.config = config;
  }
  
  /**
   * Process an observation and potentially apply learning
   * 
   * This is the MAIN ENTRY POINT for Phase 8 Learning.
   * Called after each strategy execution.
   */
  processObservation(observation: LearningObservation): LearningResult {
    // Store the observation
    this.memory.store(observation);
    
    // Generate signal
    const signal = this.feedback.process(observation);
    
    // Apply signal (if valid)
    return this.applySignal(signal);
  }
  
  /**
   * Apply a learning signal
   * 
   * CRITICAL: This is where ALL guards are checked.
   * Signal is ONLY applied if ALL checks pass.
   */
  applySignal(signal: LearningSignal): LearningResult {
    const signalId = `signal-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const timestamp = new Date();
    
    // Check if learning is enabled
    if (!this.enabled) {
      return this.createRejectionResult(signalId, timestamp, 'Learning is disabled');
    }
    
    // Check if signal should be applied
    if (!signal.shouldApply) {
      return this.createRejectionResult(signalId, timestamp, 'Signal shouldApply=false');
    }
    
    // GUARD 1: Baseline Lock
    const baselineStatus = this.baselineLock.getAdjustmentStatus(signal.strategy, signal.goalPattern);
    const currentAdjustment = baselineStatus.adjustment;
    const proposedTotal = currentAdjustment + signal.adjustmentFactor;
    
    if (Math.abs(proposedTotal) > this.config.maxAdjustmentPercent) {
      return this.createRejectionResult(
        signalId,
        timestamp,
        `Would exceed max adjustment ±${(this.config.maxAdjustmentPercent * 100).toFixed(0)}% ` +
        `(current: ${(currentAdjustment * 100).toFixed(1)}%, proposed: ${(proposedTotal * 100).toFixed(1)}%)`
      );
    }
    
    // GUARD 2: Stability Guard
    const stabilityCheck = this.stabilityGuard.canAdjust(signal.strategy, signal.goalPattern);
    if (!stabilityCheck.allowed) {
      return this.createRejectionResult(
        signalId,
        timestamp,
        `Stability guard: ${stabilityCheck.reason}`
      );
    }
    
    // GUARD 3: Confidence threshold
    if (signal.confidence < 0.5) {
      return this.createRejectionResult(
        signalId,
        timestamp,
        `Confidence too low: ${(signal.confidence * 100).toFixed(1)}% < 50%`
      );
    }
    
    // GUARD 4: Minimum sample count
    const minSamples = signal.goalPattern
      ? this.config.minSamplesForPattern
      : this.config.minSamplesForUpdate;
    if (signal.sampleCount < minSamples) {
      return this.createRejectionResult(
        signalId,
        timestamp,
        `Not enough samples: ${signal.sampleCount} < ${minSamples}`
      );
    }
    
    // ALL GUARDS PASSED - Apply adjustment
    
    // Request adjustment from baseline lock
    const adjustmentResult = this.baselineLock.requestAdjustment(
      signal.strategy,
      signal.adjustmentFactor,
      signal.reason,
      signal.sampleCount,
      signal.goalPattern
    );
    
    // Create result
    const result: LearningResult = {
      signalId,
      timestamp,
      applied: adjustmentResult.applied,
      actualAdjustment: adjustmentResult.actualDelta,
      rejectionReason: adjustmentResult.applied ? undefined : adjustmentResult.message,
      newState: adjustmentResult.applied ? {
        baselineScore: baselineStatus.baseline,
        previousAdjustment: currentAdjustment,
        newAdjustment: adjustmentResult.effectiveScore - baselineStatus.baseline,
        effectiveScore: adjustmentResult.effectiveScore,
      } : undefined,
      healthWarning: baselineStatus.nearLimit
        ? `Strategy ${signal.strategy} near adjustment limit (${(baselineStatus.percentUsed * 100).toFixed(0)}%)`
        : undefined,
    };
    
    // Record in history
    this.adjustmentHistory.push({
      timestamp,
      signal,
      result,
      healthWarning: result.healthWarning,
    });
    
    // Trim history
    if (this.adjustmentHistory.length > this.maxHistory) {
      this.adjustmentHistory = this.adjustmentHistory.slice(-this.maxHistory);
    }
    
    return result;
  }
  
  /**
   * Create a rejection result
   */
  private createRejectionResult(
    signalId: string,
    timestamp: Date,
    reason: string
  ): LearningResult {
    return {
      signalId,
      timestamp,
      applied: false,
      actualAdjustment: 0,
      rejectionReason: reason,
    };
  }
  
  /**
   * Enable learning
   */
  enable(): void {
    this.enabled = true;
  }
  
  /**
   * Disable learning
   */
  disable(): void {
    this.enabled = false;
  }
  
  /**
   * Check if learning is enabled
   */
  isEnabled(): boolean {
    return this.enabled;
  }
  
  /**
   * Get adjustment history
   */
  getHistory(count: number = 50): AdjustmentHistoryEntry[] {
    return this.adjustmentHistory.slice(-count);
  }
  
  /**
   * Get statistics
   */
  getStatistics(): {
    totalAdjustments: number;
    successfulAdjustments: number;
    rejectedAdjustments: number;
    averageAdjustmentSize: number;
    byStrategy: Record<StrategyName, { success: number; rejected: number }>;
  } {
    const total = this.adjustmentHistory.length;
    const successful = this.adjustmentHistory.filter(e => e.result.applied).length;
    const rejected = total - successful;
    
    const adjustments = this.adjustmentHistory
      .filter(e => e.result.applied)
      .map(e => Math.abs(e.result.actualAdjustment));
    const average = adjustments.length > 0
      ? adjustments.reduce((a, b) => a + b, 0) / adjustments.length
      : 0;
    
    const byStrategy: Record<string, { success: number; rejected: number }> = {};
    for (const entry of this.adjustmentHistory) {
      const strategy = entry.signal.strategy;
      if (!byStrategy[strategy]) {
        byStrategy[strategy] = { success: 0, rejected: 0 };
      }
      if (entry.result.applied) {
        byStrategy[strategy].success++;
      } else {
        byStrategy[strategy].rejected++;
      }
    }
    
    return {
      totalAdjustments: total,
      successfulAdjustments: successful,
      rejectedAdjustments: rejected,
      averageAdjustmentSize: average,
      byStrategy: byStrategy as Record<StrategyName, { success: number; rejected: number }>,
    };
  }
  
  /**
   * Get health report
   */
  getHealthReport(): LearningHealthReport {
    const baselineHealth = this.baselineLock.checkHealth();
    const stabilityReport = this.stabilityGuard.getStabilityReport();
    const explorationHealth = this.explorationControl.checkHealth();
    const stats = this.getStatistics();
    
    const warnings: LearningHealthReport['warnings'] = [];
    
    // Check baseline health
    if (!baselineHealth.healthy) {
      for (const warning of baselineHealth.warnings) {
        warnings.push({
          component: 'baselineGuard',
          message: warning,
          severity: 'high',
        });
      }
    }
    
    // Check stability
    const readyCount = stabilityReport.strategies.filter(s => s.readyForLearning).length;
    if (readyCount < 3) {
      warnings.push({
        component: 'stabilityGuard',
        message: `Only ${readyCount}/5 strategies ready for learning`,
        severity: 'medium',
      });
    }
    
    // Check rejection rate
    if (stats.totalAdjustments > 10) {
      const rejectionRate = stats.rejectedAdjustments / stats.totalAdjustments;
      if (rejectionRate > 0.5) {
        warnings.push({
          component: 'controller',
          message: `High rejection rate: ${(rejectionRate * 100).toFixed(1)}%`,
          severity: 'high',
        });
      }
    }
    
    // Check exploration health
    if (!explorationHealth.healthy) {
      for (const warning of explorationHealth.warnings) {
        warnings.push({
          component: 'explorationControl',
          message: warning,
          severity: 'medium',
        });
      }
    }
    
    // Determine overall status
    let status: 'healthy' | 'warning' | 'critical';
    const highSeverityCount = warnings.filter(w => w.severity === 'high').length;
    
    if (highSeverityCount > 0) {
      status = 'critical';
    } else if (warnings.length > 0) {
      status = 'warning';
    } else {
      status = 'healthy';
    }
    
    // Generate recommendations
    const recommendations: string[] = [];
    
    if (readyCount < 3) {
      recommendations.push('Collect more samples before learning can be effective');
    }
    
    if (stats.rejectedAdjustments > stats.successfulAdjustments) {
      recommendations.push('Review rejection reasons to improve signal quality');
    }
    
    if (baselineHealth.strategiesNearLimit.length > 0) {
      recommendations.push(`Strategies near adjustment limit: ${baselineHealth.strategiesNearLimit.join(', ')}`);
    }
    
    return {
      status,
      components: {
        memory: {
          status: 'ok',
          observationCount: this.memory.getCount(),
          maxObservations: 10000,
        },
        metrics: {
          status: 'ok',
          strategiesTracked: 5,
          readyForLearning: readyCount,
        },
        controller: {
          status: stats.rejectedAdjustments > stats.successfulAdjustments ? 'warning' : 'ok',
          recentAdjustments: stats.totalAdjustments,
          rejectedAdjustments: stats.rejectedAdjustments,
        },
        baselineGuard: {
          status: baselineHealth.healthy ? 'ok' : 'warning',
          strategiesNearLimit: baselineHealth.strategiesNearLimit.length,
        },
        stabilityGuard: {
          status: readyCount >= 3 ? 'ok' : 'warning',
          strategiesWithEnoughSamples: readyCount,
        },
        explorationControl: {
          status: explorationHealth.healthy ? 'ok' : 'warning',
          currentRate: this.config.explorationRate,
        },
      },
      warnings,
      recommendations,
      generatedAt: new Date(),
    };
  }
  
  /**
   * Clear all learning data
   */
  clear(): void {
    this.memory.clear();
    this.adjustmentHistory = [];
    this.baselineLock.resetAll();
    this.stabilityGuard.clear();
    this.explorationControl.clearHistory();
  }
  
  /**
   * Export state for persistence
   */
  exportState(): {
    config: LearningConfig;
    memory: ReturnType<LearningMemory['exportState']>;
    baselineState: ReturnType<StrategyBaselineLock['exportState']>;
    statistics: ReturnType<LearningController['getStatistics']>;
  } {
    return {
      config: this.config,
      memory: this.memory.exportState(),
      baselineState: this.baselineLock.exportState(),
      statistics: this.getStatistics(),
    };
  }
  
  /**
   * Import state from persistence
   */
  importState(state: {
    config?: LearningConfig;
    memory?: ReturnType<LearningMemory['exportState']>;
    baselineState?: ReturnType<StrategyBaselineLock['exportState']>;
  }): void {
    if (state.config) {
      this.config = state.config;
    }
    if (state.memory) {
      this.memory.importState(state.memory);
    }
    if (state.baselineState) {
      this.baselineLock.importState(state.baselineState);
    }
  }
}

// Import types for dependencies
import type { LearningMemory } from './learning_memory';
import type { StrategyBaselineLock } from '../strategy/strategy_baseline';

// ============================================
// SINGLETON INSTANCE
// ============================================

let controllerInstance: LearningController | null = null;

export function getLearningController(): LearningController {
  if (!controllerInstance) {
    controllerInstance = new LearningController();
  }
  return controllerInstance;
}

export function createLearningController(config?: LearningConfig): LearningController {
  return new LearningController(config);
}
