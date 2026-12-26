import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  Copy,
  Database,
  GanttChartSquare,
  Kanban,
  LayoutGrid,
  List,
  Plus,
  Table2,
  Trash2,
} from 'lucide-react';
import { useWorkspaceStore } from '@/stores/useWorkspaceStore';
import type { DbPresetKind, DbPropertyType, DbViewType } from '@/types/workspace';
import { SoapBubbleButton, SoapBubbleSearch, SoapBubbleSurface } from '@/components/soap-bubble';

const VIEW_TABS: Array<{ id: DbViewType; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'table', label: 'Table', icon: Table2 },
  { id: 'board', label: 'Board', icon: Kanban },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'list', label: 'List', icon: List },
  { id: 'gallery', label: 'Gallery', icon: LayoutGrid },
  { id: 'timeline', label: 'Timeline', icon: GanttChartSquare },
];

const DB_KINDS: DbPresetKind[] = [
  'tasks',
  'projects',
  'notes',
  'habits',
  'goals',
  'study',
  'meetings',
  'journal',
];

export const DatabaseStudio: React.FC<{ onNotify: (msg: string) => void }> = ({ onNotify }) => {
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const databases = useWorkspaceStore((s) => s.databases);
  const activeDatabaseId = useWorkspaceStore((s) => s.activeDatabaseId);
  const records = useWorkspaceStore((s) => s.records);
  const setActiveDatabase = useWorkspaceStore((s) => s.setActiveDatabase);
  const addDatabase = useWorkspaceStore((s) => s.addDatabase);
  const addDatabaseProperty = useWorkspaceStore((s) => s.addDatabaseProperty);
  const addRecord = useWorkspaceStore((s) => s.addRecord);
  const updateRecord = useWorkspaceStore((s) => s.updateRecord);
  const duplicateRecord = useWorkspaceStore((s) => s.duplicateRecord);
  const deleteRecord = useWorkspaceStore((s) => s.deleteRecord);

  const activeDb = databases.find((d) => d.id === activeDatabaseId) ?? databases[0];
  const [view, setView] = useState<DbViewType>(activeDb?.defaultView ?? 'table');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<'title' | 'updated'>('updated');
  const [newDbName, setNewDbName] = useState('');
  const [newDbKind, setNewDbKind] = useState<DbPresetKind>('tasks');
  const [showNewDb, setShowNewDb] = useState(false);
  const [newRecTitle, setNewRecTitle] = useState('');
  const [newPropName, setNewPropName] = useState('');
  const [newPropType, setNewPropType] = useState<DbPropertyType>('text');
  const [showNewProp, setShowNewProp] = useState(false);

  const statusProp = activeDb?.properties.find((p) => p.type === 'status');
  const dateProp = activeDb?.properties.find((p) => p.type === 'date');
  const statusOptions = statusProp?.options ?? ['Not Started', 'To Do', 'In Progress', 'Completed'];

  const dbRecords = useMemo(() => {
    if (!activeDb) return [];
    return records
      .filter((r) => r.databaseId === activeDb.id)
      .filter((r) => !search.trim() || r.title.toLowerCase().includes(search.toLowerCase()))
      .filter((r) => statusFilter === 'ALL' || !statusProp || r.values[statusProp.id] === statusFilter)
      .sort((a, b) =>
        sortBy === 'title' ? a.title.localeCompare(b.title) : b.updatedAt.localeCompare(a.updatedAt)
      );
  }, [activeDb, records, search, statusFilter, sortBy, statusProp]);

  const handleAddRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDb || !newRecTitle.trim()) return;
    const defaults: Record<string, string | number | boolean | string[]> = {};
    if (statusProp) defaults[statusProp.id] = statusOptions[0];
    if (dateProp) defaults[dateProp.id] = new Date().toISOString().slice(0, 10);
    addRecord(activeDb.id, newRecTitle, defaults);
    setNewRecTitle('');
    onNotify('Database entry added.');
  };

  return (
    <div className="space-y-4">
      {/* Database Selector & Creation */}
      <SoapBubbleSurface radius={20} className="p-4 space-y-3">
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {databases.map((db) => (
              <SoapBubbleButton
                key={db.id}
                onClick={() => {
                  setActiveDatabase(db.id);
                  setView(db.defaultView);
                }}
                className={`h-8 px-3 text-xs font-semibold ${
                  db.id === activeDb?.id
                    ? '!bg-[#1F3D2B] !text-[#F4EFE6] !border-[#8B5CF6]'
                    : 'text-[var(--fg-secondary)]'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Database className="h-3.5 w-3.5" /> {db.name}
                </span>
              </SoapBubbleButton>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <SoapBubbleButton onClick={() => setShowNewProp((v) => !v)} className="h-8 px-3 text-[11px] font-semibold">
              + Property
            </SoapBubbleButton>
            <SoapBubbleButton onClick={() => setShowNewDb((v) => !v)} className="h-8 px-3 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1"><Plus className="h-3.5 w-3.5" /> New Database</span>
            </SoapBubbleButton>
          </div>
        </div>

        {showNewDb && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addDatabase(activeWorkspaceId, newDbName || `${newDbKind} Database`, newDbKind);
              setNewDbName('');
              setShowNewDb(false);
              onNotify('Database created!');
            }}
            className="relative z-10 flex flex-wrap gap-2 rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] p-2.5"
          >
            <input
              value={newDbName}
              onChange={(e) => setNewDbName(e.target.value)}
              placeholder="Database name..."
              className="flex-1 min-w-[160px] rounded-lg border border-[var(--border-editorial)] px-2.5 py-1.5 text-xs text-[var(--fg-primary)]"
            />
            <select
              value={newDbKind}
              onChange={(e) => setNewDbKind(e.target.value as DbPresetKind)}
              className="rounded-lg border border-[var(--border-editorial)] px-2.5 py-1.5 text-xs capitalize text-[var(--fg-primary)]"
            >
              {DB_KINDS.map((k) => (
                <option key={k} value={k}>{k}</option>
              ))}
            </select>
            <SoapBubbleButton type="submit" className="h-8 px-4 text-xs font-semibold">Create</SoapBubbleButton>
          </form>
        )}

        {showNewProp && activeDb && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newPropName.trim()) return;
              addDatabaseProperty(activeDb.id, {
                name: newPropName.trim(),
                type: newPropType,
                options: newPropType === 'select' || newPropType === 'multiselect' ? ['Option A', 'Option B'] : undefined,
              });
              setNewPropName('');
              setShowNewProp(false);
              onNotify(`Added "${newPropName}" property.`);
            }}
            className="relative z-10 flex flex-wrap gap-2 rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] p-2.5"
          >
            <input
              value={newPropName}
              onChange={(e) => setNewPropName(e.target.value)}
              placeholder="Property name..."
              className="flex-1 min-w-[160px] rounded-lg border border-[var(--border-editorial)] px-2.5 py-1.5 text-xs text-[var(--fg-primary)]"
            />
            <select
              value={newPropType}
              onChange={(e) => setNewPropType(e.target.value as DbPropertyType)}
              className="rounded-lg border border-[var(--border-editorial)] px-2.5 py-1.5 text-xs capitalize text-[var(--fg-primary)]"
            >
              {(['text', 'number', 'date', 'status', 'select', 'multiselect', 'checkbox', 'url', 'person'] as DbPropertyType[]).map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <SoapBubbleButton type="submit" className="h-8 px-4 text-xs font-semibold">Add Field</SoapBubbleButton>
          </form>
        )}

        {/* 6 View Switcher + Filter / Sort / Search */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-editorial)] pt-3">
          <div className="flex flex-wrap gap-1">
            {VIEW_TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                  view === id
                    ? 'bg-[#1F3D2B] text-[#F4EFE6] border border-[#8B5CF6]/60'
                    : 'text-[var(--fg-secondary)] border border-transparent hover:bg-[#1F3D2B]/10'
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SoapBubbleSearch
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter records..."
              aria-label="Filter database records"
              className="w-44 h-8 text-xs"
            />
            {statusProp && (
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-[var(--border-editorial)] px-2.5 py-1.5 text-[11px] text-[var(--fg-primary)]"
              >
                <option value="ALL">All statuses</option>
                {statusOptions.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            )}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'title' | 'updated')}
              className="rounded-lg border border-[var(--border-editorial)] px-2.5 py-1.5 text-[11px] text-[var(--fg-primary)]"
            >
              <option value="updated">Sort: Recent</option>
              <option value="title">Sort: A–Z</option>
            </select>
          </div>
        </div>

        {/* Quick Add Entry */}
        <form onSubmit={handleAddRecord} className="relative z-10 flex gap-2">
          <input
            value={newRecTitle}
            onChange={(e) => setNewRecTitle(e.target.value)}
            placeholder={`Add new entry to ${activeDb?.name ?? 'database'}...`}
            className="flex-1 rounded-xl border border-[var(--border-editorial)] px-3 py-2 text-xs text-[var(--fg-primary)] focus:border-[#8B5CF6] focus:outline-none"
          />
          <button type="submit" className="zv-btn-primary rounded-xl h-9 px-4 text-xs font-semibold">
            <span className="inline-flex items-center gap-1"><Plus className="h-3.5 w-3.5" /> Add</span>
          </button>
        </form>
      </SoapBubbleSurface>

      {/* Active View Body */}
      {activeDb && view === 'table' && (
        <SoapBubbleSurface
          radius={18}
          tabIndex={0}
          role="region"
          aria-label="Database records table"
          className="p-3 overflow-x-auto"
        >
          <table className="relative z-10 w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-editorial)] text-[10px] uppercase tracking-wider text-[var(--fg-secondary)]">
                <th className="py-2 px-2">Title</th>
                {activeDb.properties.map((p) => (
                  <th key={p.id} className="py-2 px-2">{p.name}</th>
                ))}
                <th className="py-2 px-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-editorial)]">
              {dbRecords.map((r) => (
                <tr key={r.id} className="hover:bg-[#1F3D2B]/5">
                  <td className="py-2 px-2">
                    <input
                      value={r.title}
                      onChange={(e) => updateRecord(r.id, { title: e.target.value })}
                      className="w-full !bg-transparent font-semibold text-[var(--fg-primary)] focus:outline-none"
                    />
                  </td>
                  {activeDb.properties.map((p) => {
                    const val = r.values[p.id];
                    return (
                      <td key={p.id} className="py-2 px-2">
                        {p.type === 'checkbox' ? (
                          <input
                            type="checkbox"
                            checked={Boolean(val)}
                            onChange={(e) =>
                              updateRecord(r.id, { values: { ...r.values, [p.id]: e.target.checked } })
                            }
                            className="accent-[#1F3D2B] dark:accent-[#8B5CF6]"
                          />
                        ) : p.type === 'status' || p.type === 'select' ? (
                          <select
                            value={String(val ?? '')}
                            onChange={(e) =>
                              updateRecord(r.id, { values: { ...r.values, [p.id]: e.target.value } })
                            }
                            className="rounded-md border border-[var(--border-editorial)] px-2 py-1 text-[11px] text-[var(--fg-primary)]"
                          >
                            <option value="">—</option>
                            {(p.options ?? []).map((o) => (
                              <option key={o} value={o}>{o}</option>
                            ))}
                          </select>
                        ) : p.type === 'date' ? (
                          <input
                            type="date"
                            value={String(val ?? '')}
                            onChange={(e) =>
                              updateRecord(r.id, { values: { ...r.values, [p.id]: e.target.value } })
                            }
                            className="rounded-md border border-[var(--border-editorial)] px-2 py-1 text-[11px] text-[var(--fg-primary)]"
                          />
                        ) : (
                          <input
                            type={p.type === 'number' ? 'number' : 'text'}
                            value={Array.isArray(val) ? val.join(', ') : String(val ?? '')}
                            onChange={(e) =>
                              updateRecord(r.id, {
                                values: {
                                  ...r.values,
                                  [p.id]:
                                    p.type === 'number'
                                      ? Number(e.target.value)
                                      : p.type === 'multiselect'
                                        ? e.target.value.split(',').map((x) => x.trim()).filter(Boolean)
                                        : e.target.value,
                                },
                              })
                            }
                            className="w-full min-w-[90px] !bg-transparent text-[11px] text-[var(--fg-body)] focus:outline-none"
                          />
                        )}
                      </td>
                    );
                  })}
                  <td className="py-2 px-2 text-right whitespace-nowrap">
                    <button type="button" onClick={() => duplicateRecord(r.id)} className="p-1 text-[var(--fg-secondary)] hover:text-[#1F3D2B] dark:hover:text-[#62AD80]" title="Duplicate">
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" onClick={() => deleteRecord(r.id)} className="p-1 text-[var(--fg-secondary)] hover:text-rose-500" title="Delete">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </SoapBubbleSurface>
      )}

      {activeDb && view === 'board' && (
        <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6 overflow-x-auto">
          {statusOptions.map((col) => {
            const colRecords = dbRecords.filter((r) => (statusProp ? r.values[statusProp.id] === col : false));
            return (
              <SoapBubbleSurface key={col} radius={16} className="p-3 space-y-2 min-w-[180px]">
                <div className="relative z-10 flex items-center justify-between text-[11px] font-bold">
                  <span>{col}</span>
                  <span className="text-[var(--fg-secondary)]">{colRecords.length}</span>
                </div>
                <div className="relative z-10 space-y-2">
                  {colRecords.map((r) => (
                    <div key={r.id} className="rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] p-2.5 text-xs space-y-1.5">
                      <p className="font-semibold text-[var(--fg-primary)]">{r.title}</p>
                      {statusProp && (
                        <select
                          value={col}
                          onChange={(e) =>
                            updateRecord(r.id, { values: { ...r.values, [statusProp.id]: e.target.value } })
                          }
                          className="w-full rounded border border-[var(--border-editorial)] px-1.5 py-0.5 text-[10px] text-[var(--fg-primary)]"
                        >
                          {statusOptions.map((o) => <option key={o} value={o}>{o}</option>)}
                        </select>
                      )}
                    </div>
                  ))}
                </div>
              </SoapBubbleSurface>
            );
          })}
        </div>
      )}

      {activeDb && (view === 'list' || view === 'gallery' || view === 'calendar' || view === 'timeline') && (
        <div
          className={
            view === 'gallery'
              ? 'grid gap-3 sm:grid-cols-2 lg:grid-cols-3'
              : 'space-y-2'
          }
        >
          {dbRecords.length === 0 ? (
            <SoapBubbleSurface radius={18} className="p-8 text-center text-xs text-[var(--fg-secondary)]">
              No matching records found.
            </SoapBubbleSurface>
          ) : (
            dbRecords.map((r) => {
              const dt = dateProp ? String(r.values[dateProp.id] ?? 'Unscheduled') : 'Unscheduled';
              const st = statusProp ? String(r.values[statusProp.id] ?? '') : '';
              return (
                <SoapBubbleSurface key={r.id} radius={16} className="p-3.5">
                  <div className="relative z-10 flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1 flex-1">
                      <p className="text-sm font-semibold text-[var(--fg-primary)] truncate">{r.title}</p>
                      <div className="flex flex-wrap gap-1.5 text-[10px]">
                        {st && (
                          <span className="rounded-full border border-[#1F3D2B]/35 bg-[#1F3D2B]/12 dark:border-[#62AD80]/35 dark:bg-[#1F3D2B]/45 px-2 py-0.5 font-medium text-[#1F3D2B] dark:text-[#E8DCC4]">
                            {st}
                          </span>
                        )}
                        <span className="rounded-full border border-[var(--border-editorial)] px-2 py-0.5 text-[var(--fg-secondary)]">
                          {dt}
                        </span>
                      </div>
                      {view === 'timeline' && (
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subcard)]">
                          <div
                            className="h-full bg-[#1F3D2B] dark:bg-[#8B5CF6]"
                            style={{ width: `${Math.min(100, Math.max(12, Number(r.values['p-score'] ?? 40)))}%` }}
                          />
                        </div>
                      )}
                    </div>
                    <button type="button" onClick={() => deleteRecord(r.id)} className="text-[var(--fg-secondary)] hover:text-rose-500">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </SoapBubbleSurface>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
