/**
 * Phoenix v4 - Strategy Validation Tests
 * 
 * The 4 CRITICAL tests that verify if Phase 7 is truly robust.
 * 
 * Test 1: Behaviour Difference
 * Test 2: Selector Stability
 * Test 3: Confidence Sanity  
 * Test 4: Strategy Change Detection
 */

import { NextResponse } from 'next/server';
import { 
  getStrategySelector, 
  registerBuiltinStrategies,
  type StrategyName,
} from '@/lib/phoenix/strategy';

// ============================================
// TEST 1: BEHAVIOUR DIFFERENCE
// ============================================

function testBehaviourDifference(): {
  passed: boolean;
  details: Record<string, unknown>;
} {
  const selector = getStrategySelector();
  
  // Goals that should clearly trigger different strategies
  const testGoals = [
    { goal: 'What is 2+2?', expectedStrategy: 'fast' as StrategyName },
    { goal: 'Design a distributed fault-tolerant database system with multi-region replication', expectedStrategy: 'deep' as StrategyName },
    { goal: 'Figure out why this intermittent bug happens - I am not sure where to start', expectedStrategy: 'react' as StrategyName },
  ];
  
  const results = testGoals.map(({ goal, expectedStrategy }) => {
    const selection = selector.select(goal);
    const config = selector.getConfig(selection);
    
    return {
      goal: goal.substring(0, 50) + '...',
      expected: expectedStrategy,
      actual: selection.selected,
      correct: selection.selected === expectedStrategy,
      config: {
        maxIterations: config.maxIterations,
        reflectionEnabled: config.reflectionEnabled,
        improvementEnabled: config.improvementEnabled,
        planningDepth: config.planningDepth,
      },
    };
  });
  
  // Verify configs are DIFFERENT
  const configs = results.map(r => r.config);
  const allDifferent = 
    configs[0].maxIterations !== configs[1].maxIterations ||
    configs[0].reflectionEnabled !== configs[1].reflectionEnabled;
  
  const passed = results.every(r => r.correct) && allDifferent;
  
  return {
    passed,
    details: {
      results,
      behaviourDifferenceVerified: allDifferent,
      summary: passed 
        ? 'Strategies produce different behaviours' 
        : 'WARNING: Strategies may not differ enough',
    },
  };
}

// ============================================
// TEST 2: SELECTOR STABILITY
// ============================================

function testSelectorStability(): {
  passed: boolean;
  details: Record<string, unknown>;
} {
  const selector = getStrategySelector();
  const testGoal = 'Design a scalable agent architecture with reflection loops';
  const runs = 100;
  
  const selections: StrategyName[] = [];
  for (let i = 0; i < runs; i++) {
    const selection = selector.select(testGoal);
    selections.push(selection.selected);
  }
  
  // Count each strategy
  const counts: Record<string, number> = {
    fast: 0, deep: 0, react: 0, research: 0, verification: 0,
  };
  for (const s of selections) {
    counts[s] = (counts[s] || 0) + 1;
  }
  
  // Should be 100% same
  const uniqueStrategies = Object.values(counts).filter(c => c > 0).length;
  const passed = uniqueStrategies === 1;
  const dominantStrategy = Object.entries(counts).find(([, v]) => v === runs)?.[0];
  
  return {
    passed,
    details: {
      testGoal,
      runs,
      counts,
      uniqueStrategies,
      dominantStrategy,
      variance: uniqueStrategies === 1 ? 0 : 'VARIABLE',
      summary: passed 
        ? 'Selector is deterministic and stable' 
        : 'CRITICAL: Selector is unstable - same goal produces different strategies',
    },
  };
}

// ============================================
// TEST 3: CONFIDENCE SANITY
// ============================================

