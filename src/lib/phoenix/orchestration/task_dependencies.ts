/**
 * Phoenix v4 - Task Dependencies
 * 
 * SIMPLE dependency resolution for task intelligence.
 * 
 * NOT: distributed locking, external coordinators, complex algorithms
 * JUST: dependency checking and resolution
 */

import type { Task, TaskStatus } from '../types';

// ============================================
// DEPENDENCY TYPES
// ============================================

export type DependencyType = 
  | 'finish_to_start'  // B cannot start until A finishes (default)
  | 'start_to_start'   // B cannot start until A starts
  | 'finish_to_finish' // B cannot finish until A finishes
  | 'start_to_finish'; // B cannot finish until A starts

export interface Dependency {
  taskId: string;
  dependsOn: string;
  type: DependencyType;
  createdAt: Date;
}

export interface DependencyCheckResult {
  satisfied: boolean;
  blockedBy: string[];
  reason: string;
}

// ============================================
// DEPENDENCY RESOLVER
// ============================================

export class DependencyResolver {
  private dependencies: Map<string, Dependency[]> = new Map();
  private reverseDeps: Map<string, string[]> = new Map();

  // ============================================
  // DEPENDENCY MANAGEMENT
  // ============================================

  addDependency(
    taskId: string, 
    dependsOn: string, 
    type: DependencyType = 'finish_to_start'
  ): void {
    // Add dependency
    const deps = this.dependencies.get(taskId) || [];
    deps.push({ taskId, dependsOn, type, createdAt: new Date() });
    this.dependencies.set(taskId, deps);

    // Add reverse mapping
    const revDeps = this.reverseDeps.get(dependsOn) || [];
    revDeps.push(taskId);
    this.reverseDeps.set(dependsOn, revDeps);
  }

  removeDependency(taskId: string, dependsOn: string): boolean {
    const deps = this.dependencies.get(taskId);
    if (!deps) return false;

    const index = deps.findIndex(d => d.dependsOn === dependsOn);
    if (index === -1) return false;

    deps.splice(index, 1);

    // Remove from reverse mapping
    const revDeps = this.reverseDeps.get(dependsOn);
    if (revDeps) {
      const revIndex = revDeps.indexOf(taskId);
      if (revIndex !== -1) {
        revDeps.splice(revIndex, 1);
      }
    }

    return true;
  }

  clearDependencies(taskId: string): void {
    const deps = this.dependencies.get(taskId) || [];
    
    for (const dep of deps) {
      const revDeps = this.reverseDeps.get(dep.dependsOn);
      if (revDeps) {
        const index = revDeps.indexOf(taskId);
        if (index !== -1) {
          revDeps.splice(index, 1);
        }
      }
    }

    this.dependencies.delete(taskId);
  }

  // ============================================
  // DEPENDENCY CHECKING
  // ============================================

  canStart(taskId: string, taskStatuses: Map<string, TaskStatus>): DependencyCheckResult {
    const deps = this.dependencies.get(taskId) || [];
    const blockedBy: string[] = [];

    for (const dep of deps) {
      const depStatus = taskStatuses.get(dep.dependsOn);

      switch (dep.type) {
        case 'finish_to_start':
          if (depStatus !== 'completed') {
            blockedBy.push(dep.dependsOn);
          }
          break;

        case 'start_to_start':
          if (depStatus !== 'running' && depStatus !== 'completed') {
            blockedBy.push(dep.dependsOn);
          }
          break;

        case 'finish_to_finish':
          // Can start, but cannot finish until dep finishes
          // This is a soft block - allow start but track
          break;

        case 'start_to_finish':
          // Rare case - can start
          break;
      }
    }

    const satisfied = blockedBy.length === 0;
    const reason = satisfied 
      ? 'All dependencies satisfied' 
      : 'Blocked by: ' + blockedBy.join(', ');

    return { satisfied, blockedBy, reason };
  }

  canComplete(taskId: string, taskStatuses: Map<string, TaskStatus>): DependencyCheckResult {
    const deps = this.dependencies.get(taskId) || [];
    const blockedBy: string[] = [];

    for (const dep of deps) {
      const depStatus = taskStatuses.get(dep.dependsOn);

      switch (dep.type) {
        case 'finish_to_finish':
          if (depStatus !== 'completed') {
            blockedBy.push(dep.dependsOn);
          }
          break;

        case 'start_to_finish':
          if (depStatus !== 'running' && depStatus !== 'completed') {
            blockedBy.push(dep.dependsOn);
          }
          break;

        // Other types don't block completion
        default:
          break;
      }
    }

    const satisfied = blockedBy.length === 0;
    const reason = satisfied 
      ? 'Can complete' 
      : 'Cannot complete until: ' + blockedBy.join(', ');

    return { satisfied, blockedBy, reason };
  }

