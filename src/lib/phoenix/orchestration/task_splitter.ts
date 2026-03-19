/**
 * Phoenix v4 - Task Splitter
 * 
 * SIMPLE task splitting intelligence.
 * 
 * Breaks complex goals into smaller, manageable subtasks.
 * 
 * NOT: complex NLP, ML models, external APIs
 * JUST: pattern-based intelligent splitting
 */

// ============================================
// SPLIT PATTERNS
// ============================================

interface SplitPattern {
  keywords: string[];
  splitStrategy: 'sequential' | 'parallel' | 'hierarchical';
  template: string[];
}

const SPLIT_PATTERNS: SplitPattern[] = [
  {
    keywords: ['analyze', 'examine', 'investigate'],
    splitStrategy: 'sequential',
    template: [
      'Gather relevant information',
      'Process and analyze data',
      'Identify key findings',
      'Summarize conclusions',
    ],
  },
  {
    keywords: ['create', 'build', 'develop'],
    splitStrategy: 'sequential',
    template: [
      'Plan structure and approach',
      'Implement core components',
      'Verify and test',
      'Finalize and document',
    ],
  },
  {
    keywords: ['compare', 'contrast', 'evaluate'],
    splitStrategy: 'parallel',
    template: [
      'Analyze first option',
      'Analyze second option',
      'Compare results',
      'Form conclusion',
    ],
  },
  {
    keywords: ['research', 'explore', 'investigate'],
    splitStrategy: 'parallel',
    template: [
      'Search for information',
      'Analyze findings',
      'Synthesize knowledge',
      'Document results',
    ],
  },
  {
    keywords: ['optimize', 'improve', 'enhance'],
    splitStrategy: 'sequential',
    template: [
      'Assess current state',
      'Identify improvement areas',
      'Implement changes',
      'Measure results',
    ],
  },
];

// ============================================
// TASK SPLITTER
// ============================================

export class TaskSplitter {
  private minComplexityForSplit: number = 20; // Minimum words to consider splitting
  private maxSubtasks: number = 5; // Maximum subtasks to create

  // ============================================
  // MAIN SPLIT METHOD
  // ============================================

  split(goal: string): SplitResult {
    const analysis = this.analyzeGoal(goal);

    // Check if splitting is needed
    if (!analysis.needsSplit) {
      return {
        original: goal,
        needsSplit: false,
        subtasks: [],
        strategy: 'none',
        reasoning: 'Goal is simple enough to execute directly',
      };
    }

    // Generate subtasks based on analysis
    const subtasks = this.generateSubtasks(goal, analysis);

    return {
      original: goal,
      needsSplit: true,
      subtasks,
      strategy: analysis.strategy,
      reasoning: analysis.reasoning,
      dependencies: this.generateDependencies(subtasks.length, analysis.strategy),
    };
  }

  // ============================================
  // GOAL ANALYSIS
  // ============================================

  analyzeGoal(goal: string): GoalAnalysis {
    const words = goal.split(/\s+/);
    const wordCount = words.length;
    const lowerGoal = goal.toLowerCase();

    // Check complexity
    const isComplex = wordCount >= this.minComplexityForSplit;

    // Detect multiple actions (and, then, also, plus)
    const hasMultipleActions = /\b(and|then|also|plus|additionally|furthermore)\b/i.test(goal);

    // Detect conjunctions that suggest parallel work
    const hasParallelism = /\b(compare|contrast|versus|vs|while|whereas)\b/i.test(goal);

    // Find matching pattern
    let matchedPattern: SplitPattern | undefined;
    for (const pattern of SPLIT_PATTERNS) {
      if (pattern.keywords.some(kw => lowerGoal.includes(kw))) {
        matchedPattern = pattern;
        break;
      }
    }

    // Determine if split is needed
    const needsSplit = isComplex || hasMultipleActions;

    // Determine strategy
    let strategy: 'sequential' | 'parallel' | 'hierarchical' = 'sequential';
    let reasoning = '';

    if (hasParallelism) {
      strategy = 'parallel';
      reasoning = 'Goal contains parallel indicators (compare/contrast)';
    } else if (matchedPattern) {
      strategy = matchedPattern.splitStrategy;
      reasoning = 'Matched pattern: ' + matchedPattern.keywords.join(', ');
    } else if (hasMultipleActions) {
      strategy = 'sequential';
      reasoning = 'Goal contains multiple actions requiring sequential steps';
    } else if (isComplex) {
      strategy = 'sequential';
      reasoning = 'Complex goal with ' + String(wordCount) + ' words';
    }

    return {
      wordCount,
      isComplex,
      hasMultipleActions,
      hasParallelism,
      matchedPattern,
      needsSplit,
      strategy,
      reasoning,
    };
  }

  // ============================================
  // SUBTASK GENERATION
  // ============================================

