import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  FileText,
  GripVertical,
  Heading1,
  Heading2,
  Heading3,
  History,
  Image as ImageIcon,
  Link2,
  List,
  ListOrdered,
  MessageSquare,
  Minus,
  Paperclip,
  Plus,
  Quote,
  Redo2,
  Sparkles,
  Star,
  Trash2,
  Undo2,
} from 'lucide-react';
import type { BlockItem, BlockType, WorkspacePage } from '@/types/workspace';
import { useWorkspaceStore } from '@/stores/useWorkspaceStore';
import { SoapBubbleButton, SoapBubbleIconButton, SoapBubbleSurface } from '@/components/soap-bubble';

const BLOCK_MENU: Array<{ type: BlockType; label: string; hint: string; icon: React.FC<{ className?: string }> }> = [
  { type: 'text', label: 'Text', hint: 'Plain paragraph', icon: FileText },
  { type: 'h1', label: 'Heading 1', hint: 'Large section title', icon: Heading1 },
  { type: 'h2', label: 'Heading 2', hint: 'Medium heading', icon: Heading2 },
  { type: 'h3', label: 'Heading 3', hint: 'Small subheading', icon: Heading3 },
  { type: 'bullet', label: 'Bulleted List', hint: 'Unordered list item', icon: List },
  { type: 'numbered', label: 'Numbered List', hint: 'Ordered list item', icon: ListOrdered },
  { type: 'checklist', label: 'Checklist', hint: 'To-do checkbox item', icon: CheckSquare },
  { type: 'toggle', label: 'Toggle List', hint: 'Expandable note block', icon: ChevronRight },
  { type: 'quote', label: 'Quote', hint: 'Highlighted quote', icon: Quote },
  { type: 'callout', label: 'Callout', hint: 'Key insight or tip', icon: Sparkles },
  { type: 'code', label: 'Code Block', hint: 'Monospace snippet', icon: Code2 },
  { type: 'divider', label: 'Divider', hint: 'Horizontal rule', icon: Minus },
  { type: 'image', label: 'Image', hint: 'Upload or paste URL', icon: ImageIcon },
  { type: 'link', label: 'Link / Embed', hint: 'External URL preview', icon: Link2 },
  { type: 'file', label: 'Attachment', hint: 'PDF or file link', icon: Paperclip },
];

const mkBlock = (type: BlockType): BlockItem => ({
  id: `blk-${Math.random().toString(36).slice(2, 9)}-${Date.now().toString(36).slice(-3)}`,
  type,
  content: '',
  checked: type === 'checklist' ? false : undefined,
  open: type === 'toggle' ? true : undefined,
  language: type === 'code' ? 'typescript' : undefined,
  widthPct: type === 'image' ? 100 : undefined,
});

interface BlockEditorProps {
  page: WorkspacePage;
  onNotify: (msg: string) => void;
}

