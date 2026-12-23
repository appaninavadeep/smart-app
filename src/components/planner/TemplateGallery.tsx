import React, { useState } from 'react';
import { Copy, Eye, Trash2, X } from 'lucide-react';
import { BUILTIN_TEMPLATES, useWorkspaceStore } from '@/stores/useWorkspaceStore';
import type { WorkspaceTemplate } from '@/types/workspace';
import { SoapBubbleButton, SoapBubbleSurface } from '@/components/soap-bubble';

export const TemplateGallery: React.FC<{
  onUseTemplate: () => void;
  onNotify: (msg: string) => void;
}> = ({ onUseTemplate, onNotify }) => {
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const customTemplates = useWorkspaceStore((s) => s.customTemplates);
  const addPage = useWorkspaceStore((s) => s.addPage);
  const deleteCustomTemplate = useWorkspaceStore((s) => s.deleteCustomTemplate);

  const [category, setCategory] = useState<'ALL' | WorkspaceTemplate['category']>('ALL');
  const [preview, setPreview] = useState<WorkspaceTemplate | null>(null);

  const all = [...customTemplates, ...BUILTIN_TEMPLATES];
  const filtered = category === 'ALL' ? all : all.filter((t) => t.category === category);

  const useTpl = (tpl: WorkspaceTemplate) => {
    addPage({
      workspaceId: activeWorkspaceId,
      title: tpl.title,
      icon: tpl.icon,
      blocks: tpl.blocks,
    });
    onNotify(`Created page from "${tpl.title}" template!`);
    onUseTemplate();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {(['ALL', 'Planning', 'Study', 'Work', 'Personal'] as const).map((cat) => (
          <SoapBubbleButton
            key={cat}
            onClick={() => setCategory(cat)}
            className={`h-8 px-3.5 text-xs font-semibold ${category === cat ? 'text-cyan-300' : 'text-[var(--fg-secondary)]'}`}
          >
            {cat}
          </SoapBubbleButton>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((tpl) => (
          <SoapBubbleSurface key={tpl.id} radius={18} className="p-4 flex flex-col justify-between gap-3">
            <div className="relative z-10 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-semibold text-cyan-200">
                  {tpl.category} {tpl.custom ? '· Custom' : ''}
                </span>
                {tpl.custom && (
                  <button
                    type="button"
                    onClick={() => deleteCustomTemplate(tpl.id)}
                    className="text-slate-400 hover:text-rose-400"
                    title="Delete custom template"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <h3 className="font-display text-sm font-bold text-[var(--fg-primary)]">{tpl.title}</h3>
              <p className="text-xs text-[var(--fg-secondary)] leading-relaxed">{tpl.description}</p>
            </div>
            <div className="relative z-10 flex gap-2">
              <SoapBubbleButton onClick={() => setPreview(tpl)} className="h-8 px-3 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1"><Eye className="h-3.5 w-3.5" /> Preview</span>
              </SoapBubbleButton>
              <SoapBubbleButton onClick={() => useTpl(tpl)} className="flex-1 h-8 px-3 text-[11px] font-semibold text-cyan-200">
                <span className="inline-flex items-center gap-1"><Copy className="h-3.5 w-3.5" /> Use Template</span>
              </SoapBubbleButton>
            </div>
          </SoapBubbleSurface>
        ))}
      </div>

      {preview && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onClick={() => setPreview(null)}>
          <div className="w-full max-w-lg max-h-[80dvh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <SoapBubbleSurface radius={22} className="p-5 space-y-3">
              <div className="relative z-10 flex items-center justify-between">
                <h3 className="font-display text-lg font-bold">{preview.title}</h3>
                <button type="button" onClick={() => setPreview(null)} className="p-1 text-slate-400 hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="relative z-10 space-y-1.5 rounded-xl border border-white/10 bg-black/25 p-3 text-xs">
                {preview.blocks.map((b, i) => (
                  <p key={i} className={b.type === 'h1' ? 'font-bold text-sm text-white' : b.type === 'h2' ? 'font-semibold text-cyan-200 pt-1' : 'text-slate-300'}>
                    {b.type === 'checklist' ? '☐ ' : b.type === 'bullet' ? '• ' : ''}{b.content}
                  </p>
                ))}
              </div>
              <div className="relative z-10 flex justify-end gap-2">
                <SoapBubbleButton onClick={() => setPreview(null)} className="h-9 px-4 text-xs">Close</SoapBubbleButton>
                <SoapBubbleButton
                  onClick={() => {
                    useTpl(preview);
                    setPreview(null);
                  }}
                  className="h-9 px-4 text-xs font-semibold text-cyan-200"
                >
                  Duplicate to Workspace
                </SoapBubbleButton>
              </div>
            </SoapBubbleSurface>
          </div>
        </div>
      )}
    </div>
  );
};
