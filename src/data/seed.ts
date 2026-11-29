import type { BaseMemory, DailyUpdate, IntelligenceMode, IntelligenceState } from '../types';

const now = new Date();
const minutesAgo = (minutes: number) => new Date(now.getTime() - minutes * 60_000).toISOString();

const baseMemory = (
  mode: IntelligenceMode,
  title: string,
  summary: string,
  messageCount: number,
  updatedAt: string,
): BaseMemory => ({ mode, title, summary, lastUserMessage: '', messageCount, updatedAt });

export const initialState: IntelligenceState = {
  schemaVersion: 9,
  preferences: {
    name: 'Nando',
    plan: 'Founder',
    memoryEnabled: true,
    compactMode: false,
    language: 'en',
    testingMode: true,
  },
  activeConversationId: 'chat-general-home',
  activeConversationByMode: {
    general: 'chat-general-home',
    opportunity: 'chat-opportunity-home',
    development: 'chat-development-home',
    workspace: 'chat-workspace-home',
    system: 'chat-system-home',
  },
  baseMemories: {
    general: baseMemory('general', 'General System Brand', 'Open-ended thinking, daily context, and cross-system questions.', 0, minutesAgo(2)),
    opportunity: baseMemory('opportunity', 'Opportunity System Brand', 'Market signals, Algorithm Quest, scoring, and validation decisions.', 2, minutesAgo(24)),
    development: baseMemory('development', 'Development System Brand', 'Agent behavior, UI implementation, evaluations, and release readiness.', 1, minutesAgo(48)),
    workspace: baseMemory('workspace', 'Workspace System Brand', 'Projects, sub-chats, task ownership, and approved shared context.', 1, minutesAgo(70)),
    system: baseMemory('system', 'System Brand', 'Data sources, API boundaries, usage, integrations, and privacy controls.', 2, minutesAgo(90)),
  },
  activeMode: 'general',
  activeTool: 'ask-anything',
  canvasExpanded: true,
  projects: [
    {
      id: 'project-algorithm-radar',
      name: 'Algorithm Trend Radar',
      description: 'Platform signal research, Algorithm Quest, and experiment design.',
      accent: '#b75ac0',
      conversationIds: ['chat-algorithm-scan', 'chat-format-experiment'],
      memory: {
        goal: 'Find repeatable content mechanics without pretending to know private platform algorithms.',
        currentFocus: 'Compare open signals, format patterns, and behavioral evidence across platforms.',
        lastDecision: 'Use five candidate directions and freeze success criteria before each experiment.',
        nextAction: 'Run one low-cost format experiment and record the result in Decision Memory.',
      },
    },
    {
      id: 'project-local-market',
      name: 'Local Market Radar',
      description: 'Location-based opportunity signals and small-business validation.',
      accent: '#4b72d7',
      conversationIds: ['chat-local-signal', 'chat-location-validation'],
      memory: {
        goal: 'Detect practical opportunities around a chosen city or radius.',
        currentFocus: 'Separate observable signals from assumptions before outreach.',
        lastDecision: 'Rank access and urgency above vanity market size.',
        nextAction: 'Validate the strongest signal with five real conversations.',
      },
    },
    {
      id: 'project-workflow-lab',
      name: 'Workflow Automation Lab',
      description: 'Small internal workflow experiments before productization.',
      accent: '#36a86b',
      conversationIds: ['chat-workflow-map'],
      memory: {
        goal: 'Turn repeated manual work into a narrow, measurable system.',
        currentFocus: 'Map one workflow and identify the highest-friction handoff.',
        lastDecision: 'Prototype the smallest usable loop before adding integrations.',
        nextAction: 'Test the prototype with one real operator.',
      },
    },
  ],
  conversations: [
    {
      id: 'chat-general-home',
      title: 'General System Brand',
      pinned: false,
      mode: 'general',
      activeTool: 'ask-anything',
      updatedAt: minutesAgo(2),
      messages: [],
    },
    {
      id: 'chat-opportunity-home',
      title: 'Opportunity System Brand',
      pinned: true,
      mode: 'opportunity',
      activeTool: 'opportunity-board',
      updatedAt: minutesAgo(24),
      messages: [
        {
          id: 'm-op-base-1',
          role: 'assistant',
          content: 'Opportunity memory is active. Signals, assumptions, experiments, and decisions in this base stay separate from General, Development, Workspace, and System.',
          createdAt: minutesAgo(25),
        },
      ],
    },
    {
      id: 'chat-development-home',
      title: 'Development System Brand',
      pinned: false,
      mode: 'development',
      activeTool: 'agent-lab',
      updatedAt: minutesAgo(48),
      messages: [
        {
          id: 'm-dev-base-1',
          role: 'assistant',
          content: 'Development memory keeps implementation decisions, agent evaluations, version notes, and release gates inside this base.',
          createdAt: minutesAgo(48),
        },
      ],
    },
    {
      id: 'chat-workspace-home',
      title: 'Workspace System Brand',
      pinned: false,
      mode: 'workspace',
      activeTool: 'projects',
      updatedAt: minutesAgo(70),
      messages: [
        {
          id: 'm-work-base-1',
          role: 'assistant',
          content: 'Workspace memory tracks active projects, project summaries, owners, sub-chats, and the next committed action.',
          createdAt: minutesAgo(70),
        },
      ],
    },
    {
      id: 'chat-system-home',
      title: 'System Brand',
      pinned: false,
      mode: 'system',
      activeTool: 'data-sources',
      updatedAt: minutesAgo(90),
      messages: [
        {
          id: 'm-system-base-1',
          role: 'assistant',
          content: 'System memory keeps API, source, integration, usage, and privacy decisions isolated from product conversations.',
          createdAt: minutesAgo(90),
        },
      ],
    },
    {
      id: 'chat-algorithm-scan',
      title: 'TikTok format signal scan',
      projectId: 'project-algorithm-radar',
      pinned: true,
      mode: 'opportunity',
      activeTool: 'quest-lab',
      updatedAt: minutesAgo(140),
      messages: [
        {
          id: 'm-algo-1',
          role: 'assistant',
          content: 'Five format directions were prepared from open signals. Two need more evidence, one is ready for a small behavioral experiment, and two slots remain intentionally unfilled.',
          createdAt: minutesAgo(145),
          actions: [
            { id: 'open-quest-lab', label: 'Open Algorithm Quest', kind: 'primary' },
            { id: 'save-quest-draft', label: 'Save Quest draft', kind: 'secondary' },
          ],
        },
      ],
    },
    {
      id: 'chat-format-experiment',
      title: 'YouTube search-format experiment',
      projectId: 'project-algorithm-radar',
      pinned: false,
      mode: 'opportunity',
      activeTool: 'quest-lab',
      updatedAt: minutesAgo(210),
      messages: [],
    },
    {
      id: 'chat-local-signal',
      title: 'Bogor local demand signals',
      projectId: 'project-local-market',
      pinned: true,
      mode: 'opportunity',
      activeTool: 'maps',
      updatedAt: minutesAgo(280),
      messages: [],
    },
    {
      id: 'chat-location-validation',
      title: 'Five-interview validation plan',
      projectId: 'project-local-market',
      pinned: false,
      mode: 'workspace',
      activeTool: 'tasks',
      updatedAt: minutesAgo(330),
      messages: [],
    },
    {
      id: 'chat-workflow-map',
      title: 'Lead handoff workflow map',
      projectId: 'project-workflow-lab',
      pinned: false,
      mode: 'development',
      activeTool: 'agent-lab',
      updatedAt: minutesAgo(390),
      messages: [],
    },
  ],
};

export const dailyUpdates: DailyUpdate[] = [
  {
    id: 'update-1',
    title: 'Opportunity score changed',
    detail: 'A local-market signal gained evidence after a new observable behavior was recorded.',
    type: 'opportunity',
  },
  {
    id: 'update-2',
    title: 'One experiment needs a decision',
    detail: 'Behavioral results are available, but the human decision gate is still open.',
    type: 'decision',
  },
  {
    id: 'update-3',
    title: 'Local base memory is active',
    detail: 'General, Opportunity, Development, Workspace, and System now keep separate local context.',
    type: 'system',
  },
];
