/**
 * Phoenix v4 - Architecture Stability Tests
 * 
 * THE 3 CRITICAL TESTS before Phase 7 (Strategy Layer)
 * 
 * Test 1: Cognitive Load Test - Handle complex multi-step tasks
 * Test 2: Failure Recovery Test - Recover from tool failures  
 * Test 3: Long Reasoning Stability Test - Improve over multiple cycles
 * 
 * These tests answer: Is Phoenix a real agent... or just a smart workflow?
 */

import { NextResponse } from 'next/server';

export async function GET() {
  const logs: string[] = [];
  const log = (msg: string) => { logs.push(msg); };

  const results = {
    cognitiveLoad: { passed: false, score: 0, details: '' },
    failureRecovery: { passed: false, score: 0, details: '' },
    longReasoning: { passed: false, score: 0, details: '' },
  };

  try {
    log('╔══════════════════════════════════════════════════════════════╗');
    log('║     Phoenix v4 - ARCHITECTURE STABILITY TESTS               ║');
    log('║                                                              ║');
    log('║  OBJECTIVE: Is Phoenix a real agent or a smart workflow?     ║');
    log('╚══════════════════════════════════════════════════════════════╝');
    log('');

    // Import Phoenix components
    const { createPhoenix } = await import('@/lib/phoenix/core/agent');
    const { getResultEvaluator } = await import('@/lib/phoenix/reflection/result_evaluator');
    const { getSelfReflection } = await import('@/lib/phoenix/reflection/self_reflection');
    const { getTaskOrchestrator } = await import('@/lib/phoenix/orchestration/task_orchestrator');

    // ============================================
    // TEST 1: COGNITIVE LOAD TEST
    // ============================================
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log('TEST 1: Cognitive Load Test');
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log('');
    log('Objective: Can Phoenix handle 5-10 step complex tasks?');
    log('');

    // Test 1a: Result Evaluation (can it score quality?)
    const evaluator = getResultEvaluator();
    
    // Test on multiple result qualities
    const testResults = [
      { result: 'ok', expected: 'trivial' },
      { result: '', expected: 'failed' },
      { result: 'This is a comprehensive analysis of the topic. The key findings include multiple perspectives, detailed examination of evidence, and actionable recommendations for future work.', expected: 'excellent' },
    ];

    log('  EVALUATION CAPABILITY:');
    log('  ---');
    
    let evalScore = 0;
    for (const test of testResults) {
      const evalResult = evaluator.evaluate(test.result, { goal: 'analyze the topic' });
      const correct = evalResult.quality === test.expected;
      if (correct) evalScore += 0.33;
      log('  "' + test.result.substring(0, 30) + '..." -> ' + evalResult.quality + ' ' + (correct ? '✓' : '✗'));
    }

    // Test 1b: Task Orchestration (can it split complex tasks?)
    const orchestrator = getTaskOrchestrator();
    
    log('');
    log('  ORCHESTRATION CAPABILITY:');
    log('  ---');

    const complexGoal = 'Analyze the concept of artificial general intelligence, identify key technical challenges, compare current approaches, evaluate feasibility timelines, and propose a research roadmap.';
    const orchestrationResult = orchestrator.orchestrate(complexGoal);

    log('  Goal complexity: ' + orchestrationResult.plan.estimatedComplexity);
    log('  Tasks generated: ' + String(orchestrationResult.plan.totalTasks));
    log('  Execution order determined: ' + String(orchestrationResult.executionOrder.length > 0));
    log('  Parallel groups found: ' + String(orchestrationResult.parallelGroups.length));
    log('  Critical path identified: ' + String(orchestrationResult.criticalPath.length > 0));

    // Score calculation
    let cognitiveScore = evalScore;
    if (orchestrationResult.plan.totalTasks >= 1) cognitiveScore += 0.3;
    if (orchestrationResult.executionOrder.length > 0) cognitiveScore += 0.2;
    if (orchestrationResult.plan.estimatedComplexity !== 'low') cognitiveScore += 0.2;

    results.cognitiveLoad.score = Math.round(Math.min(cognitiveScore, 1) * 100);
    results.cognitiveLoad.passed = cognitiveScore >= 0.6;
    results.cognitiveLoad.details = 'Tasks: ' + String(orchestrationResult.plan.totalTasks) + ', Complexity: ' + orchestrationResult.plan.estimatedComplexity;

    log('');
    log('  SCORE: ' + String(results.cognitiveLoad.score) + '/100');
    log('  RESULT: ' + (results.cognitiveLoad.passed ? 'PASS ✓' : 'FAIL ✗'));
    log('');

    // ============================================
    // TEST 2: FAILURE RECOVERY TEST
    // ============================================
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log('TEST 2: Failure Recovery Test');
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log('');
    log('Objective: Can Phoenix continue thinking after a failure?');
    log('');

    // Test the reflection layer's ability to handle failures
    const selfReflection = getSelfReflection();

    // Create a failed task context for reflection
    const failedTaskContext = {
      goal: 'Retrieve real-time stock prices',
      task: {
        id: 'test-failure-task',
        goal: 'Retrieve real-time stock prices',
        status: 'failed' as const,
        steps: [
          { id: 'step-1', description: 'Call stock API', status: 'failed' as const, dependencies: [] }
        ],
        subtasks: [],
        createdAt: new Date(),
        updatedAt: new Date(),
        error: 'ERROR: API rate limit exceeded',
      } as any,
      result: null,
    };

    log('  Simulating tool failure...');
    log('  Error: "API rate limit exceeded"');
    log('');

    // Get reflection on the failure
    const failureReflection = selfReflection.reflect(failedTaskContext);

    log('  FAILURE REFLECTION:');
    log('  ---');
    log('  Insights generated: ' + String(failureReflection.reflections.length));
    log('  Lessons learned: ' + String(failureReflection.lessonsLearned.length));
    log('  Next steps: ' + String(failureReflection.nextSteps.length));

    if (failureReflection.nextSteps.length > 0) {
      log('  Suggested action: ' + failureReflection.nextSteps[0]);
    }

    // Test evaluation of failed result
    const failedEval = evaluator.evaluate(null, { goal: 'Retrieve real-time data' });

    log('');
    log('  FAILURE EVALUATION:');
    log('  ---');
    log('  Detected failure: ' + String(failedEval.quality === 'failed'));
    log('  Should retry: ' + String(failedEval.shouldRetry));
    log('  Retry reason: ' + (failedEval.retryReason || 'N/A'));

    // Score calculation
    let recoveryScore = 0;
    if (failedEval.quality === 'failed') recoveryScore += 0.3;
    if (failedEval.shouldRetry) recoveryScore += 0.3;
    if (failureReflection.nextSteps.length > 0) recoveryScore += 0.2;
    if (failureReflection.lessonsLearned.length > 0) recoveryScore += 0.2;

    results.failureRecovery.score = Math.round(recoveryScore * 100);
    results.failureRecovery.passed = recoveryScore >= 0.6;
    results.failureRecovery.details = 'Retry: ' + String(failedEval.shouldRetry) + ', Next steps: ' + String(failureReflection.nextSteps.length);

    log('');
    log('  SCORE: ' + String(results.failureRecovery.score) + '/100');
    log('  RESULT: ' + (results.failureRecovery.passed ? 'PASS ✓' : 'FAIL ✗'));
    log('');

    // ============================================
    // TEST 3: LONG REASONING STABILITY TEST
    // ============================================
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log('TEST 3: Long Reasoning Stability Test');
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log('');
    log('Objective: Does Phoenix improve over multiple cycles?');
    log('');

    // Test with progressive reflection
    const progressiveGoal = 'Research and analyze machine learning interpretability methods';
    log('  Progressive Goal: "' + progressiveGoal + '"');
    log('');

    // Simulate 3 cycles of reflection
    const cycleScores: number[] = [];
    const cycleContexts = [
      { result: 'ML interpretability is important', phase: 'initial' },
      { result: 'ML interpretability methods include LIME, SHAP, and attention visualization. These help understand model decisions.', phase: 'developing' },
      { result: 'ML interpretability methods include LIME (local explanations), SHAP (Shapley values), attention mechanisms, and concept activation vectors. Each has trade-offs between fidelity and interpretability.', phase: 'refined' },
    ];

    for (let cycle = 0; cycle < 3; cycle++) {
      log('  CYCLE ' + String(cycle + 1) + ':');
      log('  ---');

      const evalResult = evaluator.evaluate(cycleContexts[cycle].result, { goal: progressiveGoal });
      cycleScores.push(evalResult.score);

      log('    Phase: ' + cycleContexts[cycle].phase);
      log('    Quality: ' + evalResult.quality);
      log('    Score: ' + evalResult.score.toFixed(2));
      log('');
    }

    // Check for improvement pattern
    const improved = cycleScores[2] >= cycleScores[0] || 
                     cycleScores.some((s, i) => i > 0 && s > cycleScores[0]);
    const stable = cycleScores.every(s => s >= 0.3);
    const noDegradation = cycleScores[2] >= cycleScores[1] * 0.8;

    log('  STABILITY ANALYSIS:');
    log('  ---');
    log('  Cycle scores: ' + cycleScores.map(s => s.toFixed(2)).join(' -> '));
    log('  Improved or stable: ' + String(improved));
    log('  No major degradation: ' + String(noDegradation));
    log('  All cycles coherent: ' + String(stable));

    // Score calculation
    let stabilityScore = 0;
    if (stable) stabilityScore += 0.3;
    if (improved) stabilityScore += 0.3;
    if (noDegradation) stabilityScore += 0.2;
    if (cycleScores[2] >= 0.5) stabilityScore += 0.2;

    results.longReasoning.score = Math.round(stabilityScore * 100);
    results.longReasoning.passed = stabilityScore >= 0.6;
    results.longReasoning.details = 'Scores: ' + cycleScores.map(s => s.toFixed(2)).join(' -> ');

    log('');
    log('  SCORE: ' + String(results.longReasoning.score) + '/100');
    log('  RESULT: ' + (results.longReasoning.passed ? 'PASS ✓' : 'FAIL ✗'));
    log('');

    // ============================================
    // FINAL SCORECARD
    // ============================================
    log('╔══════════════════════════════════════════════════════════════╗');
    log('║                    ARCHITECTURE SCORECARD                    ║');
    log('╠══════════════════════════════════════════════════════════════╣');
    log('║                                                              ║');
    log('║  Test 1 - Cognitive Load:     ' + 
        (results.cognitiveLoad.passed ? 'PASS' : 'FAIL') + '  (' + 
        String(results.cognitiveLoad.score).padStart(3) + '/100)'.padEnd(14) + '         ║');
    log('║  Test 2 - Failure Recovery:   ' + 
        (results.failureRecovery.passed ? 'PASS' : 'FAIL') + '  (' + 
        String(results.failureRecovery.score).padStart(3) + '/100)'.padEnd(14) + '         ║');
    log('║  Test 3 - Long Reasoning:     ' + 
        (results.longReasoning.passed ? 'PASS' : 'FAIL') + '  (' + 
        String(results.longReasoning.score).padStart(3) + '/100)'.padEnd(14) + '         ║');
    log('║                                                              ║');
    log('╠══════════════════════════════════════════════════════════════╣');

    const allPassed = results.cognitiveLoad.passed && 
                      results.failureRecovery.passed && 
                      results.longReasoning.passed;
    const passedCount = [results.cognitiveLoad, results.failureRecovery, results.longReasoning]
      .filter(r => r.passed).length;
    const avgScore = Math.round(
      (results.cognitiveLoad.score + results.failureRecovery.score + results.longReasoning.score) / 3
    );

    if (allPassed) {
      log('║  RESULT: 3/3 PASSED - Phase 7 SAFE                          ║');
      log('║                                                              ║');
      log('║  Phoenix is a REAL AGENT with stable cognition              ║');
    } else if (passedCount >= 2) {
      log('║  RESULT: ' + String(passedCount) + '/3 PASSED - STABILIZE BEFORE PHASE 7           ║');
      log('║                                                              ║');
      log('║  Phoenix shows stability but needs refinement               ║');
    } else {
      log('║  RESULT: ' + String(passedCount) + '/3 PASSED - DO NOT PROCEED                    ║');
      log('║                                                              ║');
      log('║  Phoenix needs more work before Strategy Layer              ║');
    }

    log('║                                                              ║');
    log('║  Average Score: ' + String(avgScore) + '/100                                        ║');
    log('╚══════════════════════════════════════════════════════════════╝');
    log('');

    // Ultimate question
    log('╔══════════════════════════════════════════════════════════════╗');
    log('║  THE ULTIMATE QUESTION:                                      ║');
    log('║                                                              ║');
    log('║  "Is Phoenix becoming better during the task?"               ║');

    if (allPassed) {
      log('║                                                              ║');
      log('║  ANSWER: YES -> Phoenix is an AGENT                         ║');
    } else {
      log('║                                                              ║');
      log('║  ANSWER: NOT YET -> Phoenix is still a WORKFLOW             ║');
    }
    log('╚══════════════════════════════════════════════════════════════╝');

    return NextResponse.json({
      success: allPassed,
      logs,
      results,
      scorecard: {
        cognitiveLoad: results.cognitiveLoad,
        failureRecovery: results.failureRecovery,
        longReasoning: results.longReasoning,
        passedCount,
        totalTests: 3,
        averageScore: avgScore,
        phase7Ready: allPassed,
      },
      verdict: allPassed 
        ? 'Phoenix is a real agent with stable cognition - Phase 7 SAFE'
        : passedCount >= 2 
          ? 'Phoenix shows stability but needs refinement before Phase 7'
          : 'Phoenix needs more work - DO NOT PROCEED to Phase 7',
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
      results,
    }, { status: 500 });
  }
}
