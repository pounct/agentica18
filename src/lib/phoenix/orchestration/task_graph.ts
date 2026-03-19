/**
 * Phoenix v4 - Task Graph
 * 
 * SIMPLE task dependency graph for task intelligence.
 * 
 * NOT: distributed scheduler, parallel engine, worker pools
 * JUST: dependency tracking and execution order
 */

import type { Task, TaskStatus } from '../types';

// ============================================
// TASK NODE (Graph representation)
// ============================================

export interface TaskNode {
  id: string;
  task: Task;
  dependencies: Set<string>;  // Tasks that must complete first
  dependents: Set<string>;    // Tasks that depend on this one
  depth: number;              // How deep in the dependency tree
  parallelizable: boolean;    // Can run with siblings
}

// ============================================
// TASK GRAPH
// ============================================

export class TaskGraph {
  private nodes: Map<string, TaskNode> = new Map();
  private rootNodes: Set<string> = new Set();

  // ============================================
  // BUILD GRAPH
  // ============================================

  buildFromTasks(tasks: Task[]): void {
    this.nodes.clear();
    this.rootNodes.clear();

    // Create all nodes first
    for (const task of tasks) {
      this.addNode(task);
    }

    // Build dependency relationships
    for (const task of tasks) {
      for (const depId of task.dependencies) {
        this.addDependency(task.id, depId);
      }
    }

    // Calculate depths
    this.calculateDepths();

    // Identify root nodes (no dependencies)
    for (const [id, node] of this.nodes) {
      if (node.dependencies.size === 0) {
        this.rootNodes.add(id);
      }
    }
  }

  addNode(task: Task): TaskNode {
    let node = this.nodes.get(task.id);
    
    if (!node) {
      node = {
        id: task.id,
        task,
        dependencies: new Set(),
        dependents: new Set(),
        depth: 0,
        parallelizable: true,
      };
      this.nodes.set(task.id, node);
    } else {
      node.task = task;
    }

    return node;
  }

  addDependency(taskId: string, dependsOnId: string): boolean {
    const taskNode = this.nodes.get(taskId);
    const dependsOnNode = this.nodes.get(dependsOnId);

    if (!taskNode || !dependsOnNode) return false;

    // Check for circular dependency
    if (this.wouldCreateCycle(taskId, dependsOnId)) {
      return false;
    }

    taskNode.dependencies.add(dependsOnId);
    dependsOnNode.dependents.add(taskId);
    
    return true;
  }

  // ============================================
  // GRAPH QUERIES
  // ============================================

  getNode(taskId: string): TaskNode | undefined {
    return this.nodes.get(taskId);
  }

  getRootNodes(): TaskNode[] {
    return Array.from(this.rootNodes)
      .map(id => this.nodes.get(id))
      .filter((n): n is TaskNode => n !== undefined);
  }

  getReadyTasks(completedIds: Set<string>): TaskNode[] {
    const ready: TaskNode[] = [];

    for (const [id, node] of this.nodes) {
      // Skip already completed
      if (completedIds.has(id)) continue;

      // Skip if already running
      if (node.task.status === 'running') continue;

      // Check if all dependencies are completed
      const allDepsComplete = Array.from(node.dependencies).every(
        depId => completedIds.has(depId)
      );

      if (allDepsComplete) {
        ready.push(node);
      }
    }

    return ready;
  }

  getExecutionOrder(): string[] {
    // Topological sort with depth consideration
    const order: string[] = [];
    const visited = new Set<string>();
    const visiting = new Set<string>();

    const visit = (nodeId: string): boolean => {
      if (visited.has(nodeId)) return true;
      if (visiting.has(nodeId)) return false; // Cycle detected

      visiting.add(nodeId);

      const node = this.nodes.get(nodeId);
      if (node) {
        // Visit dependencies first
        for (const depId of node.dependencies) {
          if (!visit(depId)) return false;
        }
        order.push(nodeId);
      }

      visiting.delete(nodeId);
      visited.add(nodeId);
      return true;
    };

    // Visit all nodes
    for (const nodeId of this.nodes.keys()) {
      if (!visited.has(nodeId)) {
        visit(nodeId);
      }
    }

    return order;
  }