function testConfidenceSanity(): {
  passed: boolean;
  details: Record<string, unknown>;
} {
  const selector = getStrategySelector();
  
  // Clear winner scenarios
  const clearWinnerGoals = [
    { goal: 'What is the capital of France?', expectedConfidence: 'high' },
    { goal: 'Design a complex multi-agent system with learning capabilities', expectedConfidence: 'high' },
  ];
  
  // Potentially ambiguous scenarios
  const ambiguousGoals = [
    { goal: 'Help me with this task', expectedConfidence: 'low' },
    { goal: 'Do something useful', expectedConfidence: 'low' },
  ];
  
  const clearResults = clearWinnerGoals.map(({ goal, expectedConfidence }) => {
    const selection = selector.select(goal);
    return {
      goal: goal.substring(0, 40),
      expectedConfidence,
      actualConfidence: selection.confidence.toFixed(2),
      passed: expectedConfidence === 'high' ? selection.confidence > 0.6 : true,
      winnerGap: selection.decisionTrace.winnerGap.toFixed(2),
    };
  });
  
  const ambiguousResults = ambiguousGoals.map(({ goal, expectedConfidence }) => {
    const selection = selector.select(goal);
    return {
      goal: goal.substring(0, 40),
      expectedConfidence,
      actualConfidence: selection.confidence.toFixed(2),
      passed: expectedConfidence === 'low' ? selection.confidence < 0.7 : true,
      winnerGap: selection.decisionTrace.winnerGap.toFixed(2),
    };
  });
  
  const clearPassed = clearResults.every(r => r.passed);
  const ambiguousPassed = ambiguousResults.every(r => r.passed);
  const passed = clearPassed && ambiguousPassed;
  
  return {
    passed,
    details: {
      clearWinnerTests: clearResults,
      ambiguousTests: ambiguousResults,
      summary: passed 
        ? 'Confidence is properly calibrated' 
        : 'WARNING: Confidence may not reflect actual certainty',
    },
  };
}

// ============================================
// TEST 4: STRATEGY CHANGE DETECTION
// ============================================

function testStrategyChange(): {
  passed: boolean;
  details: Record<string, unknown>;
} {
  const selector = getStrategySelector();
  
  const testCases = [
    { 
      name: 'Simple → Fast',
      goal: 'Summarize this text briefly',
      expectedStrategy: 'fast' as StrategyName,
    },
    { 
      name: 'Complex → Deep',
      goal: 'Analyze the architectural trade-offs between microservices and monolithic architecture for a financial trading system',
      expectedStrategy: 'deep' as StrategyName,
    },
    { 
      name: 'Exploration → ReAct',
      goal: 'Figure out why the payment gateway sometimes fails - not sure where to start investigating',
      expectedStrategy: 'react' as StrategyName,
    },
  ];
  
  const results = testCases.map(({ name, goal, expectedStrategy }) => {
    const selection = selector.select(goal);
    return {
      name,
      goal: goal.substring(0, 50) + '...',
      expected: expectedStrategy,
      actual: selection.selected,
      correct: selection.selected === expectedStrategy,
      confidence: selection.confidence.toFixed(2),
      reason: selection.reason,
    };
  });
  
  const passed = results.filter(r => r.correct).length >= 2; // At least 2/3 correct
  const correctCount = results.filter(r => r.correct).length;
  
  return {
    passed,
    details: {
      results,
      correctCount: `${correctCount}/${results.length}`,
      summary: passed 
        ? 'Strategy changes correctly based on goal characteristics' 
        : 'WARNING: Strategy selection may not be sensitive enough',
    },
  };
}

// ============================================
// MAIN ROUTE HANDLER
// ============================================

export async function GET() {
  try {
    // Ensure strategies are registered
    registerBuiltinStrategies();
    
    // Run all 4 critical tests
    const test1 = testBehaviourDifference();
    const test2 = testSelectorStability();
    const test3 = testConfidenceSanity();
    const test4 = testStrategyChange();
    
    const allPassed = test1.passed && test2.passed && test3.passed && test4.passed;
    const passCount = [test1, test2, test3, test4].filter(t => t.passed).length;
    
    return NextResponse.json({
      success: true,
      phase: 'Phase 7 - Strategy Validation',
      summary: {
        allPassed,
        passCount: `${passCount}/4`,
        readiness: allPassed 
          ? 'READY for Phase 8 Learning' 
          : 'NEEDS refinement before Phase 8',
      },
      tests: {
        test1_behaviourDifference: test1,
        test2_selectorStability: test2,
        test3_confidenceSanity: test3,
        test4_strategyChange: test4,
      },
      criticalChecks: {
        strategyIsBehaviour: test1.passed,
        selectorIsDeterministic: test2.passed,
        confidenceIsCalibrated: test3.passed,
        strategyAdaptsToGoal: test4.passed,
      },
      architectureNotes: {
        maxStrategies: 5,
        selectionMethod: 'deterministic (rule-based)',
        learningReady: allPassed,
        telemetryIncluded: true,
      },
    });
    
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    }, { status: 500 });
  }
}
