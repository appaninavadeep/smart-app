import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  ActivityEntry,
  BlockItem,
  DbPresetKind,
  DbProperty,
  DbRecord,
  FocusSession,
  PlannerTask,
  SmartDatabase,
  TaskPriority,
  TaskStatus,
  Workspace,
  WorkspaceMember,
  WorkspacePage,
  WorkspaceTemplate,
} from '@/types/workspace';

const uid = (prefix: string) =>
  `${prefix}-${Math.random().toString(36).slice(2, 9)}-${Date.now().toString(36).slice(-4)}`;
const nowIso = () => new Date().toISOString();
const dayPlus = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
};

export const BUILTIN_TEMPLATES: WorkspaceTemplate[] = [
  {
    id: 'tpl-daily',
    title: 'Daily Planner',
    category: 'Planning',
    icon: 'calendar',
    description: 'Top 3 priorities, time-blocked schedule, quick notes, and evening reflection.',
    blocks: [
      { type: 'h1', content: 'Daily Plan' },
      { type: 'callout', content: 'Focus rule: finish your #1 priority before checking messages.' },
      { type: 'h2', content: 'Top 3 Priorities' },
      { type: 'checklist', content: 'Complete most important deep-work block', checked: false },
      { type: 'checklist', content: 'Review goals & daily targets', checked: false },
      { type: 'checklist', content: 'Clear urgent inbox / messages', checked: false },
      { type: 'h2', content: 'Schedule' },
      { type: 'bullet', content: '09:00 – 11:00 · Deep Work Session' },
      { type: 'bullet', content: '11:30 – 13:00 · Learning & Reading' },
      { type: 'bullet', content: '14:30 – 16:30 · Execution & Meetings' },
      { type: 'h2', content: 'Evening Reflection' },
      { type: 'quote', content: 'What went well today, and what is one improvement for tomorrow?' },
    ],
  },
  {
    id: 'tpl-weekly',
    title: 'Weekly Planner',
    category: 'Planning',
    icon: 'layout',
    description: 'Weekly objectives, day-by-day checklist, and Friday review.',
    blocks: [
      { type: 'h1', content: 'Weekly Operating Plan' },
      { type: 'h2', content: 'Week Objectives' },
      { type: 'numbered', content: 'Ship key milestone on active project' },
      { type: 'numbered', content: 'Complete 5 consecutive learning sessions' },
      { type: 'divider', content: '' },
      { type: 'h2', content: 'Weekly Review Checklist' },
      { type: 'checklist', content: 'Review completed vs overdue tasks', checked: false },
      { type: 'checklist', content: 'Schedule next week priorities', checked: false },
    ],
  },
  {
    id: 'tpl-monthly',
    title: 'Monthly Planner',
    category: 'Planning',
    icon: 'target',
    description: 'Big-picture monthly goals, milestones, and retrospective.',
    blocks: [
      { type: 'h1', content: 'Monthly Roadmap' },
      { type: 'callout', content: 'Limit yourself to 3 major outcomes this month.' },
      { type: 'h2', content: 'Core Outcomes' },
      { type: 'checklist', content: 'Outcome 1:', checked: false },
      { type: 'checklist', content: 'Outcome 2:', checked: false },
      { type: 'checklist', content: 'Outcome 3:', checked: false },
    ],
  },
  {
    id: 'tpl-student',
    title: 'Student Dashboard',
    category: 'Study',
    icon: 'graduation',
    description: 'Central hub for courses, assignments, lecture notes, and exam prep.',
    blocks: [
      { type: 'h1', content: 'Student Command Hub' },
      { type: 'h2', content: 'Active Courses' },
      { type: 'bullet', content: 'Data Structures & Algorithms' },
      { type: 'bullet', content: 'Operating Systems' },
      { type: 'bullet', content: 'Database Management' },
      { type: 'h2', content: 'This Week Assignments' },
      { type: 'checklist', content: 'Submit lab report', checked: false },
      { type: 'checklist', content: 'Practice 10 SQL queries', checked: false },
    ],
  },
  {
    id: 'tpl-study',
    title: 'Study Planner',
    category: 'Study',
    icon: 'book',
    description: 'Active recall session outline with key concepts, summary, and quiz questions.',
    blocks: [
      { type: 'h1', content: 'Study Session Notes' },
      { type: 'callout', content: 'Use active recall: write questions first, then answer without peeking.' },
      { type: 'h2', content: 'Core Concepts' },
      { type: 'toggle', content: 'Concept 1 — Click to expand details', open: true },
      { type: 'h2', content: 'Practice Questions' },
      { type: 'checklist', content: 'Explain the main idea in your own words', checked: false },
    ],
  },
  {
    id: 'tpl-exam',
    title: 'Exam Preparation',
    category: 'Study',
    icon: 'award',
    description: 'Chapter coverage tracker, weak areas, formula sheet, and mock test log.',
    blocks: [
      { type: 'h1', content: 'Exam Preparation Plan' },
      { type: 'h2', content: 'High-Priority Chapters' },
      { type: 'checklist', content: 'Chapter 1 — Revised', checked: false },
      { type: 'checklist', content: 'Chapter 2 — Past papers done', checked: false },
      { type: 'h2', content: 'Weak Areas to Fix' },
      { type: 'bullet', content: 'Add tricky concepts here' },
    ],
  },
  {
    id: 'tpl-assignment',
    title: 'Assignment Tracker',
    category: 'Study',
    icon: 'clipboard',
    description: 'Track submission milestones, rubric checks, and reference links.',
    blocks: [
      { type: 'h1', content: 'Assignment Brief & Tracker' },
      { type: 'h2', content: 'Requirements Checklist' },
      { type: 'checklist', content: 'Read rubric & formatting rules', checked: false },
      { type: 'checklist', content: 'Complete first draft', checked: false },
      { type: 'checklist', content: 'Proofread & submit before deadline', checked: false },
    ],
  },
  {
    id: 'tpl-project',
    title: 'Project Management',
    category: 'Work',
    icon: 'briefcase',
    description: 'Scope, milestones, risks, owners, and release checklist.',
    blocks: [
      { type: 'h1', content: 'Project Spec & Delivery' },
      { type: 'callout', content: 'Goal: define clear success metrics and ship in small increments.' },
      { type: 'h2', content: 'Milestones' },
      { type: 'checklist', content: 'Discovery & requirements', checked: true },
      { type: 'checklist', content: 'Core implementation', checked: false },
      { type: 'checklist', content: 'QA & launch review', checked: false },
    ],
  },
  {
    id: 'tpl-habit',
    title: 'Habit Tracker',
    category: 'Personal',
    icon: 'flame',
    description: 'Daily cue-routine-reward habit checklist and weekly streak notes.',
    blocks: [
      { type: 'h1', content: 'Habit Tracker' },
      { type: 'checklist', content: 'Morning hydration & stretch', checked: false },
      { type: 'checklist', content: '30 min focused reading', checked: false },
      { type: 'checklist', content: '20 min language practice', checked: false },
      { type: 'checklist', content: 'Evening planning (5 min)', checked: false },
    ],
  },
  {
    id: 'tpl-goal',
    title: 'Goal Tracker',
    category: 'Planning',
    icon: 'flag',
    description: 'Outcome, why it matters, measurable milestones, and next action.',
    blocks: [
      { type: 'h1', content: 'Goal Blueprint' },
      { type: 'quote', content: 'Why this goal matters to me:' },
      { type: 'h2', content: 'Milestones' },
      { type: 'checklist', content: '25% milestone', checked: false },
      { type: 'checklist', content: '50% milestone', checked: false },
      { type: 'checklist', content: '100% completion', checked: false },
    ],
  },
  {
    id: 'tpl-meeting',
    title: 'Meeting Notes',
    category: 'Work',
    icon: 'users',
    description: 'Agenda, attendees, key decisions, and assigned action items.',
    blocks: [
      { type: 'h1', content: 'Meeting Notes' },
      { type: 'bullet', content: 'Date & Attendees:' },
      { type: 'h2', content: 'Key Decisions' },
      { type: 'numbered', content: 'Decision 1:' },
      { type: 'h2', content: 'Action Items' },
      { type: 'checklist', content: 'Follow up with owner & due date', checked: false },
    ],
  },
  {
    id: 'tpl-journal',
    title: 'Personal Journal',
    category: 'Personal',
    icon: 'feather',
    description: 'Gratitude prompts, energy check-in, and open reflection.',
    blocks: [
      { type: 'h1', content: 'Daily Journal' },
      { type: 'quote', content: 'Three things I am grateful for today...' },
      { type: 'text', content: 'Write freely about what is on your mind.' },
    ],
  },
  {
    id: 'tpl-reading',
    title: 'Reading List',
    category: 'Personal',
    icon: 'bookmark',
    description: 'Books, articles, key highlights, and takeaways.',
    blocks: [
      { type: 'h1', content: 'Reading List & Highlights' },
      { type: 'h2', content: 'Currently Reading' },
      { type: 'bullet', content: 'Book title — Author (Chapter / Page)' },
      { type: 'h2', content: 'Top Takeaways' },
      { type: 'quote', content: 'Save memorable passages here.' },
    ],
  },
  {
    id: 'tpl-expense',
    title: 'Expense Tracker',
    category: 'Personal',
    icon: 'wallet',
    description: 'Monthly budget summary, fixed costs, and savings target.',
    blocks: [
      { type: 'h1', content: 'Monthly Expense Overview' },
      { type: 'bullet', content: 'Income / Budget:' },
      { type: 'bullet', content: 'Fixed expenses (rent, utilities, subscriptions):' },
      { type: 'bullet', content: 'Savings goal:' },
    ],
  },
  {
    id: 'tpl-content',
    title: 'Content Calendar',
    category: 'Work',
    icon: 'sparkles',
    description: 'Ideas backlog, draft pipeline, and publishing schedule.',
    blocks: [
      { type: 'h1', content: 'Content Calendar' },
      { type: 'h2', content: 'Ideas' },
      { type: 'bullet', content: 'Topic idea 1 — target format' },
      { type: 'h2', content: 'Publishing Checklist' },
      { type: 'checklist', content: 'Draft written', checked: false },
      { type: 'checklist', content: 'Visuals prepared', checked: false },
      { type: 'checklist', content: 'Published & shared', checked: false },
    ],
  },
];

