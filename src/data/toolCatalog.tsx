import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  Bot,
  BrainCircuit,
  BriefcaseBusiness,
  CalendarDays,
  ChartNoAxesCombined,
  CircleDollarSign,
  ClipboardCheck,
  Clock3,
  Code2,
  Database,
  FileSearch,
  FlaskConical,
  Files,
  FolderKanban,
  Gauge,
  GitBranch,
  History,
  Layers3,
  LayoutDashboard,
  Link2,
  MapPinned,
  Megaphone,
  MessageSquareMore,
  Network,
  PackageSearch,
  Radar,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  Upload,
  UsersRound,
  Workflow,
} from 'lucide-react';
import type { IntelligenceMode, ToolId } from '../types';

export interface ToolDefinition {
  id: ToolId;
  mode: IntelligenceMode;
  label: string;
  shortLabel: string;
  description: string;
  icon: LucideIcon;
}

export interface ToolGroupDefinition {
  id: IntelligenceMode;
  label: string;
  accent: string;
  icon: LucideIcon;
  defaultTool: ToolId;
  tools: ToolDefinition[];
}

export const TOOL_GROUPS: ToolGroupDefinition[] = [
  {
    id: 'general',
    label: 'General',
    accent: '#ff315d',
    icon: Sparkles,
    defaultTool: 'ask-anything',
    tools: [
      { id: 'ask-anything', mode: 'general', label: 'Ask Anything', shortLabel: 'Ask', description: 'Start from a clean chat without opening a workspace.', icon: MessageSquareMore },
      { id: 'new-analysis', mode: 'general', label: 'New Analysis', shortLabel: 'Analysis', description: 'Create a structured analysis from the current conversation.', icon: FileSearch },
      { id: 'daily-update', mode: 'general', label: 'Daily Update', shortLabel: 'Today', description: 'Review changes that may need your attention.', icon: Clock3 },
      { id: 'search-chat', mode: 'general', label: 'Search Chat', shortLabel: 'Search', description: 'Find previous conversations and saved intelligence.', icon: Search },
      { id: 'upload-source', mode: 'general', label: 'Upload Source', shortLabel: 'Upload', description: 'Add documents, images, spreadsheets, or links.', icon: Upload },
    ],
  },
  {
    id: 'opportunity',
    label: 'Opportunity',
    accent: '#b75ac0',
    icon: Target,
    defaultTool: 'opportunity-board',
    tools: [
      { id: 'opportunity-board', mode: 'opportunity', label: 'Opportunity Board', shortLabel: 'Board', description: 'See opportunity movement, score, and value.', icon: ChartNoAxesCombined },
      { id: 'deep-analysis', mode: 'opportunity', label: 'Deep Analysis', shortLabel: 'Analysis', description: 'Compare evidence, assumptions, risks, and next actions.', icon: FileSearch },
      { id: 'quest-lab', mode: 'opportunity', label: 'Experiments', shortLabel: 'Experiments', description: 'Design five platform-specific directions, audit algorithm signals, freeze experiments, and record decisions.', icon: Radar },
      { id: 'strategy', mode: 'opportunity', label: 'Strategy', shortLabel: 'Strategy', description: 'Build objective, thesis, scenarios, and decision gates.', icon: Target },
      { id: 'finance', mode: 'opportunity', label: 'Finance', shortLabel: 'Finance', description: 'Compare opportunity revenue, estimated expenses, and experiment costs.', icon: CircleDollarSign },
      { id: 'marketing', mode: 'opportunity', label: 'Marketing', shortLabel: 'Marketing', description: 'Choose a channel and a measurable test for an opportunity.', icon: Megaphone },
      { id: 'calendar', mode: 'opportunity', label: 'Calendar', shortLabel: 'Calendar', description: 'View actual, forecast, opportunity, and review events.', icon: CalendarDays },
      { id: 'memory', mode: 'opportunity', label: 'Decision Memory', shortLabel: 'Memory', description: 'Review prior decisions and specify what should improve.', icon: BrainCircuit },
      { id: 'maps', mode: 'opportunity', label: 'Maps', shortLabel: 'Maps', description: 'Explore local signals and location-based opportunities.', icon: MapPinned },
    ],
  },
  {
    id: 'development',
    label: 'Development',
    accent: '#68bf5d',
    icon: Code2,
    defaultTool: 'agent-lab',
    tools: [
      { id: 'agent-lab', mode: 'development', label: 'Agent Lab', shortLabel: 'Agent Lab', description: 'Create and review agents before production.', icon: Bot },
      { id: 'training-progress', mode: 'development', label: 'Training Progress', shortLabel: 'Training', description: 'Compare learning progress and readiness.', icon: Activity },
      { id: 'findings', mode: 'development', label: 'Findings', shortLabel: 'Findings', description: 'Challenge discoveries before promoting them.', icon: BrainCircuit },
      { id: 'evaluation', mode: 'development', label: 'Evaluation', shortLabel: 'Evaluation', description: 'Review reasoning, accuracy, memory, and usefulness.', icon: ClipboardCheck },
      { id: 'versions', mode: 'development', label: 'Versions', shortLabel: 'Versions', description: 'Track model instructions, memory, and version changes.', icon: History },
      { id: 'promotion-gate', mode: 'development', label: 'Promotion Gate', shortLabel: 'Promotion', description: 'Require human approval before production.', icon: ShieldCheck },
    ],
  },
  {
    id: 'workspace',
    label: 'Workspace',
    accent: '#456dbb',
    icon: Layers3,
    defaultTool: 'projects',
    tools: [
      { id: 'projects', mode: 'workspace', label: 'Projects', shortLabel: 'Projects', description: 'Organize objectives, context, and active work.', icon: FolderKanban },
      { id: 'sub-chats', mode: 'workspace', label: 'Sub Chats', shortLabel: 'Sub Chats', description: 'Separate research, pricing, outreach, and execution.', icon: Files },
      { id: 'decision-room', mode: 'workspace', label: 'Decision Room', shortLabel: 'Decision', description: 'Discuss with people and approved agents.', icon: UsersRound },
      { id: 'shared-memory', mode: 'workspace', label: 'Shared Memory', shortLabel: 'Memory', description: 'Share approved context across the workspace.', icon: Database },
      { id: 'tasks', mode: 'workspace', label: 'Tasks', shortLabel: 'Tasks', description: 'Turn decisions into clear next actions.', icon: ClipboardCheck },
    ],
  },
  {
    id: 'system',
    label: 'System',
    accent: '#e5d719',
    icon: Network,
    defaultTool: 'data-sources',
    tools: [
      { id: 'data-sources', mode: 'system', label: 'Data Sources', shortLabel: 'Sources', description: 'Manage market, news, internal, and custom data.', icon: Database },
      { id: 'api-ai', mode: 'system', label: 'API & AI', shortLabel: 'API & AI', description: 'Configure provider, model, role, and memory access.', icon: Bot },
      { id: 'integrations', mode: 'system', label: 'Integrations', shortLabel: 'Integrations', description: 'Connect Maps, Supabase, webhooks, and external tools.', icon: Link2 },
      { id: 'usage', mode: 'system', label: 'Usage', shortLabel: 'Usage', description: 'Review model, API, storage, and automation usage.', icon: Gauge },
      { id: 'settings', mode: 'system', label: 'Settings', shortLabel: 'Settings', description: 'Control workspace behavior and preferences.', icon: Settings2 },
      { id: 'trash', mode: 'system', label: 'Trash', shortLabel: 'Trash', description: 'Restore softly deleted items before permanent removal.', icon: Trash2 },
    ],
  },
];

export const TOOL_BY_ID = Object.fromEntries(
  TOOL_GROUPS.flatMap((group) => group.tools.map((tool) => [tool.id, tool])),
) as Record<ToolId, ToolDefinition>;

export const GROUP_BY_MODE = Object.fromEntries(
  TOOL_GROUPS.map((group) => [group.id, group]),
) as Record<IntelligenceMode, ToolGroupDefinition>;

export const DEFAULT_TOOL_BY_MODE = Object.fromEntries(
  TOOL_GROUPS.map((group) => [group.id, group.defaultTool]),
) as Record<IntelligenceMode, ToolId>;

export function getTool(toolId: ToolId): ToolDefinition {
  return TOOL_BY_ID[toolId];
}

export function getToolGroup(toolId: ToolId): ToolGroupDefinition {
  return GROUP_BY_MODE[TOOL_BY_ID[toolId].mode];
}