export const BlockEditor: React.FC<BlockEditorProps> = ({ page, onNotify }) => {
  const pages = useWorkspaceStore((s) => s.pages);
  const updatePage = useWorkspaceStore((s) => s.updatePage);
  const setActivePage = useWorkspaceStore((s) => s.setActivePage);
  const savePageSnapshot = useWorkspaceStore((s) => s.savePageSnapshot);
  const restorePageSnapshot = useWorkspaceStore((s) => s.restorePageSnapshot);
  const addPageComment = useWorkspaceStore((s) => s.addPageComment);
  const savePageAsTemplate = useWorkspaceStore((s) => s.savePageAsTemplate);

  const [slashBlockId, setSlashBlockId] = useState<string | null>(null);
  const [slashFilter, setSlashFilter] = useState('');
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [showComments, setShowComments] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [tagDraft, setTagDraft] = useState('');
  const undoStack = useRef<BlockItem[][]>([]);
  const redoStack = useRef<BlockItem[][]>([]);

  const commitBlocks = (next: BlockItem[], pushUndo = true) => {
    if (pushUndo) {
      undoStack.current = [...undoStack.current.slice(-24), page.blocks];
      redoStack.current = [];
    }
    updatePage(page.id, { blocks: next });
  };

  const handleUndo = () => {
    const prev = undoStack.current.pop();
    if (!prev) return;
    redoStack.current.push(page.blocks);
    commitBlocks(prev, false);
  };

  const handleRedo = () => {
    const next = redoStack.current.pop();
    if (!next) return;
    undoStack.current.push(page.blocks);
    commitBlocks(next, false);
  };

  const updateBlock = (id: string, patch: Partial<BlockItem>) => {
    commitBlocks(page.blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const insertAfter = (idx: number, type: BlockType = 'text') => {
    const nb = mkBlock(type);
    const next = [...page.blocks];
    next.splice(idx + 1, 0, nb);
    commitBlocks(next);
    return nb;
  };

  const duplicateBlock = (idx: number) => {
    const copy: BlockItem = { ...page.blocks[idx], id: mkBlock(page.blocks[idx].type).id };
    const next = [...page.blocks];
    next.splice(idx + 1, 0, copy);
    commitBlocks(next);
  };

  const deleteBlock = (idx: number) => {
    if (page.blocks.length === 1) {
      commitBlocks([mkBlock('text')]);
      return;
    }
    commitBlocks(page.blocks.filter((_, i) => i !== idx));
  };

  const moveBlock = (from: number, to: number) => {
    if (to < 0 || to >= page.blocks.length || from === to) return;
    const next = [...page.blocks];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    commitBlocks(next);
  };

  const handleImageUpload = (blockId: string, file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateBlock(blockId, { url: reader.result, caption: file.name });
      }
    };
    reader.readAsDataURL(file);
  };

  // Automatic backlinks from [[Page Title]] syntax across all pages
  const backlinks = useMemo(() => {
    const needle = `[[${page.title.toLowerCase()}]]`;
    if (!page.title.trim()) return [];
    return pages.filter(
      (other) =>
        other.id !== page.id &&
        other.blocks.some((b) => b.content.toLowerCase().includes(needle))
    );
  }, [pages, page.id, page.title]);

  const filteredSlash = BLOCK_MENU.filter(
    (m) =>
      m.label.toLowerCase().includes(slashFilter.toLowerCase()) ||
      m.type.toLowerCase().includes(slashFilter.toLowerCase())
  );

  const handleContentChange = (b: BlockItem, val: string) => {
    // Markdown quick shortcuts
    if (b.type === 'text') {
      if (val === '# ') return updateBlock(b.id, { type: 'h1', content: '' });
      if (val === '## ') return updateBlock(b.id, { type: 'h2', content: '' });
      if (val === '### ') return updateBlock(b.id, { type: 'h3', content: '' });
      if (val === '- ' || val === '* ') return updateBlock(b.id, { type: 'bullet', content: '' });
      if (val === '1. ') return updateBlock(b.id, { type: 'numbered', content: '' });
      if (val === '[] ' || val === '[ ] ') return updateBlock(b.id, { type: 'checklist', content: '', checked: false });
      if (val === '> ') return updateBlock(b.id, { type: 'quote', content: '' });
      if (val === '---') return updateBlock(b.id, { type: 'divider', content: '' });
      if (val === '```') return updateBlock(b.id, { type: 'code', content: '', language: 'typescript' });
    }
    if (val.startsWith('/')) {
      setSlashBlockId(b.id);
      setSlashFilter(val.slice(1));
    } else if (slashBlockId === b.id) {
      setSlashBlockId(null);
    }
    updateBlock(b.id, { content: val });
  };

  return (
    <SoapBubbleSurface radius={20} className="p-4 sm:p-6 space-y-5">
      {/* Editor Toolbar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-editorial)] pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <SoapBubbleIconButton aria-label="Undo" title="Undo" onClick={handleUndo} className="h-8 w-8">
            <Undo2 className="h-3.5 w-3.5" />
          </SoapBubbleIconButton>
          <SoapBubbleIconButton aria-label="Redo" title="Redo" onClick={handleRedo} className="h-8 w-8">
            <Redo2 className="h-3.5 w-3.5" />
          </SoapBubbleIconButton>
          <SoapBubbleIconButton
            aria-label={page.favorite ? 'Remove favorite' : 'Favorite page'}
            title="Favorite"
            onClick={() => updatePage(page.id, { favorite: !page.favorite })}
            className="h-8 w-8"
          >
            <Star className={`h-3.5 w-3.5 ${page.favorite ? 'fill-[#C49B57] text-[#C49B57]' : ''}`} />
          </SoapBubbleIconButton>
          <SoapBubbleButton
            onClick={() => {
              savePageSnapshot(page.id);
              onNotify('Version snapshot saved!');
            }}
            className="h-8 px-3 text-[11px] font-semibold"
          >
            <span className="inline-flex items-center gap-1.5">
              <History className="h-3.5 w-3.5" /> Snapshot
            </span>
          </SoapBubbleButton>
          <SoapBubbleButton
            onClick={() => setShowVersions((v) => !v)}
            className="h-8 px-3 text-[11px] font-semibold"
          >
            Versions ({page.versions.length})
          </SoapBubbleButton>
          <SoapBubbleButton
            onClick={() => {
              savePageAsTemplate(page.id, 'Personal');
              onNotify(`Saved "${page.title}" to Templates!`);
            }}
            className="h-8 px-3 text-[11px] font-semibold"
          >
            <span className="inline-flex items-center gap-1.5">
              <Bookmark className="h-3.5 w-3.5" /> Save Template
            </span>
          </SoapBubbleButton>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono-tech text-[10px] text-[var(--fg-secondary)]">
            Auto-saved {new Date(page.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          <SoapBubbleButton
            onClick={() => setShowComments((v) => !v)}
            className="h-8 px-3 text-[11px] font-semibold"
          >
            <span className="inline-flex items-center gap-1.5">
              <MessageSquare className="h-3.5 w-3.5" /> {page.comments.length}
            </span>
          </SoapBubbleButton>
        </div>
      </div>

      {/* Page Title & Tags */}
      <div className="relative z-10 space-y-2.5">
        <input
          type="text"
          value={page.title}
          onChange={(e) => updatePage(page.id, { title: e.target.value })}
          placeholder="Untitled Page"
          className="w-full !bg-transparent font-display text-2xl sm:text-3xl font-bold text-[var(--fg-primary)] placeholder:opacity-40 focus:outline-none"
        />
        <div className="flex flex-wrap items-center gap-1.5">
          {page.tags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => updatePage(page.id, { tags: page.tags.filter((t) => t !== tag) })}
              className="rounded-full border border-[#8B5CF6]/40 bg-[#8B5CF6]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#6D28D9] dark:text-[#DDD6FE] hover:bg-rose-500/20 hover:text-rose-500"
              title="Click to remove tag"
            >
              #{tag} ×
            </button>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean = tagDraft.trim().toLowerCase().replace(/^#/, '');
              if (clean && !page.tags.includes(clean)) {
                updatePage(page.id, { tags: [...page.tags, clean] });
              }
              setTagDraft('');
            }}
          >
            <input
              type="text"
              value={tagDraft}
              onChange={(e) => setTagDraft(e.target.value)}
              placeholder="+ add tag"
              className="w-24 rounded-full border border-[var(--border-editorial)] px-2.5 py-0.5 text-[10px] text-[var(--fg-primary)] placeholder:text-[var(--fg-placeholder)] focus:border-[#8B5CF6] focus:outline-none"
            />
          </form>
        </div>
      </div>

      {/* Version History Panel */}
      {showVersions && (
        <div className="relative z-10 plan-subsurface rounded-xl p-3 space-y-2">
          <p className="text-xs font-semibold text-[var(--fg-primary)]">Version History</p>
          {page.versions.length === 0 ? (
            <p className="text-xs text-[var(--fg-secondary)]">No snapshots yet. Click Snapshot to save a restore point.</p>
          ) : (
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {page.versions.map((v) => (
                <div key={v.id} className="flex items-center justify-between gap-2 text-xs rounded-lg border border-[var(--border-editorial)] px-3 py-1.5">
                  <span className="text-[var(--fg-secondary)]">
                    {new Date(v.savedAt).toLocaleString()} — {v.blocks.length} blocks
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      restorePageSnapshot(page.id, v.id);
                      onNotify('Restored version snapshot.');
                    }}
                    className="font-semibold text-[#1F3D2B] dark:text-[#62AD80] hover:underline"
                  >
                    Restore
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Blocks Stream */}
      <div className="relative z-10 space-y-2">
        {page.blocks.map((b, idx) => (
          <div
            key={b.id}
            draggable
            onDragStart={() => setDragIdx(idx)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragIdx !== null) moveBlock(dragIdx, idx);
              setDragIdx(null);
            }}
            className="group relative flex items-start gap-2 rounded-xl border border-transparent hover:border-[var(--border-editorial)] px-1.5 py-1 transition"
          >
            {/* Left Drag & Action Handles */}
            <div className="mt-1.5 flex items-center gap-0.5 opacity-40 group-hover:opacity-100 transition shrink-0">
              <GripVertical className="h-3.5 w-3.5 cursor-grab text-[var(--fg-secondary)]" />
              <select
                aria-label="Convert block type"
                value={b.type}
                onChange={(e) => updateBlock(b.id, { type: e.target.value as BlockType })}
                className="w-4 !bg-transparent text-[10px] text-[var(--fg-secondary)] cursor-pointer focus:outline-none"
                title="Convert block type"
              >
                {BLOCK_MENU.map((m) => (
                  <option key={m.type} value={m.type}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Block Body */}
            <div className="flex-1 min-w-0">
              {b.type === 'divider' ? (
                <hr className="my-3 border-[var(--border-editorial)]" />
              ) : b.type === 'checklist' ? (
                <div className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(b.checked)}
                    onChange={(e) => updateBlock(b.id, { checked: e.target.checked })}
                    className="mt-1.5 h-4 w-4 accent-[#1F3D2B] dark:accent-[#8B5CF6] cursor-pointer"
                  />
                  <input
                    type="text"
                    value={b.content}
                    onChange={(e) => handleContentChange(b, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        insertAfter(idx, 'checklist');
                      }
                    }}
                    placeholder="To-do item..."
                    className={`w-full !bg-transparent text-sm py-0.5 focus:outline-none ${
                      b.checked ? 'line-through text-[var(--fg-secondary)]' : 'text-[var(--fg-primary)]'
                    }`}
                  />
                </div>
              ) : b.type === 'toggle' ? (
                <div className="rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] p-2.5 space-y-1.5">
                  <button
                    type="button"
                    onClick={() => updateBlock(b.id, { open: !b.open })}
                    className="flex items-center gap-1.5 text-xs font-semibold text-[#1F3D2B] dark:text-[#62AD80]"
                  >
                    {b.open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                    Toggle section
                  </button>
                  {b.open && (
                    <textarea
                      value={b.content}
                      onChange={(e) => updateBlock(b.id, { content: e.target.value })}
                      rows={2}
                      placeholder="Hidden notes inside toggle..."
                      className="w-full resize-y !bg-transparent text-sm text-[var(--fg-primary)] focus:outline-none"
                    />
                  )}
                </div>
              ) : b.type === 'code' ? (
                <div className="rounded-xl border border-[var(--border-editorial)] bg-[#0C0C0C] text-[#F4EFE6] p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-mono-tech text-[#B5AC9D]">
                    <input
                      value={b.language ?? 'text'}
                      onChange={(e) => updateBlock(b.id, { language: e.target.value })}
                      className="!bg-transparent uppercase tracking-wider text-[#E8DCC4] focus:outline-none"
                    />
                    <span>CODE</span>
                  </div>
                  <textarea
                    value={b.content}
                    onChange={(e) => updateBlock(b.id, { content: e.target.value })}
                    rows={4}
                    placeholder="// Write code here..."
                    className="w-full resize-y !bg-transparent font-mono-tech text-xs text-[#62AD80] focus:outline-none"
                  />
                </div>
              ) : b.type === 'image' ? (
                <div className="rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] p-3 space-y-2">
                  {b.url ? (
                    <img
                      src={b.url}
                      alt={b.caption || 'Block image'}
                      style={{ width: `${b.widthPct ?? 100}%` }}
                      className="rounded-lg max-h-96 object-contain"
                    />
                  ) : (
                    <label className="inline-flex items-center gap-2 rounded-lg border border-dashed border-[var(--border-editorial)] px-3 py-2 text-xs text-[var(--fg-secondary)] cursor-pointer hover:border-[#1F3D2B]">
                      <ImageIcon className="h-4 w-4 text-[#1F3D2B] dark:text-[#62AD80]" />
                      Upload image
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleImageUpload(b.id, file);
                        }}
                      />
                    </label>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="url"
                      value={b.url ?? ''}
                      onChange={(e) => updateBlock(b.id, { url: e.target.value })}
                      placeholder="Or paste image URL..."
                      className="flex-1 min-w-[160px] rounded-lg border border-[var(--border-editorial)] px-2.5 py-1 text-xs text-[var(--fg-primary)] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={b.caption ?? ''}
                      onChange={(e) => updateBlock(b.id, { caption: e.target.value })}
                      placeholder="Caption..."
                      className="w-40 rounded-lg border border-[var(--border-editorial)] px-2.5 py-1 text-xs text-[var(--fg-primary)] focus:outline-none"
                    />
                    {b.url && (
                      <input
                        type="range"
                        min={40}
                        max={100}
                        value={b.widthPct ?? 100}
                        onChange={(e) => updateBlock(b.id, { widthPct: Number(e.target.value) })}
                        title="Resize image width"
                        className="w-20 accent-[#1F3D2B] dark:accent-[#8B5CF6]"
                      />
                    )}
                  </div>
                </div>
              ) : b.type === 'link' || b.type === 'file' ? (
                <div className="rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] p-2.5 flex flex-wrap items-center gap-2">
                  {b.type === 'link' ? (
                    <Link2 className="h-4 w-4 text-[#1F3D2B] dark:text-[#62AD80] shrink-0" />
                  ) : (
                    <Paperclip className="h-4 w-4 text-[#8B5CF6] shrink-0" />
                  )}
                  <input
                    type="text"
                    value={b.content}
                    onChange={(e) => updateBlock(b.id, { content: e.target.value })}
                    placeholder={b.type === 'link' ? 'Link label...' : 'File / PDF title...'}
                    className="w-40 !bg-transparent text-xs font-semibold text-[var(--fg-primary)] focus:outline-none"
                  />
                  <input
                    type="url"
                    value={b.url ?? ''}
                    onChange={(e) => updateBlock(b.id, { url: e.target.value })}
                    placeholder="https://..."
                    className="flex-1 min-w-[160px] rounded-lg border border-[var(--border-editorial)] px-2.5 py-1 text-xs text-[var(--fg-primary)] focus:outline-none"
                  />
                  {b.url && (
                    <a
                      href={b.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-semibold text-[#1F3D2B] dark:text-[#62AD80] hover:underline"
                    >
                      Open ↗
                    </a>
                  )}
                </div>
              ) : b.type === 'callout' ? (
                <div className="rounded-xl border border-[#1F3D2B]/35 bg-[#1F3D2B]/10 dark:border-[#62AD80]/35 dark:bg-[#1F3D2B]/35 px-3.5 py-2.5 flex items-start gap-2">
                  <Sparkles className="h-4 w-4 text-[#8B5CF6] shrink-0 mt-0.5" />
                  <textarea
                    value={b.content}
                    onChange={(e) => handleContentChange(b, e.target.value)}
                    rows={1}
                    placeholder="Callout note..."
                    className="w-full resize-none !bg-transparent text-sm text-[var(--fg-primary)] focus:outline-none"
                  />
                </div>
              ) : b.type === 'quote' ? (
                <blockquote className="border-l-2 border-[#1F3D2B] dark:border-[#8B5CF6] pl-3 italic">
                  <textarea
                    value={b.content}
                    onChange={(e) => handleContentChange(b, e.target.value)}
                    rows={1}
                    placeholder="Quote..."
                    className="w-full resize-none !bg-transparent text-sm text-[var(--fg-secondary)] focus:outline-none"
                  />
                </blockquote>
              ) : (
                <div className="flex items-start gap-2">
                  {b.type === 'bullet' && <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#1F3D2B] dark:bg-[#8B5CF6] shrink-0" />}
                  {b.type === 'numbered' && (
                    <span className="mt-0.5 font-mono-tech text-xs text-[#1F3D2B] dark:text-[#62AD80] shrink-0">{idx + 1}.</span>
                  )}
                  <textarea
                    value={b.content}
                    onChange={(e) => handleContentChange(b, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        insertAfter(idx, b.type === 'bullet' || b.type === 'numbered' ? b.type : 'text');
                      }
                    }}
                    rows={1}
                    placeholder={
                      b.type === 'h1'
                        ? 'Heading 1'
                        : b.type === 'h2'
                          ? 'Heading 2'
                          : b.type === 'h3'
                            ? 'Heading 3'
                            : 'Type / for commands, or start writing...'
                    }
                    className={`w-full resize-none !bg-transparent focus:outline-none ${
                      b.type === 'h1'
                        ? 'font-display text-2xl font-bold text-[var(--fg-primary)]'
                        : b.type === 'h2'
                          ? 'font-display text-xl font-semibold text-[var(--fg-primary)]'
                          : b.type === 'h3'
                            ? 'font-display text-base font-semibold text-[var(--fg-primary)]'
                            : 'text-sm text-[var(--fg-body)] leading-relaxed'
                    }`}
                  />
                </div>
              )}

              {/* Slash Command Popup */}
              {slashBlockId === b.id && filteredSlash.length > 0 && (
                <div className="mt-1.5 rounded-xl border border-[#8B5CF6]/45 bg-[var(--bg-card)] p-1.5 grid sm:grid-cols-3 gap-1 shadow-2xl">
                  {filteredSlash.map(({ type, label, hint, icon: Icon }) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => {
                        updateBlock(b.id, { type, content: '' });
                        setSlashBlockId(null);
                        setSlashFilter('');
                      }}
                      className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-[#1F3D2B]/15"
                    >
                      <Icon className="h-3.5 w-3.5 text-[#1F3D2B] dark:text-[#62AD80] shrink-0" />
                      <span className="truncate">
                        <strong className="block text-[var(--fg-primary)]">{label}</strong>
                        <span className="text-[10px] text-[var(--fg-secondary)]">{hint}</span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right Hover Actions */}
            <div className="mt-1 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition shrink-0">
              <button type="button" onClick={() => moveBlock(idx, idx - 1)} title="Move up" className="p-1 text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]">
                <ArrowUp className="h-3 w-3" />
              </button>
              <button type="button" onClick={() => moveBlock(idx, idx + 1)} title="Move down" className="p-1 text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]">
                <ArrowDown className="h-3 w-3" />
              </button>
              <button type="button" onClick={() => duplicateBlock(idx)} title="Duplicate" className="p-1 text-[var(--fg-secondary)] hover:text-[#1F3D2B] dark:hover:text-[#62AD80]">
                <Copy className="h-3 w-3" />
              </button>
              <button type="button" onClick={() => deleteBlock(idx)} title="Delete" className="p-1 text-[var(--fg-secondary)] hover:text-rose-500">
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          </div>
        ))}

        {/* Add Block Button Bar */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2">
          <SoapBubbleButton onClick={() => insertAfter(page.blocks.length - 1, 'text')} className="h-8 px-3 text-xs font-semibold">
            <span className="inline-flex items-center gap-1"><Plus className="h-3.5 w-3.5" /> Add Block</span>
          </SoapBubbleButton>
          {(['h2', 'checklist', 'callout', 'code', 'image'] as BlockType[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => insertAfter(page.blocks.length - 1, t)}
              className="rounded-full border border-[var(--border-editorial)] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--fg-secondary)] hover:border-[#1F3D2B] hover:text-[var(--fg-primary)]"
            >
              + {t}
            </button>
          ))}
        </div>
      </div>

      {/* Backlinks */}
      {backlinks.length > 0 && (
        <div className="relative z-10 border-t border-[var(--border-editorial)] pt-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-secondary)]">
            Backlinks ({backlinks.length})
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {backlinks.map((bl) => (
              <button
                key={bl.id}
                type="button"
                onClick={() => setActivePage(bl.id)}
                className="rounded-full border border-[#1F3D2B]/35 bg-[#1F3D2B]/10 dark:border-[#62AD80]/35 dark:bg-[#1F3D2B]/40 px-3 py-1 text-xs font-semibold text-[#1F3D2B] dark:text-[#E8DCC4] hover:bg-[#1F3D2B] hover:text-[#F4EFE6]"
              >
                {bl.title}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Comments Section */}
      {showComments && (
        <div className="relative z-10 border-t border-[var(--border-editorial)] pt-3 space-y-2.5">
          <p className="text-xs font-semibold text-[var(--fg-primary)]">Page Comments</p>
          <div className="space-y-2 max-h-40 overflow-y-auto">
            {page.comments.map((c) => (
              <div key={c.id} className="rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] px-3 py-2 text-xs">
                <span className="font-semibold text-[#1F3D2B] dark:text-[#62AD80]">{c.author}</span>{' '}
                <span className="text-[10px] text-[var(--fg-secondary)]">{new Date(c.createdAt).toLocaleString()}</span>
                <p className="mt-1 text-[var(--fg-body)]">{c.text}</p>
              </div>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addPageComment(page.id, 'You', commentText);
              setCommentText('');
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Write a comment or @mention..."
              className="flex-1 rounded-xl border border-[var(--border-editorial)] px-3 py-2 text-xs text-[var(--fg-primary)] focus:border-[#8B5CF6] focus:outline-none"
            />
            <SoapBubbleButton type="submit" className="h-9 px-4 text-xs font-semibold">
              Post
            </SoapBubbleButton>
          </form>
        </div>
      )}
    </SoapBubbleSurface>
  );
};