  private generateSubtasks(goal: string, analysis: GoalAnalysis): Subtask[] {
    const subtasks: Subtask[] = [];

    // Use pattern template if available
    if (analysis.matchedPattern) {
      const template = analysis.matchedPattern.template.slice(0, this.maxSubtasks);
      
      for (let i = 0; i < template.length; i++) {
        subtasks.push({
          id: `subtask-${i + 1}`,
          description: this.customizeTemplate(template[i], goal),
          priority: i === 0 ? 'high' : 'normal',
          estimatedComplexity: 'medium',
        });
      }
    } else {
      // Generic splitting for complex goals
      subtasks.push(...this.genericSplit(goal));
    }

    return subtasks;
  }

  private genericSplit(goal: string): Subtask[] {
    // Extract main components from goal
    const sentences = goal.split(/[.!?]+/).filter(s => s.trim().length > 0);
    
    if (sentences.length > 1) {
      // Split by sentences
      return sentences.slice(0, this.maxSubtasks).map((sentence, i) => ({
        id: `subtask-${i + 1}`,
        description: sentence.trim(),
        priority: i === 0 ? 'high' : 'normal',
        estimatedComplexity: 'medium' as const,
      }));
    }

    // Default 3-step decomposition
    return [
      {
        id: 'subtask-1',
        description: 'Prepare and understand: ' + goal.substring(0, 50),
        priority: 'high',
        estimatedComplexity: 'low',
      },
      {
        id: 'subtask-2',
        description: 'Execute main task: ' + goal.substring(0, 50),
        priority: 'normal',
        estimatedComplexity: 'high',
      },
      {
        id: 'subtask-3',
        description: 'Verify and finalize results',
        priority: 'normal',
        estimatedComplexity: 'low',
      },
    ];
  }

  private customizeTemplate(template: string, goal: string): string {
    // Extract key terms from goal
    const keyTerms = goal.split(/\s+/)
      .filter(w => w.length > 4)
      .slice(0, 3)
      .join(' ');

    return template + (keyTerms ? ' for ' + keyTerms : '');
  }

  // ============================================
  // DEPENDENCY GENERATION
  // ============================================

  private generateDependencies(
    count: number, 
    strategy: 'sequential' | 'parallel' | 'hierarchical'
  ): DependencySpec[] {
    const deps: DependencySpec[] = [];

    for (let i = 0; i < count; i++) {
      const spec: DependencySpec = {
        taskIndex: i,
        dependsOn: [],
      };

      if (strategy === 'sequential' && i > 0) {
        spec.dependsOn = [i - 1];
      } else if (strategy === 'hierarchical' && i > 0) {
        // In hierarchical, all depend on first task
        spec.dependsOn = [0];
      }
      // Parallel: no dependencies

      deps.push(spec);
    }

    return deps;
  }

  // ============================================
  // TASK MERGING
  // ============================================

  merge(subtasks: Subtask[], strategy: 'aggregate' | 'summarize' | 'synthesize'): string {
    switch (strategy) {
      case 'aggregate':
        return subtasks.map(s => s.description).join('; ');
      
      case 'summarize':
        return 'Completed ' + String(subtasks.length) + ' subtasks: ' + 
               subtasks.slice(0, 2).map(s => s.description.substring(0, 30)).join(', ') +
               (subtasks.length > 2 ? '...' : '');
      
      case 'synthesize':
        return 'Synthesized result from ' + String(subtasks.length) + ' components';
      
      default:
        return 'Merged ' + String(subtasks.length) + ' tasks';
    }
  }

  // ============================================
  // UTILITY
  // ============================================

  shouldSplit(goal: string): boolean {
    return this.analyzeGoal(goal).needsSplit;
  }

  getSplitComplexity(goal: string): 'none' | 'low' | 'medium' | 'high' {
    const analysis = this.analyzeGoal(goal);
    
    if (!analysis.needsSplit) return 'none';
    if (analysis.wordCount < 30) return 'low';
    if (analysis.wordCount < 50) return 'medium';
    return 'high';
  }
}

// ============================================
// TYPES
// ============================================

export interface SplitResult {
  original: string;
  needsSplit: boolean;
  subtasks: Subtask[];
  strategy: 'none' | 'sequential' | 'parallel' | 'hierarchical';
  reasoning: string;
  dependencies?: DependencySpec[];
}

export interface Subtask {
  id: string;
  description: string;
  priority: 'high' | 'normal' | 'low';
  estimatedComplexity: 'low' | 'medium' | 'high';
}

export interface DependencySpec {
  taskIndex: number;
  dependsOn: number[];
}

export interface GoalAnalysis {
  wordCount: number;
  isComplex: boolean;
  hasMultipleActions: boolean;
  hasParallelism: boolean;
  matchedPattern?: SplitPattern;
  needsSplit: boolean;
  strategy: 'sequential' | 'parallel' | 'hierarchical';
  reasoning: string;
}

// ============================================
// FACTORY
// ============================================

let taskSplitterInstance: TaskSplitter | null = null;

export function getTaskSplitter(): TaskSplitter {
  if (!taskSplitterInstance) {
    taskSplitterInstance = new TaskSplitter();
  }
  return taskSplitterInstance;
}

export function createTaskSplitter(): TaskSplitter {
  return new TaskSplitter();
}
