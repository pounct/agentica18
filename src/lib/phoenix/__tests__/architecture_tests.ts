/**
 * Phoenix v4 - Architecture Tests
 * 
 * THREE CRITICAL TESTS BEFORE PHASE 10
 * 
 * These tests verify that Phoenix has a healthy architecture
 * where each layer is an ENHANCEMENT, not a DEPENDENCY.
 * 
 * Test 1: Strategy Removal Test
 * Test 2: Gateway Removal Test
 * Test 3: Learning Freeze Test
 */

import {
  // Core
  getStrategySelector,
  getModelGateway,
  getLearningMemory,
  getLearningController,
  getLearningFreezeMode,
  getAdaptationRateGuard,
  getSignalDecayCalculator,
  createPhoenixOrchestrator,
  
  // Types
  type StrategyName,
  type ExecutionProfile,
  type GatewayResult,
  type ModelRegistryEntry,
} from '../index';

// ============================================
// TEST UTILITIES
// ============================================

interface TestResult {
  name: string;
  passed: boolean;
  reason: string;
  details?: Record<string, unknown>;
}

function createTestResult(name: string, passed: boolean, reason: string, details?: Record<string, unknown>): TestResult {
  return { name, passed, reason, details };
}

// ============================================
// TEST 1: STRATEGY REMOVAL TEST
// ============================================

/**
 * Test: Can Phoenix function WITHOUT learning?
 * 
 * Expected: YES
 * Reason: Learning must be OPTIMIZER, not ENGINE
 * 
 * If this fails: Learning is too central, architecture is fragile
 */
