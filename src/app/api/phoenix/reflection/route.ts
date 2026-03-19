/**
 * Phoenix v4 - Reflection Test
 * 
 * OBJECTIVE: Prove Phoenix can evaluate its own work and improve.
 */

import { NextResponse } from 'next/server';

export async function GET() {
  const logs: string[] = [];
  const log = (msg: string) => { logs.push(msg); };

  const results = {
    resultEvaluator: false,
    planEvaluator: false,
    selfReflection: false,
    improvementLoop: false,
    badResultDetection: false,
    improvementSuggestion: false,
    integratedReflection: false,
  };

  try {
    log('=== Phoenix v4 - Reflection Layer Test ===');
    log('');
    log('OBJECTIVE: Prove Phoenix can evaluate its own work');
    log('');

    // Import reflection components
    const { getResultEvaluator } = await import('@/lib/phoenix/reflection/result_evaluator');
    const { getPlanEvaluator } = await import('@/lib/phoenix/reflection/plan_evaluator');
    const { getSelfReflection } = await import('@/lib/phoenix/reflection/self_reflection');
    const { getImprovementLoop } = await import('@/lib/phoenix/reflection/improvement_loop');

    // ============================================
    // TEST 1: Result Evaluator
    // ============================================
    log('TEST 1: Result Evaluator');
    log('---');

    const resultEvaluator = getResultEvaluator();

    // Test excellent result (relevant to goal)
    const excellentResult = resultEvaluator.evaluate(
      'This is a comprehensive analysis of the text. The text discusses important topics. Key findings include: 1) Clear structure, 2) Relevant examples, 3) Actionable recommendations. The analysis demonstrates deep understanding of the text subject matter.',
      { goal: 'analyze the text' }
    );
    log('  Excellent result quality: ' + excellentResult.quality);
    log('  Score: ' + excellentResult.score.toFixed(2));
    log('  Should retry: ' + String(excellentResult.shouldRetry));

    // Test trivial result
    const trivialResult = resultEvaluator.evaluate('ok', { goal: 'analyze this data' });
    log('  Trivial result quality: ' + trivialResult.quality);
    log('  Should retry: ' + String(trivialResult.shouldRetry));
    
    // Pass if excellent OR good (both are acceptable quality) and no retry needed
    // AND trivial results should trigger retry
    results.resultEvaluator = 
      (excellentResult.quality === 'excellent' || excellentResult.quality === 'good') && 
      !excellentResult.shouldRetry &&
      trivialResult.quality === 'trivial' && 
      trivialResult.shouldRetry;

    log('  Result: ' + (results.resultEvaluator ? 'PASS' : 'FAIL'));
    log('');

    // ============================================
    // TEST 2: Plan Evaluator
    // ============================================
    log('TEST 2: Plan Evaluator');
    log('---');

    const planEvaluator = getPlanEvaluator();
    const { getPlanner } = await import('@/lib/phoenix/planning/planner');
    
    // Create a test plan
    const testPlan = getPlanner().plan('analyze this dataset');

    // Evaluate plan
    const planResult = planEvaluator.evaluate(testPlan, { 
      goal: 'analyze this dataset',
      availableTools: ['text_analyze', 'local_llm'],
    });

    log('  Plan quality: ' + planResult.quality);
    log('  Step count: ' + String(planResult.metadata.stepCount));
    log('  Issues: ' + String(planResult.issues.length));

    results.planEvaluator = planResult.quality !== 'invalid';

    log('  Result: ' + (results.planEvaluator ? 'PASS' : 'FAIL'));
    log('');

    // ============================================
    // TEST 3: Self Reflection (with proper context)
    // ============================================
    log('TEST 3: Self Reflection');
    log('---');

    const selfReflection = getSelfReflection();

    // First, create a result evaluation to pass as context
    const testResultEval = resultEvaluator.evaluate('Short result', { goal: 'comprehensive analysis' });

    // Create reflection WITH proper context (resultEvaluation provided)
    const reflectionResult = selfReflection.reflect({
      goal: 'comprehensive analysis',
      task: {
        id: 'test-task',
        goal: 'comprehensive analysis',
        status: 'completed',
        steps: [{ id: 'step-1', description: 'Analyze', status: 'completed', dependencies: [] }],
        subtasks: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      result: 'Short result',
      resultEvaluation: testResultEval, // Provide evaluation context
    });

    log('  Reflections: ' + String(reflectionResult.reflections.length));
    log('  Overall score: ' + reflectionResult.overallScore.toFixed(2));
    log('  Needs improvement: ' + String(reflectionResult.needsImprovement));
    log('  Lessons learned: ' + String(reflectionResult.lessonsLearned.length));

    results.selfReflection = reflectionResult.reflections.length > 0;

    log('  Result: ' + (results.selfReflection ? 'PASS' : 'FAIL'));
    log('');

    // ============================================
    // TEST 4: Improvement Loop
    // ============================================
    log('TEST 4: Improvement Loop');
    log('---');

    const improvementLoop = getImprovementLoop();

    // Test evaluate and improve
    const improveResult = improvementLoop.evaluateAndImprove(
      'create detailed analysis',
      'Basic result that more depth needed'
    );

    log('  Evaluation quality: ' + improveResult.evaluation.quality);
    log('  Needs improvement: ' + String(improveResult.needsImprovement));
    log('  Suggested actions: ' + String(improveResult.suggestedActions.length));

    results.improvementLoop = improveResult.suggestedActions.length > 0;

    log('  Result: ' + (results.improvementLoop ? 'PASS' : 'FAIL'));
    log('');

    // ============================================
    // TEST 5: Bad Result Detection
    // ============================================
    log('TEST 5: Bad Result Detection');
    log('---');

    // Test that Phoenix detects bad results
    const badResultEval = resultEvaluator.evaluate('', { goal: 'analyze complex data' });
    const isBadResult = badResultEval.quality === 'failed' || 
      badResultEval.quality === 'trivial' ||
      badResultEval.quality === 'poor';

    results.badResultDetection = isBadResult && badResultEval.shouldRetry;

    log('  Bad result detected: ' + String(isBadResult));
    log('  Quality: ' + badResultEval.quality);
    log('  Should retry: ' + String(badResultEval.shouldRetry));
    log('  Result: ' + (results.badResultDetection ? 'PASS' : 'FAIL'));
    log('');

    // ============================================
    // TEST 6: Improvement Suggestion
    // ============================================
    log('TEST 6: Improvement Suggestion');
    log('---');

    // Create evaluation for a poor result
    const poorResultEval = resultEvaluator.evaluate('ok done', { goal: 'create comprehensive analysis with detailed insights' });

    // Create reflection WITH both resultEvaluation AND planEvaluation
    const planForReflection = testPlan;
    const planEvalForReflection = planEvaluator.evaluate(planForReflection, {
      goal: 'create comprehensive analysis',
      availableTools: ['text_analyze', 'local_llm'],
    });

    const badAnalysisReflection = selfReflection.reflect({
      goal: 'create comprehensive analysis',
      result: 'ok done',
      resultEvaluation: poorResultEval,
      planEvaluation: planEvalForReflection,
    });

    log('  Lessons learned: ' + String(badAnalysisReflection.lessonsLearned.length));
    log('  Next steps: ' + badAnalysisReflection.nextSteps.slice(0, 2).join(', '));
    log('  Improvement areas: ' + badAnalysisReflection.improvementAreas.slice(0, 2).join(', '));

    results.improvementSuggestion = 
      badAnalysisReflection.lessonsLearned.length > 0 ||
      badAnalysisReflection.nextSteps.length > 0 ||
      badAnalysisReflection.improvementAreas.length > 0;

    log('  Result: ' + (results.improvementSuggestion ? 'PASS' : 'FAIL'));
    log('');

    // ============================================
    // TEST 7: Integrated Reflection (Full Flow)
    // ============================================
    log('TEST 7: Integrated Reflection (Full Flow)');
    log('---');

    // Simulate the full reflection flow:
    // Goal -> Plan -> Execute -> Evaluate -> Reflect -> Improve
    
    const integrationGoal = 'analyze AI trends';
    const integrationPlan = getPlanner().plan(integrationGoal);
    
    // Evaluate plan
    const integrationPlanEval = planEvaluator.evaluate(integrationPlan, {
      goal: integrationGoal,
      availableTools: ['text_analyze', 'local_llm'],
    });
    
    // Simulate execution result (poor)
    const poorExecutionResult = 'AI is trending.';
    const integrationResultEval = resultEvaluator.evaluate(poorExecutionResult, { goal: integrationGoal });
    
    // Full reflection
    const integrationReflection = selfReflection.reflect({
      goal: integrationGoal,
      result: poorExecutionResult,
      resultEvaluation: integrationResultEval,
      planEvaluation: integrationPlanEval,
    });

    log('  Execution quality: ' + integrationResultEval.quality);
    log('  Plan quality: ' + integrationPlanEval.quality);
    log('  Should retry: ' + String(integrationResultEval.shouldRetry));
    log('  Reflection insights: ' + String(integrationReflection.reflections.length));
    log('  Lessons: ' + String(integrationReflection.lessonsLearned.length));
    log('  Next steps: ' + String(integrationReflection.nextSteps.length));

    // Integration passes if the system correctly identifies poor results and suggests improvement
    results.integratedReflection = 
      integrationResultEval.shouldRetry &&
      (integrationReflection.reflections.length > 0 || integrationReflection.improvementAreas.length > 0);

    log('  Result: ' + (results.integratedReflection ? 'PASS' : 'FAIL'));
    log('');

    // ============================================
    // SUMMARY
    // ============================================
    log('========================================');
    const allPassed = Object.values(results).every(r => r);

    if (allPassed) {
      log('[PASS] ALL REFLECTION TESTS PASSED');
      log('Phoenix can evaluate and improve its own work!');
    } else {
      log('[FAIL] SOME TESTS FAILED');
      Object.entries(results).forEach(([name, passed]) => {
        log('  ' + name + ': ' + (passed ? 'PASS' : 'FAIL'));
      });
    }
    log('========================================');

    return NextResponse.json({
      success: allPassed,
      logs,
      tests: results,
      summary: {
        canEvaluateResults: results.resultEvaluator,
        canEvaluatePlans: results.planEvaluator,
        canReflect: results.selfReflection,
        canImprove: results.improvementLoop,
        detectsBadResults: results.badResultDetection,
        suggestsImprovements: results.improvementSuggestion,
        hasIntegratedReflection: results.integratedReflection,
      },
    });

  } catch (error) {
    log('');
    log('[ERROR] ' + (error instanceof Error ? error.message : 'Unknown error'));

    return NextResponse.json({
      success: false,
      logs,
      error: error instanceof Error ? error.message : 'Unknown error',
      tests: results,
    }, { status: 500 });
  }
}
