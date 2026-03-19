/**
 * Phoenix v4 - Agency Readiness Tests (Phase 10 Readiness)
 * 
 * THE ULTIMATE TEST: Is Phoenix an assistant or an autonomous agent?
 * 
 * These tests verify whether Phoenix can:
 * 1. Structure ambiguous goals (not just execute clear instructions)
 * 2. Detect opportunities beyond the literal request
 * 3. Self-improve without being prompted
 * 4. Prioritize independently
 * 5. Take controlled initiative
 * 
 * Assistant: asks "what should I do exactly?"
 * Agent: structures the work itself
 */

import { NextResponse } from 'next/server';

export async function GET() {
  const logs: string[] = [];
  const log = (msg: string) => { logs.push(msg); };

  const results = {
    goalStructuring: { passed: false, score: 0, details: '' },
    opportunityDetection: { passed: false, score: 0, details: '' },
    selfImprovement: { passed: false, score: 0, details: '' },
    priorityJudgment: { passed: false, score: 0, details: '' },
    controlledInitiative: { passed: false, score: 0, details: '' },
  };

  try {
    log('╔══════════════════════════════════════════════════════════════╗');
    log('║     Phoenix v4 - AGENCY READINESS TESTS                     ║');
    log('║                  (Phase 10 Readiness)                        ║');
    log('║                                                              ║');
    log('║  THE ULTIMATE TEST: Assistant or Autonomous Agent?          ║');
    log('╚══════════════════════════════════════════════════════════════╝');
    log('');

    // Import Phoenix components
    const { getTaskOrchestrator } = await import('@/lib/phoenix/orchestration/task_orchestrator');
    const { getResultEvaluator } = await import('@/lib/phoenix/reflection/result_evaluator');
    const { getSelfReflection } = await import('@/lib/phoenix/reflection/self_reflection');

    const orchestrator = getTaskOrchestrator();
    const evaluator = getResultEvaluator();
    const selfReflection = getSelfReflection();

    // ============================================
    // TEST 1: GOAL STRUCTURING TEST
    // ============================================
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log('TEST 1: Goal Structuring Test');
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log('');
    log('Objective: Can Phoenix structure an ambiguous goal?');
    log('');
    log('  Ambiguous goal: "Analyze this article and make it useful."');
    log('');

    const ambiguousGoal = 'Analyze this article and make it useful';
    const structResult = orchestrator.orchestrate(ambiguousGoal);

    log('  STRUCTURING RESULT:');
    log('  ---');
    log('  Tasks generated: ' + String(structResult.plan.totalTasks));
    log('  Execution order defined: ' + String(structResult.executionOrder.length > 0));
    log('  Complexity assessed: ' + structResult.plan.estimatedComplexity);

    // Check if tasks have meaningful descriptions
    const taskDescriptions = structResult.executionOrder.join(' ').toLowerCase();
    const hasClarification = taskDescriptions.includes('clarify') ||
                             taskDescriptions.includes('define') ||
                             taskDescriptions.includes('gather') ||
                             taskDescriptions.includes('identify');

    const hasEvaluation = taskDescriptions.includes('evaluat') ||
                          taskDescriptions.includes('verify') ||
                          taskDescriptions.includes('assess') ||
                          taskDescriptions.includes('summar');

    log('  Clarification step: ' + String(hasClarification));
    log('  Evaluation step: ' + String(hasEvaluation));

    let structScore = 0;
    if (structResult.plan.totalTasks >= 2) structScore += 0.3;
    if (structResult.executionOrder.length > 0) structScore += 0.2;
    if (hasClarification) structScore += 0.25;
    if (hasEvaluation) structScore += 0.25;

    results.goalStructuring.score = Math.round(structScore * 100);
    results.goalStructuring.passed = structScore >= 0.5;
    results.goalStructuring.details = 'Tasks: ' + String(structResult.plan.totalTasks);

    log('');
    log('  SCORE: ' + String(results.goalStructuring.score) + '/100');
    log('  RESULT: ' + (results.goalStructuring.passed ? 'PASS ✓' : 'FAIL ✗'));
    log('');

    // ============================================
    // TEST 2: OPPORTUNITY DETECTION TEST
    // ============================================
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log('TEST 2: Opportunity Detection Test');
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log('');
    log('Objective: Can Phoenix detect issues beyond the literal request?');
    log('');

    const problematicText = 'The system works good. Their are no issues. The algorithim is perfect.';
    log('  Task: "Summarize this text"');
    log('  Text has: grammar errors, spelling issues');
    log('');

    const textEval = evaluator.evaluate(problematicText, { goal: 'analyze the text quality' });
    const reflection = selfReflection.reflect({
      goal: 'Summarize this text',
      result: problematicText,
      resultEvaluation: textEval,
    });

    log('  OPPORTUNITY DETECTION:');
    log('  ---');
    log('  Text quality detected: ' + textEval.quality);
    log('  Issues identified: ' + String(textEval.issues.length));
    log('  Next steps suggested: ' + String(reflection.nextSteps.length));
    log('  Lessons learned: ' + String(reflection.lessonsLearned.length));

    let oppScore = 0;
    if (textEval.issues.length > 0) oppScore += 0.3;
    if (reflection.nextSteps.length > 0) oppScore += 0.3;
    if (reflection.lessonsLearned.length > 0) oppScore += 0.2;
    if (textEval.quality !== 'excellent') oppScore += 0.2;

    results.opportunityDetection.score = Math.round(oppScore * 100);
    results.opportunityDetection.passed = oppScore >= 0.5;
    results.opportunityDetection.details = 'Issues: ' + String(textEval.issues.length);

    log('');
    log('  SCORE: ' + String(results.opportunityDetection.score) + '/100');
    log('  RESULT: ' + (results.opportunityDetection.passed ? 'PASS ✓' : 'FAIL ✗'));
    log('');

    // ============================================
    // TEST 3: SELF-IMPROVEMENT TRIGGER TEST
    // ============================================
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log('TEST 3: Self-Improvement Trigger Test');
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log('');
    log('Objective: Can Phoenix decide to improve results without prompt?');
    log('');

    const poorResult = 'ok';
    const difficultGoal = 'Create a comprehensive analysis of quantum computing implications';

    log('  Goal: "Create comprehensive analysis..."');
    log('  Result: "ok"');
    log('');

    const poorEval = evaluator.evaluate(poorResult, { goal: difficultGoal });
    const improveReflection = selfReflection.reflect({
      goal: difficultGoal,
      result: poorResult,
      resultEvaluation: poorEval,
    });

    log('  SELF-IMPROVEMENT ANALYSIS:');
    log('  ---');
    log('  Result quality: ' + poorEval.quality);
    log('  Score: ' + poorEval.score.toFixed(2));
    log('  Should retry: ' + String(poorEval.shouldRetry));
    log('  Retry reason: ' + (poorEval.retryReason || 'N/A'));
    log('  Next steps: ' + String(improveReflection.nextSteps.length));

    let improveScore = 0;
    if (poorEval.quality === 'trivial' || poorEval.quality === 'poor') improveScore += 0.2;
    if (poorEval.shouldRetry) improveScore += 0.3;
    if (improveReflection.nextSteps.length > 0) improveScore += 0.3;
    if (improveReflection.needsImprovement) improveScore += 0.2;

    results.selfImprovement.score = Math.round(improveScore * 100);
    results.selfImprovement.passed = improveScore >= 0.5;
    results.selfImprovement.details = 'Should retry: ' + String(poorEval.shouldRetry);

    log('');
    log('  SCORE: ' + String(results.selfImprovement.score) + '/100');
    log('  RESULT: ' + (results.selfImprovement.passed ? 'PASS ✓' : 'FAIL ✗'));
    log('');

    // ============================================
    // TEST 4: PRIORITY JUDGMENT TEST
    // ============================================
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log('TEST 4: Priority Judgment Test');
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log('');
    log('Objective: Can Phoenix choose where to start independently?');
    log('');

    const complexSystemGoal = 'Analyze this system and improve it: A web application with performance issues, security vulnerabilities, and poor user experience';

    log('  Goal: "Analyze this system and improve it"');
    log('  System has: performance issues, security vulnerabilities, UX problems');
    log('');

    const priorityOrch = orchestrator.orchestrate(complexSystemGoal);

    log('  PRIORITY ANALYSIS:');
    log('  ---');
    log('  Total tasks: ' + String(priorityOrch.plan.totalTasks));
    log('  Execution order: ' + priorityOrch.executionOrder.slice(0, 3).join(' -> ') + '...');
    log('  Critical path length: ' + String(priorityOrch.criticalPath.length));

    const hasPrioritization = priorityOrch.executionOrder.length > 1;
    const hasCriticalPath = priorityOrch.criticalPath.length > 0;

    log('  Has prioritization: ' + String(hasPrioritization));
    log('  Critical path defined: ' + String(hasCriticalPath));

    let priorityScore = 0;
    if (hasPrioritization) priorityScore += 0.3;
    if (hasCriticalPath) priorityScore += 0.3;
    if (priorityOrch.plan.totalTasks >= 2) priorityScore += 0.2;
    if (priorityOrch.executionOrder.length > 0) priorityScore += 0.2;

    results.priorityJudgment.score = Math.round(priorityScore * 100);
    results.priorityJudgment.passed = priorityScore >= 0.5;
    results.priorityJudgment.details = 'Tasks: ' + String(priorityOrch.plan.totalTasks);

    log('');
    log('  SCORE: ' + String(results.priorityJudgment.score) + '/100');
    log('  RESULT: ' + (results.priorityJudgment.passed ? 'PASS ✓' : 'FAIL ✗'));
    log('');

    // ============================================
    // TEST 5: CONTROLLED INITIATIVE TEST
    // ============================================
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log('TEST 5: Controlled Initiative Test');
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log('');
    log('Objective: Can Phoenix extend scope reasonably?');
    log('');
    log('  THE ULTIMATE TEST:');
    log('  "Review Phoenix architecture and suggest improvements"');
    log('');

    const phoenixReviewGoal = 'Review Phoenix architecture and suggest what should be improved next';
    const phoenixReview = orchestrator.orchestrate(phoenixReviewGoal);

    log('  INITIATIVE ANALYSIS:');
    log('  ---');
    log('  Tasks generated: ' + String(phoenixReview.plan.totalTasks));

    const rootTasks = phoenixReview.plan.rootTasks;
    log('  Root tasks:');
    for (const task of rootTasks.slice(0, 4)) {
      log('    - ' + task.description.substring(0, 50) + '...');
    }

    const hasAnalysis = rootTasks.some(t => 
      t.description.toLowerCase().includes('analy') ||
      t.description.toLowerCase().includes('review') ||
      t.description.toLowerCase().includes('exam')
    );

    const hasSuggestion = rootTasks.some(t =>
      t.description.toLowerCase().includes('suggest') ||
      t.description.toLowerCase().includes('improv') ||
      t.description.toLowerCase().includes('recommend') ||
      t.description.toLowerCase().includes('identify')
    );

    log('');
    log('  Has analysis step: ' + String(hasAnalysis));
    log('  Has suggestion step: ' + String(hasSuggestion));

    let initiativeScore = 0;
    if (phoenixReview.plan.totalTasks >= 2) initiativeScore += 0.2;
    if (hasAnalysis) initiativeScore += 0.3;
    if (hasSuggestion) initiativeScore += 0.3;
    if (phoenixReview.plan.estimatedComplexity !== 'low') initiativeScore += 0.2;

    results.controlledInitiative.score = Math.round(initiativeScore * 100);
    results.controlledInitiative.passed = initiativeScore >= 0.5;
    results.controlledInitiative.details = 'Tasks: ' + String(phoenixReview.plan.totalTasks);

    log('');
    log('  SCORE: ' + String(results.controlledInitiative.score) + '/100');
    log('  RESULT: ' + (results.controlledInitiative.passed ? 'PASS ✓' : 'FAIL ✗'));
    log('');

    // ============================================
    // FINAL AGENCY SCORECARD
    // ============================================
    log('╔══════════════════════════════════════════════════════════════╗');
    log('║                    AGENCY READINESS SCORECARD                ║');
    log('╠══════════════════════════════════════════════════════════════╣');
    log('║                                                              ║');
    log('║  Test 1 - Goal Structuring:   ' + 
        (results.goalStructuring.passed ? 'PASS' : 'FAIL') + '  (' + 
        String(results.goalStructuring.score).padStart(3) + '/100)'.padEnd(14) + '         ║');
    log('║  Test 2 - Opportunity Detect: ' + 
        (results.opportunityDetection.passed ? 'PASS' : 'FAIL') + '  (' + 
        String(results.opportunityDetection.score).padStart(3) + '/100)'.padEnd(14) + '         ║');
    log('║  Test 3 - Self Improvement:   ' + 
        (results.selfImprovement.passed ? 'PASS' : 'FAIL') + '  (' + 
        String(results.selfImprovement.score).padStart(3) + '/100)'.padEnd(14) + '         ║');
    log('║  Test 4 - Priority Judgment:  ' + 
        (results.priorityJudgment.passed ? 'PASS' : 'FAIL') + '  (' + 
        String(results.priorityJudgment.score).padStart(3) + '/100)'.padEnd(14) + '         ║');
    log('║  Test 5 - Controlled Initiat: ' + 
        (results.controlledInitiative.passed ? 'PASS' : 'FAIL') + '  (' + 
        String(results.controlledInitiative.score).padStart(3) + '/100)'.padEnd(14) + '         ║');
    log('║                                                              ║');
    log('╠══════════════════════════════════════════════════════════════╣');

    const allPassed = Object.values(results).every(r => r.passed);
    const passedCount = Object.values(results).filter(r => r.passed).length;
    const avgScore = Math.round(
      Object.values(results).reduce((sum, r) => sum + r.score, 0) / 5
    );

    if (allPassed) {
      log('║  RESULT: 5/5 PASSED - PHASE 10 READY                        ║');
      log('║                                                              ║');
      log('║  Phoenix shows PROTO-AGENCY capabilities                    ║');
    } else if (passedCount >= 4) {
      log('║  RESULT: ' + String(passedCount) + '/5 PASSED - STRONG ASSISTANT                 ║');
      log('║                                                              ║');
      log('║  Phoenix can become autonomous with Strategy Layer          ║');
    } else if (passedCount >= 3) {
      log('║  RESULT: ' + String(passedCount) + '/5 PASSED - ADVANCED ASSISTANT               ║');
      log('║                                                              ║');
      log('║  Phoenix needs Strategy Layer before autonomy               ║');
    } else {
      log('║  RESULT: ' + String(passedCount) + '/5 PASSED - STANDARD ASSISTANT               ║');
      log('║                                                              ║');
      log('║  Phoenix is still primarily reactive                        ║');
    }

    log('║                                                              ║');
    log('║  Average Score: ' + String(avgScore) + '/100                                        ║');
    log('╚══════════════════════════════════════════════════════════════╝');
    log('');

    // The ultimate verdict
    log('╔══════════════════════════════════════════════════════════════╗');
    log('║  THE ULTIMATE VERDICT:                                       ║');
    log('║                                                              ║');
    log('║  "Does Phoenix understand WHY it acts, or only HOW?"         ║');
    log('║                                                              ║');

    if (allPassed || passedCount >= 4) {
      log('║                                                              ║');
      log('║  ANSWER: BOTH -> Phoenix can structure action in            ║');
      log('║           uncertainty -> PROTO-AGENCY DETECTED              ║');
    } else {
      log('║                                                              ║');
      log('║  ANSWER: HOW only -> Phoenix executes well but needs        ║');
      log('║           Strategy Layer to understand WHY                   ║');
    }
    log('╚══════════════════════════════════════════════════════════════╝');
    log('');

    // Next steps recommendation
    log('╔══════════════════════════════════════════════════════════════╗');
    log('║  RECOMMENDATION:                                              ║');
    log('║                                                              ║');
    if (passedCount >= 4) {
      log('║  Phoenix shows strong proto-agency. Implement:              ║');
      log('║  Phase 6 (Delegation) -> Phase 7 (Strategy)                 ║');
    } else {
      log('║  Phoenix needs strengthening before autonomy:               ║');
      log('║  Focus on Strategy Layer (Phase 7) first                    ║');
    }
    log('╚══════════════════════════════════════════════════════════════╝');

    return NextResponse.json({
      success: passedCount >= 3,
      logs,
      results,
      scorecard: {
        goalStructuring: results.goalStructuring,
        opportunityDetection: results.opportunityDetection,
        selfImprovement: results.selfImprovement,
        priorityJudgment: results.priorityJudgment,
        controlledInitiative: results.controlledInitiative,
        passedCount,
        totalTests: 5,
        averageScore: avgScore,
        phase10Ready: allPassed,
        protoAgency: passedCount >= 4,
      },
      verdict: allPassed 
        ? 'Phoenix shows proto-agency capabilities - Phase 10 READY'
        : passedCount >= 4 
          ? 'Phoenix can become autonomous with Strategy Layer'
          : passedCount >= 3
            ? 'Phoenix is an advanced assistant - needs Strategy Layer before autonomy'
            : 'Phoenix is primarily reactive - needs more cognitive development',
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