  getParallelGroups(): string[][] {
    // Group tasks by depth level (same depth can run in parallel)
    const groups: Map<number, string[]> = new Map();

    for (const [id, node] of this.nodes) {
      const depth = node.depth;
      if (!groups.has(depth)) {
        groups.set(depth, []);
      }
      groups.get(depth)!.push(id);
    }

    // Sort groups by depth and return
    return Array.from(groups.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([_, ids]) => ids);
  }

  getCriticalPath(): string[] {
    // Find longest dependency chain
    let longestPath: string[] = [];

    for (const nodeId of this.rootNodes) {
      const path = this.findLongestPath(nodeId);
      if (path.length > longestPath.length) {
        longestPath = path;
      }
    }

    return longestPath;
  }

  // ============================================
  // GRAPH ANALYSIS
  // ============================================

  getStats(): TaskGraphStats {
    let totalDependencies = 0;
    let maxDepth = 0;
    let leaves = 0;
    let branches = 0;

    for (const node of this.nodes.values()) {
      totalDependencies += node.dependencies.size;
      maxDepth = Math.max(maxDepth, node.depth);

      if (node.dependents.size === 0) leaves++;
      if (node.dependents.size > 1) branches++;
    }

    return {
      totalTasks: this.nodes.size,
      totalDependencies,
      rootTasks: this.rootNodes.size,
      maxDepth,
      leaves,
      branches,
      criticalPathLength: this.getCriticalPath().length,
    };
  }

  detectBottlenecks(): string[] {
    // Tasks that block many others
    const bottlenecks: string[] = [];

    for (const [id, node] of this.nodes) {
      if (node.dependents.size > 2) {
        bottlenecks.push(id);
      }
    }

    return bottlenecks;
  }

  // ============================================
  // PRIVATE HELPERS
  // ============================================

  private wouldCreateCycle(taskId: string, dependsOnId: string): boolean {
    // Check if dependsOnId already depends on taskId (would create cycle)
    const visited = new Set<string>();
    const check = (currentId: string): boolean => {
      if (currentId === taskId) return true;
      if (visited.has(currentId)) return false;
      visited.add(currentId);

      const node = this.nodes.get(currentId);
      if (node) {
        for (const depId of node.dependencies) {
          if (check(depId)) return true;
        }
      }
      return false;
    };

    return check(dependsOnId);
  }

  private calculateDepths(): void {
    const calculate = (nodeId: string, depth: number): void => {
      const node = this.nodes.get(nodeId);
      if (!node) return;

      node.depth = Math.max(node.depth, depth);

      for (const depId of node.dependencies) {
        calculate(depId, depth + 1);
      }
    };

    for (const nodeId of this.nodes.keys()) {
      calculate(nodeId, 0);
    }

    // Invert depths (roots should be 0)
    const maxDepth = Math.max(...Array.from(this.nodes.values()).map(n => n.depth));
    for (const node of this.nodes.values()) {
      node.depth = maxDepth - node.depth;
    }
  }

  private findLongestPath(nodeId: string): string[] {
    const node = this.nodes.get(nodeId);
    if (!node || node.dependents.size === 0) {
      return [nodeId];
    }

    let longestPath: string[] = [];
    for (const depId of node.dependents) {
      const path = this.findLongestPath(depId);
      if (path.length > longestPath.length) {
        longestPath = path;
      }
    }

    return [nodeId, ...longestPath];
  }
}

// ============================================
// TYPES
// ============================================

export interface TaskGraphStats {
  totalTasks: number;
  totalDependencies: number;
  rootTasks: number;
  maxDepth: number;
  leaves: number;
  branches: number;
  criticalPathLength: number;
}

// ============================================
// FACTORY
// ============================================

let taskGraphInstance: TaskGraph | null = null;

export function getTaskGraph(): TaskGraph {
  if (!taskGraphInstance) {
    taskGraphInstance = new TaskGraph();
  }
  return taskGraphInstance;
}

export function createTaskGraph(): TaskGraph {
  return new TaskGraph();
}
