/**
 * Phoenix v4 - Strategy Executor
 * 
 * Executes goals using the selected strategy.
 * The executor adapts its behavior based on strategy configuration.
 */

import type { StrategyName, StrategyConfig, StrategyResult, StrategyContext } from './strategy';
import { StrategySelector, getStrategySelector } from './strategy_selector';
import { StrategyRegistry, getStrategyRegistry } from './strategy_registry';
import type { AgentState, Decision } from '../types';
import type { Plan } from '../planning/planner';

// ============================================
// EXECUTION LOG ENTRY
// ============================================

export interface ExecutionLogEntry {
  timestamp: Date;
  phase: 'analyze' | 'select' | 'configure' | 'execute' | 'evaluate' | 'complete';
  strategy?: StrategyName;
  message: string;
  data?: Record<string, unknown>;
}

// ============================================
// STRATEGY EXECUTOR
// ============================================

export class StrategyExecutor {
  private selector: StrategySelector;
  private registry: StrategyRegistry;
  private logs: ExecutionLogEntry[] = [];
  private maxLogs: number = 100;

  constructor(selector?: StrategySelector, registry?: StrategyRegistry) {
    this.selector = selector || getStrategySelector();
    this.registry = registry || getStrategyRegistry();
  }

  /**
   * Execute a goal with automatic strategy selection
   */
  async execute(
    goal: string,
    executor: StrategyExecutionHandler
  ): Promise<StrategyResult> {
    const startTime = Date.now();
    this.logs = []; // Reset logs

    try {
      // Phase 1: Analyze & Select
      this.log('analyze', 'Analyzing goal for strategy selection', { goal });
      const selection = this.selector.select(goal);
      
      this.log('select', `Selected strategy: ${selection.selected}`, {
        confidence: selection.confidence,
        reason: selection.reason,
        analysis: selection.analysis,
      });

      // Phase 2: Get Configuration
      const config = this.selector.getConfig(selection);
      
      this.log('configure', 'Applied strategy configuration', {
        maxIterations: config.maxIterations,
        reflectionEnabled: config.reflectionEnabled,
        qualityThreshold: config.qualityThreshold,
      });

      // Phase 3: Execute with configuration
      this.log('execute', `Executing with ${selection.selected} strategy`);
      
      const result = await executor({
        goal,
        config,
        strategyName: selection.selected,
        analysis: selection.analysis,
        log: (message, data) => this.log('execute', message, data),
      });

      // Phase 4: Evaluate result
      const qualityScore = result.qualityScore || 0.5;
      
      this.log('evaluate', `Execution complete. Quality: ${qualityScore.toFixed(2)}`, {
        success: result.success,
        iterations: result.iterations,
        qualityScore,
      });

      // Phase 5: Complete
      const duration = Date.now() - startTime;
      
      this.log('complete', `Strategy execution finished in ${duration}ms`, {
        strategy: selection.selected,
        success: result.success,
        duration,
      });

      return {
        ...result,
        strategyUsed: selection.selected,
        strategyReason: selection.reason,
        duration,
      };

    } catch (error) {
      const duration = Date.now() - startTime;
      
      this.log('complete', `Execution failed: ${error instanceof Error ? error.message : 'Unknown error'}`, {
        error: true,
        duration,
      });

      return {
        success: false,
        iterations: 0,
        stepsCompleted: 0,
        qualityScore: 0,
        lessonsLearned: [`Execution error: ${error instanceof Error ? error.message : 'Unknown error'}`],
        patterns: [],
        duration,
        strategyUsed: 'fast', // Default fallback
        strategyReason: 'Error occurred before strategy selection',
      };
    }
  }

  /**
   * Execute with a specific strategy (override automatic selection)
   */
  async executeWithStrategy(
    goal: string,
    strategyName: StrategyName,
    executor: StrategyExecutionHandler
  ): Promise<StrategyResult> {
    const startTime = Date.now();
    this.logs = [];

    try {
      // Get the strategy
      const strategy = this.registry.get(strategyName);
      if (!strategy) {
        throw new Error(`Strategy not found: ${strategyName}`);
      }

      // Analyze goal (for configuration)
      const selection = this.selector.select(goal);
      const config = strategy.configure(selection.analysis);

      this.log('execute', `Executing with forced strategy: ${strategyName}`);

      const result = await executor({
        goal,
        config,
        strategyName,
        analysis: selection.analysis,
        log: (message, data) => this.log('execute', message, data),
      });

      const duration = Date.now() - startTime;

      return {
        ...result,
        strategyUsed: strategyName,
        strategyReason: 'Manually selected strategy',
        duration,
      };

    } catch (error) {
      const duration = Date.now() - startTime;
      
      return {
        success: false,
        iterations: 0,
        stepsCompleted: 0,
        qualityScore: 0,
        lessonsLearned: [`Execution error: ${error instanceof Error ? error.message : 'Unknown error'}`],
        patterns: [],
        duration,
        strategyUsed: strategyName,
        strategyReason: 'Error occurred',
      };
    }
  }

  /**
   * Log an entry
   */
  private log(phase: ExecutionLogEntry['phase'], message: string, data?: Record<string, unknown>): void {
    this.logs.push({
      timestamp: new Date(),
      phase,
      message,
      data,
    });

    // Trim old logs
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs);
    }
  }

  /**
   * Get execution logs
   */
  getLogs(): ExecutionLogEntry[] {
    return [...this.logs];
  }

  /**
   * Get last log entry
   */
  getLastLog(): ExecutionLogEntry | undefined {
    return this.logs[this.logs.length - 1];
  }

  /**
   * Clear logs
   */
  clearLogs(): void {
    this.logs = [];
  }
}

// ============================================
// EXECUTION HANDLER TYPE
// ============================================

export interface StrategyExecutionParams {
  goal: string;
  config: StrategyConfig;
  strategyName: StrategyName;
  analysis: import('./strategy').GoalAnalysis;
  log: (message: string, data?: Record<string, unknown>) => void;
}

export type StrategyExecutionHandler = (params: StrategyExecutionParams) => Promise<Omit<StrategyResult, 'strategyUsed' | 'strategyReason' | 'duration'>>;

// ============================================
// SINGLETON INSTANCE
// ============================================

let executorInstance: StrategyExecutor | null = null;

export function getStrategyExecutor(): StrategyExecutor {
  if (!executorInstance) {
    executorInstance = new StrategyExecutor();
  }
  return executorInstance;
}

export function createStrategyExecutor(selector?: StrategySelector, registry?: StrategyRegistry): StrategyExecutor {
  return new StrategyExecutor(selector, registry);
}