  // ============================================
  // RESOLUTION
  // ============================================

  getExecutionOrder(taskIds: string[]): string[] {
    // Topological sort with dependency consideration
    const sorted: string[] = [];
    const visited = new Set<string>();
    const visiting = new Set<string>();

    const visit = (id: string): boolean => {
      if (visited.has(id)) return true;
      if (visiting.has(id)) return false; // Cycle

      visiting.add(id);

      const deps = this.dependencies.get(id) || [];
      for (const dep of deps) {
        if (!visit(dep.dependsOn)) return false;
      }

      visiting.delete(id);
      visited.add(id);
      sorted.push(id);
      return true;
    };

    for (const id of taskIds) {
      if (!visited.has(id)) {
        visit(id);
      }
    }

    return sorted;
  }

  getReadyTasks(allTasks: Map<string, Task>): string[] {
    const taskStatuses = new Map<string, TaskStatus>();
    for (const [id, task] of allTasks) {
      taskStatuses.set(id, task.status);
    }

    const ready: string[] = [];

    for (const [id, task] of allTasks) {
      if (task.status !== 'pending') continue;

      const check = this.canStart(id, taskStatuses);
      if (check.satisfied) {
        ready.push(id);
      }
    }

    return ready;
  }

  // ============================================
  // DEPENDENCY QUERIES
  // ============================================

  getDependencies(taskId: string): Dependency[] {
    return [...(this.dependencies.get(taskId) || [])];
  }

  getDependents(taskId: string): string[] {
    return [...(this.reverseDeps.get(taskId) || [])];
  }

  getDependencyChain(taskId: string): string[] {
    const chain: string[] = [];
    const visited = new Set<string>();

    const collect = (id: string) => {
      if (visited.has(id)) return;
      visited.add(id);

      const deps = this.dependencies.get(id) || [];
      for (const dep of deps) {
        collect(dep.dependsOn);
      }
      chain.push(id);
    };

    collect(taskId);
    return chain;
  }

  hasCircularDependency(): boolean {
    const visited = new Set<string>();
    const recursionStack = new Set<string>();

    const hasCycle = (id: string): boolean => {
      visited.add(id);
      recursionStack.add(id);

      const deps = this.dependencies.get(id) || [];
      for (const dep of deps) {
        if (!visited.has(dep.dependsOn)) {
          if (hasCycle(dep.dependsOn)) return true;
        } else if (recursionStack.has(dep.dependsOn)) {
          return true;
        }
      }

      recursionStack.delete(id);
      return false;
    };

    for (const id of this.dependencies.keys()) {
      if (!visited.has(id)) {
        if (hasCycle(id)) return true;
      }
    }

    return false;
  }

  // ============================================
  // SIMPLE PRIORITIZATION
  // ============================================

  prioritizeByDependencies(taskIds: string[]): string[] {
    // Tasks that block the most others should be done first
    const scores = new Map<string, number>();

    for (const id of taskIds) {
      // Count how many tasks depend on this one (directly and indirectly)
      const dependents = this.getDependents(id);
      let score = dependents.length;

      // Add indirect dependents
      for (const depId of dependents) {
        score += this.getDependents(depId).length * 0.5;
      }

      scores.set(id, score);
    }

    // Sort by score (higher = more blocking = higher priority)
    return [...taskIds].sort((a, b) => {
      const scoreA = scores.get(a) || 0;
      const scoreB = scores.get(b) || 0;
      return scoreB - scoreA;
    });
  }

  // ============================================
  // STATISTICS
  // ============================================

  getStats(): DependencyStats {
    let totalDeps = 0;
    let maxDeps = 0;
    const dependencyCounts = new Map<string, number>();

    for (const [id, deps] of this.dependencies) {
      totalDeps += deps.length;
      maxDeps = Math.max(maxDeps, deps.length);
      dependencyCounts.set(id, deps.length);
    }

    const avgDeps = this.dependencies.size > 0 
      ? totalDeps / this.dependencies.size 
      : 0;

    return {
      totalDependencies: totalDeps,
      tasksWithDependencies: this.dependencies.size,
      averageDependencies: avgDeps,
      maxDependencies: maxDeps,
      hasCircular: this.hasCircularDependency(),
    };
  }
}

// ============================================
// TYPES
// ============================================

export interface DependencyStats {
  totalDependencies: number;
  tasksWithDependencies: number;
  averageDependencies: number;
  maxDependencies: number;
  hasCircular: boolean;
}

// ============================================
// FACTORY
// ============================================

let dependencyResolverInstance: DependencyResolver | null = null;

export function getDependencyResolver(): DependencyResolver {
  if (!dependencyResolverInstance) {
    dependencyResolverInstance = new DependencyResolver();
  }
  return dependencyResolverInstance;
}

export function createDependencyResolver(): DependencyResolver {
  return new DependencyResolver();
}