const seedWorkspaces: Workspace[] = [
  {
    id: 'ws-personal',
    name: 'Personal',
    kind: 'personal',
    icon: 'home',
    description: 'Daily life, habits, journal, and personal goals.',
    archived: false,
    favorite: true,
    members: [{ id: 'm-1', name: 'You', email: 'owner@zenvora.app', role: 'owner' }],
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
  {
    id: 'ws-academic',
    name: 'Academic',
    kind: 'academic',
    icon: 'graduation',
    description: 'Course notes, exam prep, assignments, and study plans.',
    archived: false,
    favorite: false,
    members: [{ id: 'm-1', name: 'You', email: 'owner@zenvora.app', role: 'owner' }],
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
  {
    id: 'ws-work',
    name: 'Professional',
    kind: 'professional',
    icon: 'briefcase',
    description: 'Projects, sprints, meeting notes, and roadmaps.',
    archived: false,
    favorite: false,
    members: [{ id: 'm-1', name: 'You', email: 'owner@zenvora.app', role: 'owner' }],
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
];

const seedPages: WorkspacePage[] = [
  {
    id: 'pg-welcome',
    workspaceId: 'ws-personal',
    parentId: null,
    title: 'Welcome to Smart Workspace',
    icon: 'sparkles',
    tags: ['guide', 'getting-started'],
    favorite: true,
    blocks: [
      { id: 'sb-1', type: 'h1', content: 'Your Unified Workspace' },
      {
        id: 'sb-2',
        type: 'callout',
        content: 'Type / inside any block to open the Slash Command menu, or press Ctrl+K to search everywhere.',
      },
      { id: 'sb-3', type: 'h2', content: 'Quick Start' },
      { id: 'sb-4', type: 'checklist', content: 'Create a workspace or nested page in the left sidebar', checked: false },
      { id: 'sb-5', type: 'checklist', content: 'Try the Databases tab for Table, Board, Calendar, List, Gallery & Timeline views', checked: false },
      { id: 'sb-6', type: 'checklist', content: 'Link pages using [[Page Title]] to build automatic backlinks', checked: false },
      { id: 'sb-7', type: 'quote', content: 'Small consistent progress compounds faster than occasional bursts.' },
    ],
    comments: [],
    versions: [],
    createdAt: nowIso(),
    updatedAt: nowIso(),
    lastOpenedAt: nowIso(),
  },
  {
    id: 'pg-study-hub',
    workspaceId: 'ws-academic',
    parentId: null,
    title: 'Exam Prep Notes',
    icon: 'book',
    tags: ['study', 'exams'],
    favorite: false,
    blocks: [
      { id: 'sb-8', type: 'h1', content: 'Exam Strategy' },
      { id: 'sb-9', type: 'text', content: 'Linked with [[Welcome to Smart Workspace]] for daily study scheduling.' },
      { id: 'sb-10', type: 'code', language: 'python', content: '# Quick binary search template\ndef search(nums, target):\n    lo, hi = 0, len(nums) - 1\n    while lo <= hi:\n        mid = (lo + hi) // 2\n        if nums[mid] == target:\n            return mid\n        lo, hi = (mid + 1, hi) if nums[mid] < target else (lo, mid - 1)\n    return -1' },
    ],
    comments: [],
    versions: [],
    createdAt: nowIso(),
    updatedAt: nowIso(),
    lastOpenedAt: nowIso(),
  },
];

const seedDatabases: SmartDatabase[] = [
  {
    id: 'db-tasks',
    workspaceId: 'ws-personal',
    name: 'Master Projects & Tasks',
    kind: 'projects',
    icon: 'database',
    defaultView: 'table',
    properties: [
      {
        id: 'p-status',
        name: 'Status',
        type: 'status',
        options: ['Not Started', 'To Do', 'In Progress', 'Under Review', 'Completed', 'Archived'],
      },
      { id: 'p-priority', name: 'Priority', type: 'select', options: ['Low', 'Medium', 'High', 'Urgent'] },
      { id: 'p-due', name: 'Due Date', type: 'date' },
      { id: 'p-owner', name: 'Owner', type: 'person' },
      { id: 'p-tags', name: 'Tags', type: 'multiselect', options: ['Study', 'Work', 'Personal', 'Health'] },
      { id: 'p-done', name: 'Verified', type: 'checkbox' },
      { id: 'p-url', name: 'Link', type: 'url' },
      { id: 'p-score', name: 'Progress %', type: 'number' },
    ],
    createdAt: nowIso(),
  },
];

const seedRecords: DbRecord[] = [
  {
    id: 'rec-1',
    databaseId: 'db-tasks',
    title: 'Design personal study roadmap',
    values: {
      'p-status': 'In Progress',
      'p-priority': 'High',
      'p-due': dayPlus(2),
      'p-owner': 'You',
      'p-tags': ['Study'],
      'p-done': false,
      'p-score': 65,
    },
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
  {
    id: 'rec-2',
    databaseId: 'db-tasks',
    title: 'Finish 500-page reading challenge',
    values: {
      'p-status': 'To Do',
      'p-priority': 'Medium',
      'p-due': dayPlus(7),
      'p-owner': 'You',
      'p-tags': ['Personal'],
      'p-done': false,
      'p-score': 30,
    },
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
  {
    id: 'rec-3',
    databaseId: 'db-tasks',
    title: 'Weekly review & habit audit',
    values: {
      'p-status': 'Completed',
      'p-priority': 'Low',
      'p-due': dayPlus(-1),
      'p-owner': 'You',
      'p-tags': ['Health', 'Personal'],
      'p-done': true,
      'p-score': 100,
    },
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
];

const seedTasks: PlannerTask[] = [
  {
    id: 'task-1',
    workspaceId: 'ws-personal',
    title: 'Complete morning deep-work sprint',
    description: 'Focus 90 minutes on top priority goal without notifications.',
    status: 'In Progress',
    priority: 'High',
    category: 'Focus',
    tags: ['deep-work', 'daily'],
    dueDate: dayPlus(0),
    recurring: 'daily',
    subtasks: [
      { id: 'st-1', title: 'Outline deliverables', done: true },
      { id: 'st-2', title: 'Finish draft section', done: false },
    ],
    comments: [],
    linkedPageId: 'pg-welcome',
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
  {
    id: 'task-2',
    workspaceId: 'ws-academic',
    title: 'Revise algorithms chapter 4',
    description: 'Summarize key recurrences and solve 5 practice problems.',
    status: 'To Do',
    priority: 'Urgent',
    category: 'Study',
    tags: ['exams', 'cs'],
    dueDate: dayPlus(1),
    recurring: 'none',
    subtasks: [],
    comments: [],
    linkedPageId: 'pg-study-hub',
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
  {
    id: 'task-3',
    workspaceId: 'ws-work',
    title: 'Prepare weekly status summary',
    description: 'Highlight wins, blockers, and next week milestones.',
    status: 'Under Review',
    priority: 'Medium',
    category: 'Work',
    tags: ['weekly'],
    dueDate: dayPlus(3),
    recurring: 'weekly',
    subtasks: [],
    comments: [],
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
];

interface WorkspaceState {
  workspaces: Workspace[];
  activeWorkspaceId: string;
  pages: WorkspacePage[];
  activePageId: string | null;
  databases: SmartDatabase[];
  activeDatabaseId: string | null;
  records: DbRecord[];
  tasks: PlannerTask[];
  customTemplates: WorkspaceTemplate[];
  focusSessions: FocusSession[];
  recentSearches: string[];
  activity: ActivityEntry[];

  // Workspaces
  setActiveWorkspace: (id: string) => void;
  addWorkspace: (input: { name: string; kind: Workspace['kind']; icon?: string; description?: string }) => string;
  updateWorkspace: (id: string, patch: Partial<Workspace>) => void;
  duplicateWorkspace: (id: string) => string | null;
  deleteWorkspace: (id: string) => void;
  addMember: (workspaceId: string, member: Omit<WorkspaceMember, 'id'>) => void;
  removeMember: (workspaceId: string, memberId: string) => void;

  // Pages & blocks
  setActivePage: (id: string | null) => void;
  addPage: (input: { workspaceId: string; parentId?: string | null; title?: string; icon?: string; isFolder?: boolean; blocks?: Omit<BlockItem, 'id'>[] }) => string;
  updatePage: (id: string, patch: Partial<WorkspacePage>) => void;
  deletePage: (id: string) => void;
  savePageSnapshot: (id: string) => void;
  restorePageSnapshot: (pageId: string, snapshotId: string) => void;
  addPageComment: (pageId: string, author: string, text: string) => void;

  // Databases
  setActiveDatabase: (id: string | null) => void;
  addDatabase: (workspaceId: string, name: string, kind: DbPresetKind) => string;
  updateDatabase: (id: string, patch: Partial<SmartDatabase>) => void;
  addDatabaseProperty: (dbId: string, prop: Omit<DbProperty, 'id'>) => void;
  addRecord: (dbId: string, title: string, values?: DbRecord['values']) => string;
  updateRecord: (id: string, patch: Partial<DbRecord>) => void;
  duplicateRecord: (id: string) => void;
  deleteRecord: (id: string) => void;

  // Tasks
  addTask: (input: Omit<PlannerTask, 'id' | 'createdAt' | 'updatedAt'>) => string;
  updateTask: (id: string, patch: Partial<PlannerTask>) => void;
  deleteTask: (id: string) => void;
  moveTaskStatus: (id: string, status: TaskStatus) => void;
  addTaskComment: (taskId: string, author: string, text: string) => void;

  // Templates
  savePageAsTemplate: (pageId: string, category: WorkspaceTemplate['category']) => void;
  deleteCustomTemplate: (id: string) => void;

  // Focus & Search
  logFocusSession: (label: string, durationMin: number) => void;
  addRecentSearch: (q: string) => void;
  logActivity: (workspaceId: string, action: string, actor?: string) => void;

  // Cloud Sync Hydration / Reset
  hydrateWorkspaceState: (payload: Partial<SerializableWorkspaceState>) => void;
  resetWorkspaceState: () => void;
}

export interface SerializableWorkspaceState {
  workspaces: Workspace[];
  activeWorkspaceId: string;
  pages: WorkspacePage[];
  activePageId: string | null;
  databases: SmartDatabase[];
  activeDatabaseId: string | null;
  records: DbRecord[];
  tasks: PlannerTask[];
  customTemplates: WorkspaceTemplate[];
  focusSessions: FocusSession[];
  recentSearches: string[];
  activity: ActivityEntry[];
}

export function extractSerializableWorkspaceState(s: WorkspaceState): SerializableWorkspaceState {
  return {
    workspaces: s.workspaces,
    activeWorkspaceId: s.activeWorkspaceId,
    pages: s.pages,
    activePageId: s.activePageId,
    databases: s.databases,
    activeDatabaseId: s.activeDatabaseId,
    records: s.records,
    tasks: s.tasks,
    customTemplates: s.customTemplates,
    focusSessions: s.focusSessions,
    recentSearches: s.recentSearches,
    activity: s.activity,
  };
}

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set, get) => ({
      workspaces: seedWorkspaces,
      activeWorkspaceId: 'ws-personal',
      pages: seedPages,
      activePageId: 'pg-welcome',
      databases: seedDatabases,
      activeDatabaseId: 'db-tasks',
      records: seedRecords,
      tasks: seedTasks,
      customTemplates: [],
      focusSessions: [],
      recentSearches: [],
      activity: [
        {
          id: 'act-1',
          workspaceId: 'ws-personal',
          actor: 'You',
          action: 'Initialized Smart Workspace with starter pages & database',
          createdAt: nowIso(),
        },
      ],

      setActiveWorkspace: (id) => {
        const wsPages = get().pages.filter((p) => p.workspaceId === id);
        const wsDbs = get().databases.filter((d) => d.workspaceId === id);
        set({
          activeWorkspaceId: id,
          activePageId: wsPages[0]?.id ?? null,
          activeDatabaseId: wsDbs[0]?.id ?? null,
        });
      },

      addWorkspace: ({ name, kind, icon = 'folder', description = '' }) => {
        const id = uid('ws');
        const ws: Workspace = {
          id,
          name: name.trim() || 'Untitled Workspace',
          kind,
          icon,
          description,
          archived: false,
          favorite: false,
          members: [{ id: uid('m'), name: 'You', email: 'owner@zenvora.app', role: 'owner' }],
          createdAt: nowIso(),
          updatedAt: nowIso(),
        };
        set((s) => ({
          workspaces: [...s.workspaces, ws],
          activeWorkspaceId: id,
        }));
        get().logActivity(id, `Created workspace "${ws.name}"`);
        return id;
      },

      updateWorkspace: (id, patch) => {
        set((s) => ({
          workspaces: s.workspaces.map((w) =>
            w.id === id ? { ...w, ...patch, updatedAt: nowIso() } : w
          ),
        }));
      },

      duplicateWorkspace: (id) => {
        const src = get().workspaces.find((w) => w.id === id);
        if (!src) return null;
        const newId = uid('ws');
        const copy: Workspace = {
          ...src,
          id: newId,
          name: `${src.name} (Copy)`,
          createdAt: nowIso(),
          updatedAt: nowIso(),
        };
        const copiedPages = get()
          .pages.filter((p) => p.workspaceId === id)
          .map((p) => ({
            ...p,
            id: uid('pg'),
            workspaceId: newId,
            createdAt: nowIso(),
            updatedAt: nowIso(),
          }));
        set((s) => ({
          workspaces: [...s.workspaces, copy],
          pages: [...s.pages, ...copiedPages],
          activeWorkspaceId: newId,
          activePageId: copiedPages[0]?.id ?? null,
        }));
        return newId;
      },

      deleteWorkspace: (id) => {
        const remaining = get().workspaces.filter((w) => w.id !== id);
        if (remaining.length === 0) return;
        set((s) => ({
          workspaces: remaining,
          pages: s.pages.filter((p) => p.workspaceId !== id),
          databases: s.databases.filter((d) => d.workspaceId !== id),
          tasks: s.tasks.filter((t) => t.workspaceId !== id),
          activeWorkspaceId: s.activeWorkspaceId === id ? remaining[0].id : s.activeWorkspaceId,
          activePageId:
            s.activeWorkspaceId === id
              ? s.pages.find((p) => p.workspaceId === remaining[0].id)?.id ?? null
              : s.activePageId,
        }));
      },

      addMember: (workspaceId, member) => {
        set((s) => ({
          workspaces: s.workspaces.map((w) =>
            w.id === workspaceId
              ? { ...w, members: [...w.members, { ...member, id: uid('m') }] }
              : w
          ),
        }));
        get().logActivity(workspaceId, `Invited ${member.email} as ${member.role}`);
      },

      removeMember: (workspaceId, memberId) => {
        set((s) => ({
          workspaces: s.workspaces.map((w) =>
            w.id === workspaceId
              ? { ...w, members: w.members.filter((m) => m.id !== memberId) }
              : w
          ),
        }));
      },

      setActivePage: (id) => {
        if (id) {
          set((s) => ({
            activePageId: id,
            pages: s.pages.map((p) =>
              p.id === id ? { ...p, lastOpenedAt: nowIso() } : p
            ),
          }));
        } else {
          set({ activePageId: null });
        }
      },

      addPage: ({ workspaceId, parentId = null, title = 'Untitled Page', icon = 'file', isFolder = false, blocks }) => {
        const id = uid('pg');
        const initialBlocks: BlockItem[] = (blocks ?? [{ type: 'text', content: '' }]).map((b) => ({
          ...b,
          id: uid('blk'),
        }));
        const page: WorkspacePage = {
          id,
          workspaceId,
          parentId,
          title,
          icon,
          tags: [],
          favorite: false,
          isFolder,
          blocks: initialBlocks,
          comments: [],
          versions: [],
          createdAt: nowIso(),
          updatedAt: nowIso(),
          lastOpenedAt: nowIso(),
        };
        set((s) => ({
          pages: [page, ...s.pages],
          activePageId: isFolder ? s.activePageId : id,
        }));
        get().logActivity(workspaceId, `Created ${isFolder ? 'folder' : 'page'} "${title}"`);
        return id;
      },

      updatePage: (id, patch) => {
        set((s) => ({
          pages: s.pages.map((p) =>
            p.id === id ? { ...p, ...patch, updatedAt: nowIso() } : p
          ),
        }));
      },

      deletePage: (id) => {
        set((s) => {
          const nextPages = s.pages.filter((p) => p.id !== id && p.parentId !== id);
          return {
            pages: nextPages,
            activePageId: s.activePageId === id ? nextPages[0]?.id ?? null : s.activePageId,
          };
        });
      },

      savePageSnapshot: (id) => {
        set((s) => ({
          pages: s.pages.map((p) =>
            p.id === id
              ? {
                  ...p,
                  versions: [
                    {
                      id: uid('ver'),
                      savedAt: nowIso(),
                      title: p.title,
                      blocks: JSON.parse(JSON.stringify(p.blocks)),
                    },
                    ...p.versions.slice(0, 14),
                  ],
                }
              : p
          ),
        }));
      },

      restorePageSnapshot: (pageId, snapshotId) => {
        set((s) => ({
          pages: s.pages.map((p) => {
            if (p.id !== pageId) return p;
            const snap = p.versions.find((v) => v.id === snapshotId);
            if (!snap) return p;
            return {
              ...p,
              title: snap.title,
              blocks: JSON.parse(JSON.stringify(snap.blocks)),
              updatedAt: nowIso(),
            };
          }),
        }));
      },

      addPageComment: (pageId, author, text) => {
        const clean = text.trim();
        if (!clean) return;
        set((s) => ({
          pages: s.pages.map((p) =>
            p.id === pageId
              ? {
                  ...p,
                  comments: [
                    ...p.comments,
                    { id: uid('cmt'), author, text: clean, createdAt: nowIso() },
                  ],
                }
              : p
          ),
        }));
      },

      setActiveDatabase: (id) => set({ activeDatabaseId: id }),

      addDatabase: (workspaceId, name, kind) => {
        const id = uid('db');
        const props: DbProperty[] = [
          {
            id: 'p-status',
            name: 'Status',
            type: 'status',
            options: ['Not Started', 'To Do', 'In Progress', 'Under Review', 'Completed', 'Archived'],
          },
          { id: 'p-priority', name: 'Priority', type: 'select', options: ['Low', 'Medium', 'High', 'Urgent'] },
          { id: 'p-due', name: 'Date', type: 'date' },
          { id: 'p-tags', name: 'Tags', type: 'multiselect', options: ['Focus', 'Study', 'Work', 'Personal'] },
          { id: 'p-done', name: 'Done', type: 'checkbox' },
        ];
        const db: SmartDatabase = {
          id,
          workspaceId,
          name: name.trim() || `${kind} Database`,
          kind,
          icon: 'database',
          properties: props,
          defaultView: kind === 'notes' ? 'gallery' : kind === 'meetings' ? 'calendar' : 'table',
          createdAt: nowIso(),
        };
        set((s) => ({
          databases: [...s.databases, db],
          activeDatabaseId: id,
        }));
        get().logActivity(workspaceId, `Created database "${db.name}"`);
        return id;
      },

      updateDatabase: (id, patch) => {
        set((s) => ({
          databases: s.databases.map((d) => (d.id === id ? { ...d, ...patch } : d)),
        }));
      },

      addDatabaseProperty: (dbId, prop) => {
        const newProp: DbProperty = { ...prop, id: uid('prop') };
        set((s) => ({
          databases: s.databases.map((d) =>
            d.id === dbId ? { ...d, properties: [...d.properties, newProp] } : d
          ),
        }));
      },

      addRecord: (dbId, title, values = {}) => {
        const id = uid('rec');
        const rec: DbRecord = {
          id,
          databaseId: dbId,
          title: title.trim() || 'Untitled Entry',
          values,
          createdAt: nowIso(),
          updatedAt: nowIso(),
        };
        set((s) => ({ records: [rec, ...s.records] }));
        return id;
      },

      updateRecord: (id, patch) => {
        set((s) => ({
          records: s.records.map((r) =>
            r.id === id ? { ...r, ...patch, updatedAt: nowIso() } : r
          ),
        }));
      },

      duplicateRecord: (id) => {
        const src = get().records.find((r) => r.id === id);
        if (!src) return;
        const copy: DbRecord = {
          ...src,
          id: uid('rec'),
          title: `${src.title} (Copy)`,
          values: JSON.parse(JSON.stringify(src.values)),
          createdAt: nowIso(),
          updatedAt: nowIso(),
        };
        set((s) => ({ records: [copy, ...s.records] }));
      },

      deleteRecord: (id) => {
        set((s) => ({ records: s.records.filter((r) => r.id !== id) }));
      },

      addTask: (input) => {
        const id = uid('task');
        const task: PlannerTask = {
          ...input,
          id,
          createdAt: nowIso(),
          updatedAt: nowIso(),
        };
        set((s) => ({ tasks: [task, ...s.tasks] }));
        get().logActivity(input.workspaceId, `Added task "${task.title}"`);
        return id;
      },

      updateTask: (id, patch) => {
        set((s) => ({
          tasks: s.tasks.map((t) =>
            t.id === id ? { ...t, ...patch, updatedAt: nowIso() } : t
          ),
        }));
      },

      deleteTask: (id) => {
        set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) }));
      },

      moveTaskStatus: (id, status) => {
        set((s) => ({
          tasks: s.tasks.map((t) =>
            t.id === id ? { ...t, status, updatedAt: nowIso() } : t
          ),
        }));
      },

      addTaskComment: (taskId, author, text) => {
        const clean = text.trim();
        if (!clean) return;
        set((s) => ({
          tasks: s.tasks.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  comments: [
                    ...t.comments,
                    { id: uid('tc'), author, text: clean, createdAt: nowIso() },
                  ],
                }
              : t
          ),
        }));
      },

      savePageAsTemplate: (pageId, category) => {
        const page = get().pages.find((p) => p.id === pageId);
        if (!page) return;
        const tpl: WorkspaceTemplate = {
          id: uid('tpl'),
          title: page.title,
          category,
          icon: page.icon,
          description: `Saved from page "${page.title}"`,
          blocks: page.blocks.map(({ id: _id, ...rest }) => rest),
          custom: true,
        };
        set((s) => ({ customTemplates: [tpl, ...s.customTemplates] }));
      },

      deleteCustomTemplate: (id) => {
        set((s) => ({ customTemplates: s.customTemplates.filter((t) => t.id !== id) }));
      },

      logFocusSession: (label, durationMin) => {
        set((s) => ({
          focusSessions: [
            { id: uid('fs'), label, durationMin, completedAt: nowIso() },
            ...s.focusSessions.slice(0, 49),
          ],
        }));
      },

      addRecentSearch: (q) => {
        const clean = q.trim();
        if (!clean) return;
        set((s) => ({
          recentSearches: [clean, ...s.recentSearches.filter((x) => x !== clean)].slice(0, 8),
        }));
      },

      logActivity: (workspaceId, action, actor = 'You') => {
        set((s) => ({
          activity: [
            { id: uid('act'), workspaceId, actor, action, createdAt: nowIso() },
            ...s.activity.slice(0, 59),
          ],
        }));
      },

      hydrateWorkspaceState: (payload) => {
        set((s) => ({
          workspaces: Array.isArray(payload.workspaces) && payload.workspaces.length > 0 ? payload.workspaces : s.workspaces,
          activeWorkspaceId: typeof payload.activeWorkspaceId === 'string' ? payload.activeWorkspaceId : s.activeWorkspaceId,
          pages: Array.isArray(payload.pages) ? payload.pages : s.pages,
          activePageId: payload.activePageId !== undefined ? payload.activePageId : s.activePageId,
          databases: Array.isArray(payload.databases) ? payload.databases : s.databases,
          activeDatabaseId: payload.activeDatabaseId !== undefined ? payload.activeDatabaseId : s.activeDatabaseId,
          records: Array.isArray(payload.records) ? payload.records : s.records,
          tasks: Array.isArray(payload.tasks) ? payload.tasks : s.tasks,
          customTemplates: Array.isArray(payload.customTemplates) ? payload.customTemplates : s.customTemplates,
          focusSessions: Array.isArray(payload.focusSessions) ? payload.focusSessions : s.focusSessions,
          recentSearches: Array.isArray(payload.recentSearches) ? payload.recentSearches : s.recentSearches,
          activity: Array.isArray(payload.activity) ? payload.activity : s.activity,
        }));
      },

      resetWorkspaceState: () => {
        set({
          workspaces: seedWorkspaces,
          activeWorkspaceId: 'ws-personal',
          pages: seedPages,
          activePageId: 'pg-welcome',
          databases: seedDatabases,
          activeDatabaseId: 'db-tasks',
          records: seedRecords,
          tasks: seedTasks,
          customTemplates: [],
          focusSessions: [],
          recentSearches: [],
          activity: [
            {
              id: 'act-1',
              workspaceId: 'ws-personal',
              actor: 'You',
              action: 'Initialized Smart Workspace with starter pages & database',
              createdAt: nowIso(),
            },
          ],
        });
      },
    }),
    { name: 'slh-workspace-v1' }
  )
);

export const TASK_STATUSES: TaskStatus[] = [
  'Not Started',
  'To Do',
  'In Progress',
  'Under Review',
  'Completed',
  'Archived',
];

export const TASK_PRIORITIES: TaskPriority[] = ['Low', 'Medium', 'High', 'Urgent'];

