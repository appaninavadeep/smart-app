import React, { useMemo, useState } from 'react';
import {
  Archive,
  Copy,
  FilePlus2,
  Folder,
  FolderPlus,
  Plus,
  Star,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useWorkspaceStore } from '@/stores/useWorkspaceStore';
import { BlockEditor } from './BlockEditor';
import { SoapBubbleButton, SoapBubbleIconButton, SoapBubbleSurface } from '@/components/soap-bubble';
import type { Workspace, WorkspaceMember } from '@/types/workspace';

export const WorkspaceStudio: React.FC<{ onNotify: (msg: string) => void }> = ({ onNotify }) => {
  const workspaces = useWorkspaceStore((s) => s.workspaces);
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const pages = useWorkspaceStore((s) => s.pages);
  const activePageId = useWorkspaceStore((s) => s.activePageId);
  const activity = useWorkspaceStore((s) => s.activity);

  const setActiveWorkspace = useWorkspaceStore((s) => s.setActiveWorkspace);
  const addWorkspace = useWorkspaceStore((s) => s.addWorkspace);
  const updateWorkspace = useWorkspaceStore((s) => s.updateWorkspace);
  const duplicateWorkspace = useWorkspaceStore((s) => s.duplicateWorkspace);
  const deleteWorkspace = useWorkspaceStore((s) => s.deleteWorkspace);
  const addMember = useWorkspaceStore((s) => s.addMember);
  const removeMember = useWorkspaceStore((s) => s.removeMember);
  const setActivePage = useWorkspaceStore((s) => s.setActivePage);
  const addPage = useWorkspaceStore((s) => s.addPage);
  const deletePage = useWorkspaceStore((s) => s.deletePage);

  const [newWsName, setNewWsName] = useState('');
  const [newWsKind, setNewWsKind] = useState<Workspace['kind']>('project');
  const [showNewWs, setShowNewWs] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<WorkspaceMember['role']>('editor');

  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const wsPages = useMemo(
    () => pages.filter((p) => p.workspaceId === activeWs?.id),
    [pages, activeWs?.id]
  );
  const activePage = wsPages.find((p) => p.id === activePageId) ?? wsPages.find((p) => !p.isFolder) ?? null;
  const favPages = useMemo(() => wsPages.filter((p) => p.favorite), [wsPages]);
  const recentPages = useMemo(
    () => [...wsPages].sort((a, b) => b.lastOpenedAt.localeCompare(a.lastOpenedAt)).slice(0, 4),
    [wsPages]
  );
  const wsActivity = useMemo(
    () => activity.filter((a) => a.workspaceId === activeWs?.id).slice(0, 5),
    [activity, activeWs?.id]
  );

  return (
    <div className="grid gap-4 lg:grid-cols-[270px_minmax(0,1fr)]">
      {/* Left Sidebar: Workspaces & Nested Pages */}
      <aside className="space-y-4">
        <SoapBubbleSurface radius={20} className="p-3.5 space-y-3">
          <div className="relative z-10 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--fg-secondary)]">
              Workspaces
            </span>
            <SoapBubbleIconButton
              aria-label="New workspace"
              onClick={() => setShowNewWs((v) => !v)}
              className="h-7 w-7"
            >
              <Plus className="h-3.5 w-3.5" />
            </SoapBubbleIconButton>
          </div>

          {showNewWs && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newWsName.trim()) return;
                addWorkspace({ name: newWsName, kind: newWsKind });
                setNewWsName('');
                setShowNewWs(false);
                onNotify('Workspace created!');
              }}
              className="relative z-10 space-y-2 rounded-xl border border-white/10 bg-black/25 p-2.5"
            >
              <input
                value={newWsName}
                onChange={(e) => setNewWsName(e.target.value)}
                placeholder="Workspace name..."
                className="w-full rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5 text-xs focus:outline-none"
              />
              <select
                value={newWsKind}
                onChange={(e) => setNewWsKind(e.target.value as Workspace['kind'])}
                className="w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs"
              >
                <option value="personal">Personal</option>
                <option value="academic">Academic</option>
                <option value="professional">Professional</option>
                <option value="project">Project</option>
              </select>
              <SoapBubbleButton type="submit" className="w-full h-8 text-xs font-semibold">
                Create Workspace
              </SoapBubbleButton>
            </form>
          )}

          <div className="relative z-10 space-y-1">
            {workspaces.filter((w) => !w.archived).map((w) => (
              <div
                key={w.id}
                className={`flex items-center justify-between gap-1 rounded-xl px-2.5 py-2 text-xs transition ${
                  w.id === activeWs?.id
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/35'
                    : 'hover:bg-white/5 text-[var(--fg-body)] border border-transparent'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveWorkspace(w.id)}
                  className="flex-1 text-left font-semibold truncate"
                >
                  {w.name}
                </button>
                <span className="text-[9px] uppercase tracking-wider text-[var(--fg-secondary)]">{w.kind}</span>
              </div>
            ))}
          </div>

          {activeWs && (
            <div className="relative z-10 flex flex-wrap gap-1 border-t border-white/10 pt-2.5">
              <button
                type="button"
                onClick={() => {
                  duplicateWorkspace(activeWs.id);
                  onNotify('Workspace duplicated.');
                }}
                title="Duplicate workspace"
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1 text-[10px] hover:border-cyan-400/40"
              >
                <Copy className="h-3 w-3" /> Copy
              </button>
              <button
                type="button"
                onClick={() => {
                  updateWorkspace(activeWs.id, { archived: !activeWs.archived });
                  onNotify('Workspace archived.');
                }}
                title="Archive workspace"
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1 text-[10px] hover:border-amber-400/40"
              >
                <Archive className="h-3 w-3" /> Archive
              </button>
              <button
                type="button"
                onClick={() => setShowShare((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1 text-[10px] hover:border-cyan-400/40"
              >
                <Users className="h-3 w-3" /> Share ({activeWs.members.length})
              </button>
              {workspaces.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    deleteWorkspace(activeWs.id);
                    onNotify('Workspace deleted.');
                  }}
                  title="Delete workspace"
                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1 text-[10px] text-rose-300 hover:border-rose-400/40"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </div>
          )}

          {showShare && activeWs && (
            <div className="relative z-10 rounded-xl border border-cyan-400/30 bg-black/30 p-2.5 space-y-2">
              <p className="text-[11px] font-semibold">Members &amp; Permissions</p>
              <div className="space-y-1 max-h-28 overflow-y-auto">
                {activeWs.members.map((m) => (
                  <div key={m.id} className="flex items-center justify-between text-[11px]">
                    <span className="truncate">{m.email}</span>
                    <div className="flex items-center gap-1">
                      <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] uppercase">{m.role}</span>
                      {m.role !== 'owner' && (
                        <button type="button" onClick={() => removeMember(activeWs.id, m.id)} className="text-rose-400">×</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!inviteEmail.trim()) return;
                  addMember(activeWs.id, {
                    name: inviteEmail.split('@')[0],
                    email: inviteEmail.trim(),
                    role: inviteRole,
                  });
                  setInviteEmail('');
                  onNotify('Collaborator invited (stored locally; connect Supabase Auth for live emails).');
                }}
                className="space-y-1.5"
              >
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="teammate@email.com"
                  className="w-full rounded-lg border border-white/10 bg-black/30 px-2 py-1 text-[11px]"
                />
                <div className="flex gap-1.5">
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as WorkspaceMember['role'])}
                    className="flex-1 rounded-lg border border-white/10 bg-slate-900 px-2 py-1 text-[11px]"
                  >
                    <option value="editor">Editor</option>
                    <option value="viewer">Read-only</option>
                  </select>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-lg bg-cyan-500/20 px-2.5 py-1 text-[11px] font-semibold text-cyan-200"
                  >
                    <UserPlus className="h-3 w-3" /> Invite
                  </button>
                </div>
              </form>
            </div>
          )}
        </SoapBubbleSurface>

        {/* Pages Tree */}
        <SoapBubbleSurface radius={20} className="p-3.5 space-y-2.5">
          <div className="relative z-10 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--fg-secondary)]">
              Pages ({wsPages.length})
            </span>
            <div className="flex items-center gap-1">
              <SoapBubbleIconButton
                aria-label="New folder"
                title="New folder"
                onClick={() => activeWs && addPage({ workspaceId: activeWs.id, title: 'New Folder', isFolder: true })}
                className="h-7 w-7"
              >
                <FolderPlus className="h-3.5 w-3.5" />
              </SoapBubbleIconButton>
              <SoapBubbleIconButton
                aria-label="New page"
                title="New page"
                onClick={() => activeWs && addPage({ workspaceId: activeWs.id, title: 'Untitled Page' })}
                className="h-7 w-7"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
              </SoapBubbleIconButton>
            </div>
          </div>

          {favPages.length > 0 && (
            <div className="relative z-10 space-y-1">
              <p className="text-[10px] uppercase tracking-wider text-amber-300/90">Favorites</p>
              {favPages.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActivePage(p.id)}
                  className="w-full flex items-center gap-1.5 rounded-lg px-2 py-1 text-left text-xs hover:bg-white/5 truncate"
                >
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400 shrink-0" />
                  <span className="truncate">{p.title}</span>
                </button>
              ))}
            </div>
          )}

          <div className="relative z-10 space-y-1 max-h-60 overflow-y-auto">
            {wsPages.map((p) => (
              <div
                key={p.id}
                className={`group flex items-center justify-between gap-1 rounded-lg px-2 py-1.5 text-xs ${
                  p.id === activePage?.id ? 'bg-white/10 text-cyan-200 font-semibold' : 'hover:bg-white/5'
                }`}
              >
                <button
                  type="button"
                  onClick={() => !p.isFolder && setActivePage(p.id)}
                  className="flex items-center gap-1.5 truncate flex-1 text-left"
                >
                  {p.isFolder ? <Folder className="h-3.5 w-3.5 text-amber-300 shrink-0" /> : null}
                  <span className="truncate">{p.title}</span>
                </button>
                <button
                  type="button"
                  onClick={() => deletePage(p.id)}
                  title="Delete page"
                  className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-400"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>

          {recentPages.length > 0 && (
            <div className="relative z-10 border-t border-white/10 pt-2 space-y-1">
              <p className="text-[10px] uppercase tracking-wider text-[var(--fg-secondary)]">Recently Opened</p>
              {recentPages.map((p) => (
                <button
                  key={`rec-${p.id}`}
                  type="button"
                  onClick={() => setActivePage(p.id)}
                  className="block w-full truncate text-left text-[11px] text-[var(--fg-secondary)] hover:text-cyan-300"
                >
                  {p.title}
                </button>
              ))}
            </div>
          )}

          {wsActivity.length > 0 && (
            <div className="relative z-10 border-t border-white/10 pt-2 space-y-1">
              <p className="text-[10px] uppercase tracking-wider text-[var(--fg-secondary)]">Activity Log</p>
              {wsActivity.map((a) => (
                <p key={a.id} className="text-[10px] text-[var(--fg-secondary)] leading-snug">
                  <strong className="text-[var(--fg-body)]">{a.actor}</strong>: {a.action}
                </p>
              ))}
            </div>
          )}
        </SoapBubbleSurface>
      </aside>

      {/* Main Block Editor */}
      <div className="min-w-0">
        {activePage ? (
          <BlockEditor page={activePage} onNotify={onNotify} />
        ) : (
          <SoapBubbleSurface radius={20} className="p-10 text-center space-y-3">
            <p className="relative z-10 text-sm text-[var(--fg-secondary)]">
              No page selected in <strong>{activeWs?.name}</strong>.
            </p>
            <div className="relative z-10">
              <SoapBubbleButton
                onClick={() => activeWs && addPage({ workspaceId: activeWs.id, title: 'New Note' })}
                className="h-9 px-4 text-xs font-semibold"
              >
                <span className="inline-flex items-center gap-1.5"><FilePlus2 className="h-4 w-4" /> Create First Page</span>
              </SoapBubbleButton>
            </div>
          </SoapBubbleSurface>
        )}
      </div>
    </div>
  );
};