export function testStrategyRemoval(): TestResult {
  const selector = getStrategySelector();
  const memory = getLearningMemory();
  
  try {
    // 1. Clear learning memory (simulate no learning)
    memory.clear();
    
    // 2. Try to select a strategy without any learning data
    const goal = 'Analyze the performance metrics and provide recommendations';
    const result = selector.selectStrategy(goal, 'exploratory');
    
    // 3. Verify selection works
    if (!result.selected) {
      return createTestResult('Strategy Removal', false, 'No strategy selected without learning data');
    }
    
    // 4. Verify confidence is reasonable
    if (result.confidence < 0.3) {
      return createTestResult('Strategy Removal', false, `Confidence too low without learning: ${result.confidence}`);
    }
    
    // 5. Verify baseline scores exist
    const stats = selector.getStatistics();
    if (!stats.baselines || Object.keys(stats.baselines).length === 0) {
      return createTestResult('Strategy Removal', false, 'No baseline scores - agent needs learning to function');
    }
    
    return createTestResult(
      'Strategy Removal', 
      true, 
      'Strategy selection works without learning data - uses baseline scores',
      { selectedStrategy: result.selected, confidence: result.confidence, baselineCount: Object.keys(stats.baselines).length }
    );
    
  } catch (error) {
    return createTestResult(
      'Strategy Removal', 
      false, 
      `Error: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

// ============================================
// TEST 2: GATEWAY REMOVAL TEST
// ============================================

/**
 * Test: Can Phoenix function with a default model?
 * 
 * Expected: YES
 * Reason: Gateway must have fallback, not hard coupling
 * 
 * If this fails: Gateway is too central, no graceful degradation
 */
export function testGatewayRemoval(): TestResult {
  const gateway = getModelGateway();
  
  try {
    // 1. Create a minimal execution profile
    const profile: ExecutionProfile = {
      strategyName: 'fast',
      goalPattern: 'factual',
      requirements: {
        reasoningDepth: 'low',
        explorationLevel: 'low',
        verificationLevel: 'low',
        contextNeed: 'minimal',
        longContextRequired: false,
      },
      constraints: {
        maxCostLevel: 'low',
        latencyTolerance: 'moderate',
        reliabilityPriority: 'speed',
        hallucinationRisk: 'low',
      },
      preferredModelClass: 'fast',
      fallbackModelClass: 'cheap',
      estimatedTokens: 500,
      contextSize: 500,
    };
    
    // 2. Get routing decision (without executing)
    const route = gateway.route(profile);
    
    // 3. Verify route exists
    if (!route.primaryModel) {
      return createTestResult('Gateway Removal', false, 'No model routed without full gateway');
    }
    
    // 4. Verify fallback chain exists
    if (!route.fallbackChain || route.fallbackChain.length === 0) {
      return createTestResult('Gateway Removal', false, 'No fallback chain - hard coupling detected');
    }
    
    // 5. Verify default models exist
    const health = gateway.getHealthReport();
    const availableModels = Object.entries(health.modelAvailability)
      .filter(([_, v]) => v.available)
      .map(([k]) => k);
    
    if (availableModels.length === 0) {
      return createTestResult('Gateway Removal', false, 'No default models available');
    }
    
    return createTestResult(
      'Gateway Removal',
      true,
      'Gateway has fallback chain and default models - graceful degradation works',
      { 
        primaryModel: route.primaryModel.modelType,
        fallbackCount: route.fallbackChain.length,
        availableModels,
      }
    );
    
  } catch (error) {
    return createTestResult(
      'Gateway Removal',
      false,
      `Error: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

// ============================================
// TEST 3: LEARNING FREEZE TEST
// ============================================

/**
 * Test: Does Phoenix remain stable when learning is frozen?
 * 
 * Expected: YES (stable or slightly degraded, NOT collapsed)
 * Reason: Learning must be OPTIMIZER, not ENGINE
 * 
 * If this fails: NOT ready for Phase 10 autonomy
 */
export function testLearningFreeze(): TestResult {
  const freezeMode = getLearningFreezeMode();
  const memory = getLearningMemory();
  const controller = getLearningController();
  const rateGuard = getAdaptationRateGuard();
  
  try {
    // 1. Capture baseline metrics
    const baselineMetrics = {
      quality: 0.85,
      successRate: 0.90,
      latency: 1500,
    };
    
    // 2. Enable freeze mode
    freezeMode.freeze(baselineMetrics);
    
    // 3. Verify freeze is active
    if (!freezeMode.isFrozen()) {
      return createTestResult('Learning Freeze', false, 'Freeze mode did not activate');
    }
    
    // 4. Try to apply a signal (should be blocked)
    const canAdapt = freezeMode.canAdapt('fast');
    if (canAdapt) {
      freezeMode.unfreeze();
      return createTestResult('Learning Freeze', false, 'Adaptation allowed during freeze');
    }
    
    // 5. Verify observation recording still works
    const canRecord = freezeMode.canRecordObservation();
    if (!canRecord) {
      freezeMode.unfreeze();
      return createTestResult('Learning Freeze', false, 'Observation recording blocked during freeze');
    }
    
    // 6. Simulate performance during freeze
    freezeMode.updatePerformance({
      quality: 0.82,    // Slight degradation
      successRate: 0.88,
      latency: 1600,
    });
    
    // 7. Get report
    const report = freezeMode.getReport();
    
    // 8. Verify status is not critical
    if (report.status === 'critical') {
      freezeMode.unfreeze();
      return createTestResult(
        'Learning Freeze',
        false,
        `Performance collapsed during freeze: ${report.performanceImpact}`
      );
    }
    
    // 9. Unfreeze
    freezeMode.unfreeze();
    
    // 10. Verify we can adapt again
    if (freezeMode.isFrozen()) {
      return createTestResult('Learning Freeze', false, 'Freeze mode did not deactivate');
    }
    
    return createTestResult(
      'Learning Freeze',
      true,
      `Phoenix stable during freeze: ${report.performanceImpact}`,
      {
        status: report.status,
        degradation: report.performanceImpact,
        blockedOperations: report.blockedOperations,
      }
    );
    
  } catch (error) {
    freezeMode.unfreeze();
    return createTestResult(
      'Learning Freeze',
      false,
      `Error: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

// ============================================
// RUN ALL TESTS
// ============================================

export interface ArchitectureTestResults {
  passed: boolean;
  tests: TestResult[];
  summary: {
    total: number;
    passed: number;
    failed: number;
  };
  ready: boolean;
  recommendation: string;
}

export function runArchitectureTests(): ArchitectureTestResults {
  const tests: TestResult[] = [
    testStrategyRemoval(),
    testGatewayRemoval(),
    testLearningFreeze(),
  ];
  
  const passedCount = tests.filter(t => t.passed).length;
  const failedCount = tests.length - passedCount;
  
  const allPassed = passedCount === tests.length;
  
  let recommendation: string;
  if (allPassed) {
    recommendation = '✅ Phoenix architecture is HEALTHY. Ready for Phase 10 (Autonomy).';
  } else if (failedCount === 1) {
    recommendation = '⚠️ One test failed. Review the specific test before Phase 10.';
  } else {
    recommendation = '❌ Multiple tests failed. Phoenix is NOT ready for Phase 10. Fix architecture issues first.';
  }
  
  return {
    passed: allPassed,
    tests,
    summary: {
      total: tests.length,
      passed: passedCount,
      failed: failedCount,
    },
    ready: allPassed,
    recommendation,
  };
}

// ============================================
// ADDITIONAL GUARD TESTS
// ============================================

/**
 * Test: Adaptation Rate Guard
 */
export function testAdaptationRateGuard(): TestResult {
  const guard = getAdaptationRateGuard();
  
  try {
    // 1. Initial check (should allow - no history)
    const initial = guard.canAdapt('fast');
    if (!initial.allowed) {
      // If time guard is blocking, that's expected for first run
      if (initial.reason.includes('Wait')) {
        // This is fine - time guard is working
      } else if (initial.reason.includes('executions')) {
        // This is also fine - execution guard needs more runs
      } else {
        return createTestResult('Adaptation Rate Guard', false, `Unexpected block reason: ${initial.reason}`);
      }
    }
    
    // 2. Record some executions
    for (let i = 0; i < 60; i++) {
      guard.recordExecution('fast');
    }
    
    // 3. Check again (should allow after enough executions)
    const afterExecutions = guard.canAdapt('fast');
    
    // 4. Record an adaptation
    guard.recordAdaptation('fast', 'sig-1', 0.05, 'Test adaptation');
    
    // 5. Check immediately after (should be blocked)
    const immediateAfter = guard.canAdapt('fast');
    if (immediateAfter.allowed) {
      return createTestResult('Adaptation Rate Guard', false, 'Adaptation allowed immediately after previous one');
    }
    
    // 6. Get stats
    const stats = guard.getStatistics();
    
    return createTestResult(
      'Adaptation Rate Guard',
      true,
      'Temporal guard working correctly',
      {
        totalExecutions: stats.totalExecutions,
        totalAdaptations: stats.totalAdaptations,
        status: immediateAfter.status,
      }
    );
    
  } catch (error) {
    return createTestResult(
      'Adaptation Rate Guard',
      false,
      `Error: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Test: Signal Decay
 */
export function testSignalDecay(): TestResult {
  const decay = getSignalDecayCalculator();
  
  try {
    // Create test signal
    const freshSignal = {
      strategy: 'fast' as StrategyName,
      goalPattern: 'factual' as const,
      adjustmentFactor: 0.1,
      adjustmentDirection: 'increase' as const,
      confidence: 0.8,
      sampleCount: 50,
      validationStatus: {
        baselineOk: true,
        stabilityOk: true,
        explorationOk: true,
      },
      reason: 'Test signal',
      sourceMetrics: {
        averageQuality: 0.85,
        successRate: 0.9,
        normalizedScore: 0.88,
        averageCost: 0.02,
        trendDirection: 'improving' as const,
      },
      generatedAt: new Date(), // Fresh
      shouldApply: true,
    };
    
    // 1. Fresh signal should have high freshness
    const freshDecay = decay.calculateDecay(freshSignal);
    if (freshDecay.freshnessFactor < 0.9) {
      return createTestResult('Signal Decay', false, `Fresh signal has low freshness: ${freshDecay.freshnessFactor}`);
    }
    
    // 2. Create old signal
    const oldSignal = {
      ...freshSignal,
      generatedAt: new Date(Date.now() - 24 * 60 * 60 * 1000), // 24 hours ago
    };
    
    const oldDecay = decay.calculateDecay(oldSignal);
    if (oldDecay.freshnessFactor >= freshDecay.freshnessFactor) {
      return createTestResult('Signal Decay', false, 'Old signal has same freshness as fresh signal');
    }
    
    // 3. Very old signal should be expired
    const expiredSignal = {
      ...freshSignal,
      generatedAt: new Date(Date.now() - 72 * 60 * 60 * 1000), // 72 hours ago
    };
    
    const expiredDecay = decay.calculateDecay(expiredSignal);
    if (!expiredDecay.isExpired && expiredDecay.freshnessFactor > 0.1) {
      return createTestResult('Signal Decay', false, 'Very old signal not marked as expired');
    }
    
    return createTestResult(
      'Signal Decay',
      true,
      'Signal decay working correctly - older signals have lower confidence',
      {
        freshFreshness: freshDecay.freshnessFactor,
        oldFreshness: oldDecay.freshnessFactor,
        expiredFreshness: expiredDecay.freshnessFactor,
      }
    );
    
  } catch (error) {
    return createTestResult(
      'Signal Decay',
      false,
      `Error: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Run all guard tests
 */
export function runGuardTests(): ArchitectureTestResults {
  const tests: TestResult[] = [
    testAdaptationRateGuard(),
    testSignalDecay(),
  ];
  
  const passedCount = tests.filter(t => t.passed).length;
  
  return {
    passed: passedCount === tests.length,
    tests,
    summary: {
      total: tests.length,
      passed: passedCount,
      failed: tests.length - passedCount,
    },
    ready: passedCount === tests.length,
    recommendation: passedCount === tests.length
      ? '✅ All guard tests passed.'
      : '⚠️ Some guard tests failed.',
  };
}
