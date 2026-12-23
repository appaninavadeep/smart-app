export type BlockType =
  | 'text'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'bullet'
  | 'numbered'
  | 'checklist'
  | 'toggle'
  | 'quote'
  | 'callout'
  | 'divider'
  | 'code'
  | 'image'
  | 'link'
  | 'file';

export interface BlockItem {
  id: string;
  type: BlockType;
  content: string;
  checked?: boolean;
  open?: boolean; // for toggle blocks
  url?: string; // for image / link / file
  caption?: string;
  language?: string; // for code blocks
  widthPct?: number; // for image resizing (40..100)
}

export interface PageComment {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface PageSnapshot {
  id: string;
  savedAt: string;
  title: string;
  blocks: BlockItem[];
}

export interface WorkspacePage {
  id: string;
  workspaceId: string;
  parentId: string | null;
  title: string;
  icon: string;
  coverGradient?: string;
  tags: string[];
  favorite: boolean;
  isFolder?: boolean;
  blocks: BlockItem[];
  comments: PageComment[];
  versions: PageSnapshot[];
  createdAt: string;
  updatedAt: string;
  lastOpenedAt: string;
}

export interface WorkspaceMember {
  id: string;
  name: string;
  email: string;
  role: 'owner' | 'editor' | 'viewer';
}

export interface Workspace {
  id: string;
  name: string;
  kind: 'personal' | 'academic' | 'professional' | 'project';
  icon: string;
  description: string;
  archived: boolean;
  favorite: boolean;
  members: WorkspaceMember[];
  createdAt: string;
  updatedAt: string;
}

export type DbPropertyType =
  | 'text'
  | 'number'
  | 'date'
  | 'status'
  | 'select'
  | 'multiselect'
  | 'checkbox'
  | 'url'
  | 'person';

export interface DbProperty {
  id: string;
  name: string;
  type: DbPropertyType;
  options?: string[];
}

export type DbViewType = 'table' | 'board' | 'calendar' | 'list' | 'gallery' | 'timeline';

export type DbPresetKind =
  | 'tasks'
  | 'projects'
  | 'notes'
  | 'habits'
  | 'goals'
  | 'study'
  | 'meetings'
  | 'journal';

export interface DbRecord {
  id: string;
  databaseId: string;
  title: string;
  values: Record<string, string | number | boolean | string[]>;
  createdAt: string;
  updatedAt: string;
}

export interface SmartDatabase {
  id: string;
  workspaceId: string;
  name: string;
  kind: DbPresetKind;
  icon: string;
  properties: DbProperty[];
  defaultView: DbViewType;
  createdAt: string;
}

export type TaskStatus =
  | 'Not Started'
  | 'To Do'
  | 'In Progress'
  | 'Under Review'
  | 'Completed'
  | 'Archived';

export type TaskPriority = 'Low' | 'Medium' | 'High' | 'Urgent';

export interface TaskSubtask {
  id: string;
  title: string;
  done: boolean;
}

export interface TaskComment {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface PlannerTask {
  id: string;
  workspaceId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  category: string;
  tags: string[];
  dueDate: string; // YYYY-MM-DD
  recurring: 'none' | 'daily' | 'weekly' | 'monthly';
  subtasks: TaskSubtask[];
  comments: TaskComment[];
  linkedPageId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceTemplate {
  id: string;
  title: string;
  category: 'Planning' | 'Study' | 'Work' | 'Personal';
  icon: string;
  description: string;
  blocks: Omit<BlockItem, 'id'>[];
  custom?: boolean;
}

export interface FocusSession {
  id: string;
  label: string;
  durationMin: number;
  completedAt: string;
}

export interface ActivityEntry {
  id: string;
  workspaceId: string;
  actor: string;
  action: string;
  createdAt: string;
}
