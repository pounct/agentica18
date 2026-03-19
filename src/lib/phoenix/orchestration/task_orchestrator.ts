/**
 * Phoenix v4 - Task Orchestrator
 * 
 * THE TASK INTELLIGENCE LAYER
 * 
 * Coordinates:
 * - Task splitting
 * - Dependency resolution
 * - Execution ordering
 * - Progress tracking
 * 
 * NOT: distributed scheduler, parallel execution, worker pools
 * JUST: task organization intelligence
 */

import type { Task, TaskStatus, TaskPriority } from '../types';
import { TaskGraph, getTaskGraph, type TaskNode, type TaskGraphStats } from './task_graph';
import { TaskSplitter, getTaskSplitter, type SplitResult, type Subtask } from './task_splitter';
import { DependencyResolver, getDependencyResolver, type DependencyCheckResult, type DependencyStats } from './task_dependencies';

// ============================================
// ORCHESTRATION RESULT
// ============================================

export interface OrchestrationResult {
  success: boolean;
  plan: OrchestrationPlan;
  executionOrder: string[];
  parallelGroups: string[][];
  criticalPath: string[];
  stats: OrchestrationStats;
  warnings: string[];
}

export interface OrchestrationPlan {
  originalGoal: string;
  rootTasks: PlannedTask[];
  totalTasks: number;
  maxDepth: number;
  estimatedComplexity: 'low' | 'medium' | 'high';
}

export interface PlannedTask {
  id: string;
  description: string;
  priority: TaskPriority;
  dependencies: string[];
  depth: number;
  parallelizable: boolean;
}

export interface OrchestrationStats {
  graph: TaskGraphStats;
  dependencies: DependencyStats;
  splitResult?: SplitResult;
}

// ============================================
// TASK ORCHESTRATOR
// ============================================

export class TaskOrchestrator {
  private graph: TaskGraph;
  private splitter: TaskSplitter;
  private resolver: DependencyResolver;
  private warnings: string[] = [];

  constructor() {
    this.graph = getTaskGraph();
    this.splitter = getTaskSplitter();
    this.resolver = getDependencyResolver();
  }

  // ============================================
  // MAIN ORCHESTRATION
  // ============================================

  orchestrate(goal: string, options?: OrchestrationOptions): OrchestrationResult {
    this.warnings = [];

    // Step 1: Analyze and potentially split the goal
    const splitResult = this.splitter.split(goal);
    
    let tasksToPlan: PlannedTask[] = [];

    if (splitResult.needsSplit && splitResult.subtasks.length > 0) {
      // Convert subtasks to planned tasks
      tasksToPlan = this.subtasksToPlannedTasks(splitResult);
    } else {
      // Single task
      tasksToPlan = [{
        id: 'task-main',
        description: goal,
        priority: 'high',
        dependencies: [],
        depth: 0,
        parallelizable: true,
      }];
    }

    // Step 2: Build dependency graph
    this.buildDependencyGraph(tasksToPlan, splitResult.dependencies);

    // Step 3: Get execution order
    const executionOrder = this.resolver.getExecutionOrder(
      tasksToPlan.map(t => t.id)
    );

    // Step 4: Get parallel groups
    const parallelGroups = this.getParallelGroups(tasksToPlan);

    // Step 5: Find critical path
    const criticalPath = this.findCriticalPath(tasksToPlan);

    // Step 6: Calculate complexity
    const complexity = this.estimateComplexity(tasksToPlan, splitResult);

    // Step 7: Gather stats
    const stats: OrchestrationStats = {
      graph: this.graph.getStats(),
      dependencies: this.resolver.getStats(),
      splitResult,
    };

    // Build the plan
    const plan: OrchestrationPlan = {
      originalGoal: goal,
      rootTasks: tasksToPlan.filter(t => t.dependencies.length === 0),
      totalTasks: tasksToPlan.length,
      maxDepth: Math.max(...tasksToPlan.map(t => t.depth)),
      estimatedComplexity: complexity,
    };

    // Check for issues
    if (stats.dependencies.hasCircular) {
      this.warnings.push('Circular dependency detected');
    }

    if (stats.graph.orphans && stats.graph.orphans.length > 0) {
      this.warnings.push('Orphan tasks detected: ' + stats.graph.orphans.join(', '));
    }

    return {
      success: true,
      plan,
      executionOrder,
      parallelGroups,
      criticalPath,
      stats,
      warnings: this.warnings,
    };
  }

  // ============================================
  // TASK COORDINATION
  // ============================================

  getNextTask(completedTasks: Set<string>, runningTasks: Set<string>): PlannedTask | null {
    const taskStatuses = new Map<string, TaskStatus>();
    
    for (const id of completedTasks) {
      taskStatuses.set(id, 'completed');
    }
    for (const id of runningTasks) {
      taskStatuses.set(id, 'running');
    }

    // Get tasks that can start
    const readyNodes = this.graph.getReadyTasks(completedTasks);
    
    if (readyNodes.length === 0) return null;

    // Prioritize by dependency count
    const prioritized = this.resolver.prioritizeByDependencies(
      readyNodes.map(n => n.id)
    );

    const nextId = prioritized[0];
    const nextNode = this.graph.getNode(nextId);

    if (!nextNode) return null;

    return {
      id: nextNode.id,
      description: nextNode.task.goal,
      priority: nextNode.task.priority,
      dependencies: Array.from(nextNode.dependencies),
      depth: nextNode.depth,
      parallelizable: nextNode.parallelizable,
    };
  }

