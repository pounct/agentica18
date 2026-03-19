/**
 * Phoenix v4 - Strategy Layer Test Endpoint
 * 
 * Tests the Strategy Selection mechanism.
 * 
 * Phase 7: Adaptive Intelligence
 * - Tests strategy selection for different goal types
 * - Verifies strategy configuration
 * - Shows how Phoenix adapts its thinking mode
 */

import { NextResponse } from 'next/server';
import { 
  getStrategySelector, 
  getStrategyRegistry,
  registerBuiltinStrategies,
  type StrategyName,
} from '@/lib/phoenix/strategy';

export async function GET() {
  try {
    // Ensure strategies are registered
    registerBuiltinStrategies();
    
    const selector = getStrategySelector();
    const registry = getStrategyRegistry();
    
    // Test cases with expected strategies
    const testCases = [
      {
        name: 'Simple Query',
        goal: 'What is the capital of France?',
        expectedStrategy: 'fast' as StrategyName,
        reason: 'Simple question with direct answer',
      },
      {
        name: 'Quick Summary',
        goal: 'Give me a quick summary of this text',
        expectedStrategy: 'fast' as StrategyName,
        reason: 'Time-sensitive, simple task',
      },
      {
        name: 'Complex Analysis',
        goal: 'Analyze the architectural patterns of a microservices system and compare them with monolithic architecture',
        expectedStrategy: 'deep' as StrategyName,
        reason: 'Complex multi-step analysis',
      },
      {
        name: 'System Design',
        goal: 'Design a scalable distributed caching system with high availability',
        expectedStrategy: 'deep' as StrategyName,
        reason: 'Creation task requiring deep thinking',
      },
      {
        name: 'Exploration',
        goal: 'Figure out how to optimize the database performance - I am not sure where to start',
        expectedStrategy: 'react' as StrategyName,
        reason: 'Unknown territory, exploration needed',
      },
      {
        name: 'Research Task',
        goal: 'Research and compare the best practices for implementing authentication in web applications',
        expectedStrategy: 'research' as StrategyName,
        reason: 'Information gathering task',
      },
      {
        name: 'Verification',
        goal: 'Verify that the payment processing system is working correctly and check all edge cases',
        expectedStrategy: 'verification' as StrategyName,
        reason: 'Critical verification task',
      },
      {
        name: 'Critical Task',
        goal: 'Design a critical security system for handling user credentials',
        expectedStrategy: 'deep' as StrategyName,
        reason: 'Critical task requiring thorough approach',
      },
    ];
    
    const results = testCases.map(test => {
      const selection = selector.select(test.goal);
      const config = selector.getConfig(selection);
      
      return {
        name: test.name,
        goal: test.goal,
        expectedStrategy: test.expectedStrategy,
        actualStrategy: selection.selected,
        confidence: selection.confidence,
        reason: selection.reason,
        correct: selection.selected === test.expectedStrategy,
        analysis: {
          pattern: selection.analysis.pattern,
          complexity: selection.analysis.complexity.toFixed(2),
          estimatedSteps: selection.analysis.estimatedSteps,
          uncertainty: selection.analysis.uncertainty.toFixed(2),
          requiresResearch: selection.analysis.requiresResearch,
          requiresVerification: selection.analysis.requiresVerification,
          isCritical: selection.analysis.isCritical,
          isTimeSensitive: selection.analysis.isTimeSensitive,
        },
        config: {
          maxIterations: config.maxIterations,
          reflectionEnabled: config.reflectionEnabled,
          improvementEnabled: config.improvementEnabled,
          qualityThreshold: config.qualityThreshold,
          planningDepth: config.planningDepth,
        },
        alternatives: selection.alternatives.slice(0, 2).map(a => ({
          strategy: a.strategy,
          score: a.score.toFixed(2),
          reason: a.reason,
        })),
      };
    });
    
    // Calculate success rate
    const correctCount = results.filter(r => r.correct).length;
    const successRate = (correctCount / results.length * 100).toFixed(0);
    
    // Test strategy registry
    const registeredStrategies = registry.listNames();
    
    return NextResponse.json({
      success: true,
      phase: 'Phase 7 - Strategy Layer',
      summary: {
        totalTests: results.length,
        correct: correctCount,
        successRate: `${successRate}%`,
        registeredStrategies,
      },
      results,
      strategyDescriptions: registry.getDescriptions(),
      keyInsight: 'Strategy determines HOW Phoenix thinks, not WHAT it does. This is the key to adaptive intelligence.',
      architecture: {
        principle: 'Strategy = Thinking Mode',
        selectionMethod: 'Deterministic (rule-based), NOT LLM-based',
        strategies: [
          { name: 'fast', for: 'Simple, quick, low-complexity tasks' },
          { name: 'deep', for: 'Complex, analytical, multi-step tasks' },
          { name: 'react', for: 'Unknown territory, exploration' },
          { name: 'research', for: 'Information gathering' },
          { name: 'verification', for: 'Testing, validation, QA' },
        ],
      },
    });
    
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { goal } = body;
    
    if (!goal) {
      return NextResponse.json({
        success: false,
        error: 'Goal is required',
      }, { status: 400 });
    }
    
    // Ensure strategies are registered
    registerBuiltinStrategies();
    
    const selector = getStrategySelector();
    const selection = selector.select(goal);
    const config = selector.getConfig(selection);
    
    return NextResponse.json({
      success: true,
      goal,
      strategySelection: {
        selected: selection.selected,
        confidence: selection.confidence,
        reason: selection.reason,
        alternatives: selection.alternatives.slice(0, 2),
      },
      analysis: selection.analysis,
      configuration: config,
      insight: `Phoenix will use ${selection.selected} strategy: ${selection.reason}`,
    });
    
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    }, { status: 500 });
  }
}
