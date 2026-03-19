/**
 * Phoenix v4 - Strategy Registry
 * 
 * Manages available strategies and provides lookup.
 * Simple registry pattern - NO complex dependencies.
 */

import type { Strategy, StrategyName, GoalAnalysis } from './strategy';

// ============================================
// STRATEGY REGISTRY
// ============================================

export class StrategyRegistry {
  private strategies: Map<StrategyName, Strategy> = new Map();
  private defaultStrategy: StrategyName = 'fast';

  /**
   * Register a strategy
   */
  register(strategy: Strategy): void {
    if (this.strategies.has(strategy.name)) {
      console.warn(`[StrategyRegistry] Overwriting existing strategy: ${strategy.name}`);
    }
    this.strategies.set(strategy.name, strategy);
  }

  /**
   * Get a strategy by name
   */
  get(name: StrategyName): Strategy | undefined {
    return this.strategies.get(name);
  }

  /**
   * Check if a strategy exists
   */
  has(name: StrategyName): boolean {
    return this.strategies.has(name);
  }

  /**
   * List all registered strategies
   */
  list(): Strategy[] {
    return Array.from(this.strategies.values());
  }

  /**
   * List all strategy names
   */
  listNames(): StrategyName[] {
    return Array.from(this.strategies.keys());
  }

  /**
   * Get count of registered strategies
   */
  size(): number {
    return this.strategies.size;
  }

  /**
   * Find all strategies that can handle the given analysis
   */
  findApplicable(analysis: GoalAnalysis): Strategy[] {
    return this.list().filter(s => s.canHandle(analysis));
  }

  /**
   * Get the default strategy
   */
  getDefault(): StrategyName {
    return this.defaultStrategy;
  }

  /**
   * Set the default strategy
   */
  setDefault(name: StrategyName): void {
    if (!this.has(name)) {
      throw new Error(`Cannot set default to unknown strategy: ${name}`);
    }
    this.defaultStrategy = name;
  }

  /**
   * Clear all registered strategies
   */
  clear(): void {
    this.strategies.clear();
  }

  /**
   * Get strategy descriptions for logging/debugging
   */
  getDescriptions(): Record<StrategyName, string> {
    const descriptions: Record<string, string> = {};
    for (const [name, strategy] of this.strategies) {
      descriptions[name] = strategy.description;
    }
    return descriptions as Record<StrategyName, string>;
  }
}

// ============================================
// SINGLETON INSTANCE
// ============================================

let registryInstance: StrategyRegistry | null = null;

export function getStrategyRegistry(): StrategyRegistry {
  if (!registryInstance) {
    registryInstance = new StrategyRegistry();
  }
  return registryInstance;
}

export function createStrategyRegistry(): StrategyRegistry {
  return new StrategyRegistry();
}