  getBatchNextTasks(
    completedTasks: Set<string>, 
    runningTasks: Set<string>,
    maxBatch: number = 3
  ): PlannedTask[] {
    const batch: PlannedTask[] = [];
    const mockRunning = new Set(runningTasks);

    while (batch.length < maxBatch) {
      const next = this.getNextTask(completedTasks, mockRunning);
      if (!next) break;

      batch.push(next);
      mockRunning.add(next.id);
    }

    return batch;
  }

  // ============================================
  // PROGRESS TRACKING
  // ============================================

  calculateProgress(completedTasks: Set<string>, totalTasks: number): ProgressInfo {
    const completed = completedTasks.size;
    const remaining = totalTasks - completed;
    const percentage = totalTasks > 0 ? (completed / totalTasks) * 100 : 0;

    // Get critical path progress
    const criticalPath = this.graph.getCriticalPath();
    const criticalCompleted = criticalPath.filter(id => completedTasks.has(id)).length;
    const criticalProgress = criticalPath.length > 0 
      ? (criticalCompleted / criticalPath.length) * 100 
      : 0;

    return {
      totalTasks,
      completedTasks: completed,
      remainingTasks: remaining,
      percentage: Math.round(percentage),
      criticalPathProgress: Math.round(criticalProgress),
      isOnTrack: criticalProgress >= percentage - 10,
    };
  }

  // ============================================
  // PRIVATE HELPERS
  // ============================================

  private subtasksToPlannedTasks(splitResult: SplitResult): PlannedTask[] {
    return splitResult.subtasks.map((subtask, index) => {
      const deps = splitResult.dependencies?.find(d => d.taskIndex === index)?.dependsOn || [];
      
      return {
        id: subtask.id,
        description: subtask.description,
        priority: subtask.priority,
        dependencies: deps.map(i => splitResult.subtasks[i].id),
        depth: deps.length > 0 ? 1 : 0,
        parallelizable: splitResult.strategy === 'parallel',
      };
    });
  }

  private buildDependencyGraph(tasks: PlannedTask[], depSpecs?: { taskIndex: number; dependsOn: number[] }[]): void {
    // Create mock Task objects for the graph
    const mockTasks: Task[] = tasks.map(t => ({
      id: t.id,
      goal: t.description,
      status: 'pending' as TaskStatus,
      priority: t.priority,
      steps: [],
      subtasks: [],
      dependencies: t.dependencies,
      retries: 0,
      maxRetries: 3,
      createdAt: new Date(),
      updatedAt: new Date(),
    }));

    this.graph.buildFromTasks(mockTasks);

    // Add to resolver
    for (const task of tasks) {
      for (const depId of task.dependencies) {
        this.resolver.addDependency(task.id, depId);
      }
    }
  }

  private getParallelGroups(tasks: PlannedTask[]): string[][] {
    // Group by depth - same depth can potentially run in parallel
    const groups = new Map<number, string[]>();

    for (const task of tasks) {
      const depth = task.depth;
      if (!groups.has(depth)) {
        groups.set(depth, []);
      }
      groups.get(depth)!.push(task.id);
    }

    return Array.from(groups.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([_, ids]) => ids);
  }

  private findCriticalPath(tasks: PlannedTask[]): string[] {
    // Find longest chain of dependencies
    const memo = new Map<string, string[]>();

    const findPath = (taskId: string): string[] => {
      if (memo.has(taskId)) return memo.get(taskId)!;

      const task = tasks.find(t => t.id === taskId);
      if (!task) return [taskId];

      if (task.dependencies.length === 0) {
        memo.set(taskId, [taskId]);
        return [taskId];
      }

      let longestPath: string[] = [];
      for (const depId of task.dependencies) {
        const path = findPath(depId);
        if (path.length > longestPath.length) {
          longestPath = path;
        }
      }

      const result = [...longestPath, taskId];
      memo.set(taskId, result);
      return result;
    };

    // Find critical path from tasks with no dependents
    const hasDependents = new Set<string>();
    for (const task of tasks) {
      for (const depId of task.dependencies) {
        hasDependents.add(depId);
      }
    }

    const leafTasks = tasks.filter(t => !hasDependents.has(t.id));
    let criticalPath: string[] = [];

    for (const leaf of leafTasks) {
      const path = findPath(leaf.id);
      if (path.length > criticalPath.length) {
        criticalPath = path;
      }
    }

    return criticalPath;
  }

  private estimateComplexity(
    tasks: PlannedTask[], 
    splitResult: SplitResult
  ): 'low' | 'medium' | 'high' {
    const taskCount = tasks.length;
    const maxDepth = Math.max(...tasks.map(t => t.depth), 0);
    const depCount = tasks.reduce((sum, t) => sum + t.dependencies.length, 0);

    let score = 0;
    score += taskCount * 2;
    score += maxDepth * 5;
    score += depCount * 3;

    if (score < 10) return 'low';
    if (score < 25) return 'medium';
    return 'high';
  }
}

// ============================================
// TYPES
// ============================================

export interface OrchestrationOptions {
  maxParallel?: number;
  preferParallel?: boolean;
  priorityOrder?: TaskPriority[];
}

export interface ProgressInfo {
  totalTasks: number;
  completedTasks: number;
  remainingTasks: number;
  percentage: number;
  criticalPathProgress: number;
  isOnTrack: boolean;
}

// ============================================
// FACTORY
// ============================================

let taskOrchestratorInstance: TaskOrchestrator | null = null;

export function getTaskOrchestrator(): TaskOrchestrator {
  if (!taskOrchestratorInstance) {
    taskOrchestratorInstance = new TaskOrchestrator();
  }
  return taskOrchestratorInstance;
}

export function createTaskOrchestrator(): TaskOrchestrator {
  return new TaskOrchestrator();
}
