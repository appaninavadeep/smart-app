import React, { useEffect, useMemo, useState } from 'react';
import { CheckSquare, Database, FileText, LayoutTemplate, Target, X } from 'lucide-react';
import { BUILTIN_TEMPLATES, useWorkspaceStore } from '@/stores/useWorkspaceStore';
import { useAppStore } from '@/stores/useAppStore';
import { SoapBubbleSearch, SoapBubbleSurface } from '@/components/soap-bubble';

interface SearchResult {
  id: string;
  kind: 'page' | 'task' | 'record' | 'goal' | 'template';
  title: string;
  subtitle: string;
  action: () => void;
}

export const GlobalSearchModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onNavigateTab: (tab: 'overview' | 'workspace' | 'databases' | 'tasks' | 'templates') => void;
}> = ({ open, onClose, onNavigateTab }) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | SearchResult['kind']>('all');

  const goals = useAppStore((s) => s.goals);
  const pages = useWorkspaceStore((s) => s.pages);
  const tasks = useWorkspaceStore((s) => s.tasks);
  const records = useWorkspaceStore((s) => s.records);
  const recentSearches = useWorkspaceStore((s) => s.recentSearches);
  const addRecentSearch = useWorkspaceStore((s) => s.addRecentSearch);
  const setActivePage = useWorkspaceStore((s) => s.setActivePage);

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const results = useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    const list: SearchResult[] = [];
    pages.forEach((p) =>
      list.push({
        id: p.id,
        kind: 'page',
        title: p.title,
        subtitle: `Page · ${p.blocks.length} blocks`,
        action: () => {
          setActivePage(p.id);
          onNavigateTab('workspace');
          onClose();
        },
      })
    );
    tasks.forEach((t) =>
      list.push({
        id: t.id,
        kind: 'task',
        title: t.title,
        subtitle: `Task · ${t.status} · due ${t.dueDate}`,
        action: () => {
          onNavigateTab('tasks');
          onClose();
        },
      })
    );
    records.forEach((r) =>
      list.push({
        id: r.id,
        kind: 'record',
        title: r.title,
        subtitle: 'Database entry',
        action: () => {
          onNavigateTab('databases');
          onClose();
        },
      })
    );
    goals.forEach((g) =>
      list.push({
        id: g.id,
        kind: 'goal',
        title: g.title,
        subtitle: `Goal · ${g.completed_workload}/${g.total_workload} ${g.unit_type}`,
        action: () => {
          onNavigateTab('overview');
          onClose();
        },
      })
    );
    BUILTIN_TEMPLATES.forEach((tpl) =>
      list.push({
        id: tpl.id,
        kind: 'template',
        title: tpl.title,
        subtitle: `Template · ${tpl.category}`,
        action: () => {
          onNavigateTab('templates');
          onClose();
        },
      })
    );

    return list
      .filter((item) => filter === 'all' || item.kind === filter)
      .filter((item) => !q || item.title.toLowerCase().includes(q) || item.subtitle.toLowerCase().includes(q))
      .slice(0, 18);
  }, [query, filter, pages, tasks, records, goals, setActivePage, onNavigateTab, onClose]);

  if (!open) return null;

  const iconFor = (k: SearchResult['kind']) =>
    k === 'page' ? FileText : k === 'task' ? CheckSquare : k === 'record' ? Database : k === 'goal' ? Target : LayoutTemplate;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 p-4 pt-20" onClick={onClose}>
      <div className="w-full max-w-2xl" onClick={(e) => e.stopPropagation()}>
        <SoapBubbleSurface radius={22} className="p-4 space-y-3">
          <div className="relative z-10 flex items-center gap-2">
            <SoapBubbleSearch
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search pages, tasks, goals, databases, templates..."
              aria-label="Global workspace search"
              className="flex-1"
            />
            <button type="button" onClick={onClose} className="p-2 text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="relative z-10 flex flex-wrap gap-1">
            {(['all', 'page', 'task', 'record', 'goal', 'template'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider transition ${
                  filter === f
                    ? 'bg-[#1F3D2B] text-[#F4EFE6] border border-[#8B5CF6]/60'
                    : 'text-[var(--fg-secondary)] border border-[var(--border-editorial)] hover:border-[#1F3D2B]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          {!query && recentSearches.length > 0 && (
            <div className="relative z-10 flex flex-wrap gap-1.5">
              {recentSearches.map((r) => (
                <button key={r} type="button" onClick={() => setQuery(r)} className="rounded-full bg-[var(--bg-subcard)] border border-[var(--border-editorial)] px-2.5 py-0.5 text-[10px] text-[var(--fg-body)]">
                  {r}
                </button>
              ))}
            </div>
          )}

          <div className="relative z-10 max-h-80 overflow-y-auto divide-y divide-[var(--border-editorial)]">
            {results.map((item) => {
              const Icon = iconFor(item.kind);
              return (
                <button
                  key={`${item.kind}-${item.id}`}
                  type="button"
                  onClick={() => {
                    if (query.trim()) addRecentSearch(query);
                    item.action();
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-[#1F3D2B]/10 rounded-lg transition"
                >
                  <Icon className="h-4 w-4 text-[#1F3D2B] dark:text-[#62AD80] shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[var(--fg-primary)] truncate">{item.title}</p>
                    <p className="text-[10px] text-[var(--fg-secondary)] truncate">{item.subtitle}</p>
                  </div>
                </button>
              );
            })}
            {results.length === 0 && (
              <p className="py-6 text-center text-xs text-[var(--fg-secondary)]">No matching workspace items found.</p>
            )}
          </div>
        </SoapBubbleSurface>
      </div>
    </div>
  );
};
