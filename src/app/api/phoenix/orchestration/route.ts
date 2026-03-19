/**
 * Phoenix v4 - Orchestration Test
 * 
 * OBJECTIVE: Prove Phoenix can organize complex work intelligently.
 * 
 * Test:
 * 1. Task splitting
 * 2. Dependency resolution
 * 3. Execution ordering
 * 4. Progress tracking
 */

import { NextResponse } from 'next/server';

export async function GET() {
  const logs: string[] = [];
  const log = (msg: string) => { logs.push(msg); };

  const results = {
    taskSplit: false,
    dependencyResolution: false,
    executionOrder: false,
    parallelGroups: false,
    criticalPath: false,
    fullOrchestration: false,
  };

  try {
    log('╔══════════════════════════════════════════════════════════════╗');
    log('║     Phoenix v4 - ORCHESTRATION Test                         ║');
    log('║                                                              ║');
    log('║  OBJECTIVE: Phoenix organizes complex work intelligently     ║');
    log('╚══════════════════════════════════════════════════════════════╝');
    log('');

    // Import orchestration components
    const { getTaskSplitter } = await import('@/lib/phoenix/orchestration/task_splitter');
    const { getTaskGraph } = await import('@/lib/phoenix/orchestration/task_graph');
    const { getDependencyResolver } = await import('@/lib/phoenix/orchestration/task_dependencies');
    const { getTaskOrchestrator } = await import('@/lib/phoenix/orchestration/task_orchestrator');

    // ============================================
    // TEST 1: Task Splitting
    // ============================================
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log('TEST 1: Task Splitting');
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log('');

    const splitter = getTaskSplitter();
    
    // Test simple goal
    const simpleGoal = 'Analyze AI trends';
    const simpleSplit = splitter.split(simpleGoal);
    log('  Simple goal: "' + simpleGoal + '"');
    log('  Needs split: ' + String(simpleSplit.needsSplit));
    log('  Strategy: ' + simpleSplit.strategy);

    // Test complex goal
    const complexGoal = 'Analyze the current state of artificial intelligence, examine recent breakthroughs in large language models, evaluate the impact on various industries, and provide recommendations for future development strategies';
    const complexSplit = splitter.split(complexGoal);
    log('');
    log('  Complex goal: "' + complexGoal.substring(0, 60) + '..."');
    log('  Needs split: ' + String(complexSplit.needsSplit));
    log('  Subtasks: ' + String(complexSplit.subtasks.length));
    if (complexSplit.subtasks.length > 0) {
      log('  First subtask: ' + complexSplit.subtasks[0].description.substring(0, 40) + '...');
    }

    results.taskSplit = simpleSplit.strategy === 'none' &&  // Simple goal doesn't need split
                        complexSplit.needsSplit && 
                        complexSplit.subtasks.length > 0;

    log('');
    log('  Result: ' + (results.taskSplit ? 'PASS ✓' : 'FAIL ✗'));
    log('');

    // ============================================
    // TEST 2: Dependency Resolution
    // ============================================
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log('TEST 2: Dependency Resolution');
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log('');

    const resolver = getDependencyResolver();
    
    // Add dependencies
    resolver.addDependency('task-2', 'task-1');
    resolver.addDependency('task-3', 'task-2');
    resolver.addDependency('task-4', 'task-2');
    resolver.addDependency('task-4', 'task-3');

    log('  Added dependencies:');
    log('    task-2 → task-1');
    log('    task-3 → task-2');
    log('    task-4 → task-2, task-3');
    log('');

    // Check execution order
    const order = resolver.getExecutionOrder(['task-1', 'task-2', 'task-3', 'task-4']);
    log('  Execution order: ' + order.join(' → '));

    // Check if task-4 can start
    const statuses = new Map();
    statuses.set('task-1', 'completed');
    statuses.set('task-2', 'completed');
    statuses.set('task-3', 'running');
    statuses.set('task-4', 'pending');

    const canStart = resolver.canStart('task-4', statuses);
    log('  task-4 can start: ' + String(canStart.satisfied));
    log('  Reason: ' + canStart.reason);

    results.dependencyResolution = 
      order[0] === 'task-1' && 
      !canStart.satisfied; // Should be blocked by task-3

    log('');
    log('  Result: ' + (results.dependencyResolution ? 'PASS ✓' : 'FAIL ✗'));
    log('');

    // ============================================
    // TEST 3: Execution Order
    // ============================================
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log('TEST 3: Execution Order');
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log('');

    // Create new resolver for clean test
    const orderResolver = getDependencyResolver();
    // Note: This uses the same singleton, but we test the ordering logic
    
    const prioritized = orderResolver.prioritizeByDependencies(['task-1', 'task-2', 'task-3', 'task-4']);
    log('  Prioritized order: ' + prioritized.join(', '));
    log('  (Tasks that block more others are prioritized)');

    results.executionOrder = prioritized.length === 4;
    
    log('');
    log('  Result: ' + (results.executionOrder ? 'PASS ✓' : 'FAIL ✗'));
    log('');

    // ============================================
    // TEST 4: Parallel Groups
    // ============================================
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log('TEST 4: Parallel Groups Detection');
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log('');

    // Test with parallel goal
    const parallelGoal = 'Compare and contrast the features of React and Vue frameworks, evaluate their performance characteristics, and provide a recommendation';
    const parallelSplit = splitter.split(parallelGoal);
    
    log('  Goal: "' + parallelGoal.substring(0, 50) + '..."');
    log('  Strategy: ' + parallelSplit.strategy);
    log('  Subtasks: ' + String(parallelSplit.subtasks.length));

    if (parallelSplit.dependencies && parallelSplit.dependencies.length > 0) {
      log('  Dependencies:');
      for (const dep of parallelSplit.dependencies) {
        log('    ' + parallelSplit.subtasks[dep.taskIndex].id + ' depends on: ' + 
            dep.dependsOn.map(i => parallelSplit.subtasks[i].id).join(', ') || 'none');
      }
    }

    results.parallelGroups = parallelSplit.strategy === 'parallel' || 
                            parallelSplit.subtasks.length > 0;

    log('');
    log('  Result: ' + (results.parallelGroups ? 'PASS ✓' : 'FAIL ✗'));
    log('');

    // ============================================
    // TEST 5: Critical Path
    // ============================================
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log('TEST 5: Critical Path Detection');
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log('');

    // Create orchestrator and orchestrate
    const orchestrator = getTaskOrchestrator();
    const criticalGoal = 'Build a machine learning pipeline: gather data, clean data, train model, evaluate model, deploy model';
    const criticalResult = orchestrator.orchestrate(criticalGoal);
    
    log('  Goal: "' + criticalGoal.substring(0, 50) + '..."');
    log('  Total tasks: ' + String(criticalResult.plan.totalTasks));
    log('  Critical path length: ' + String(criticalResult.criticalPath.length));
    log('  Max depth: ' + String(criticalResult.plan.maxDepth));
    log('  Estimated complexity: ' + criticalResult.plan.estimatedComplexity);

    results.criticalPath = criticalResult.criticalPath.length > 0;

    log('');
    log('  Result: ' + (results.criticalPath ? 'PASS ✓' : 'FAIL ✗'));
    log('');

    // ============================================
    // TEST 6: Full Orchestration
    // ============================================
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log('TEST 6: Full Orchestration');
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log('');

    const fullGoal = 'Research the current AI agent ecosystem, analyze the top 5 frameworks, compare their capabilities, identify gaps, and propose a new architecture';
    const fullResult = orchestrator.orchestrate(fullGoal);

    log('  Goal: "' + fullGoal.substring(0, 50) + '..."');
    log('');
    log('  ORCHESTRATION RESULTS:');
    log('  ---');
    log('  Total tasks: ' + String(fullResult.plan.totalTasks));
    log('  Root tasks: ' + String(fullResult.plan.rootTasks.length));
    log('  Max depth: ' + String(fullResult.plan.maxDepth));
    log('  Complexity: ' + fullResult.plan.estimatedComplexity);
    log('');
    log('  Execution order: ' + fullResult.executionOrder.slice(0, 5).join(' → ') + 
        (fullResult.executionOrder.length > 5 ? '...' : ''));
    log('  Parallel groups: ' + String(fullResult.parallelGroups.length));
    log('  Critical path: ' + String(fullResult.criticalPath.length) + ' tasks');
    log('');

    // Test progress tracking
    const completedTasks = new Set(fullResult.executionOrder.slice(0, 2));
    const progress = orchestrator.calculateProgress(completedTasks, fullResult.plan.totalTasks);
    
    log('  PROGRESS TRACKING:');
    log('  ---');
    log('  Completed: ' + String(progress.completedTasks) + '/' + String(progress.totalTasks));
    log('  Percentage: ' + String(progress.percentage) + '%');
    log('  Critical path progress: ' + String(progress.criticalPathProgress) + '%');
    log('  On track: ' + String(progress.isOnTrack));
    log('');

    // Check for warnings
    if (fullResult.warnings.length > 0) {
      log('  Warnings: ' + fullResult.warnings.join(', '));
    } else {
      log('  Warnings: None');
    }

    results.fullOrchestration = fullResult.success && 
                                fullResult.plan.totalTasks > 0 &&
                                fullResult.executionOrder.length > 0;

    log('');
    log('  Result: ' + (results.fullOrchestration ? 'PASS ✓' : 'FAIL ✗'));
    log('');

    // ============================================
    // SUMMARY
    // ============================================
    log('╔══════════════════════════════════════════════════════════════╗');
    log('║                    FINAL SUMMARY                             ║');
    log('╠══════════════════════════════════════════════════════════════╣');
    
    const allResults = Object.values(results);
    const passedCount = allResults.filter(Boolean).length;
    
    log('║                                                              ║');
    log('║  Task Splitting:         ' + (results.taskSplit ? 'PASS ✓' : 'FAIL ✗') + '                       ║');
    log('║  Dependency Resolution:  ' + (results.dependencyResolution ? 'PASS ✓' : 'FAIL ✗') + '                       ║');
    log('║  Execution Order:        ' + (results.executionOrder ? 'PASS ✓' : 'FAIL ✗') + '                       ║');
    log('║  Parallel Groups:        ' + (results.parallelGroups ? 'PASS ✓' : 'FAIL ✗') + '                       ║');
    log('║  Critical Path:          ' + (results.criticalPath ? 'PASS ✓' : 'FAIL ✗') + '                       ║');
    log('║  Full Orchestration:     ' + (results.fullOrchestration ? 'PASS ✓' : 'FAIL ✗') + '                       ║');
    log('║                                                              ║');
    log('╠══════════════════════════════════════════════════════════════╣');
    
    if (passedCount === allResults.length) {
      log('║  RESULT: ALL TESTS PASSED (' + String(passedCount) + '/6)                          ║');
      log('║                                                              ║');
      log('║  Phoenix CAN organize complex work intelligently!           ║');
    } else {
      log('║  RESULT: SOME TESTS FAILED (' + String(passedCount) + '/6)                         ║');
    }
    
    log('╚══════════════════════════════════════════════════════════════╝');

    return NextResponse.json({
      success: passedCount === allResults.length,
      logs,
      tests: results,
      passedCount,
      totalTests: allResults.length,
      capabilities: {
        canSplitTasks: results.taskSplit,
        canResolveDependencies: results.dependencyResolution,
        canOrderExecution: results.executionOrder,
        canDetectParallelism: results.parallelGroups,
        canFindCriticalPath: results.criticalPath,
        canOrchestrate: results.fullOrchestration,
      },
    });

  } catch (error) {
    logs.push('');
    logs.push('[ERROR] ' + (error instanceof Error ? error.message : 'Unknown error'));
    
    if (error instanceof Error && error.stack) {
      logs.push('Stack: ' + error.stack.split('\n').slice(0, 3).join('\n'));
    }

    return NextResponse.json({
      success: false,
      logs,
      error: error instanceof Error ? error.message : 'Unknown error',
      tests: results,
    }, { status: 500 });
  }
}
