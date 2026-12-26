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
            className={`h-8 px-3.5 text-xs font-semibold ${
              category === cat ? '!bg-[#1F3D2B] !text-[#F4EFE6] !border-[#8B5CF6]' : 'text-[var(--fg-secondary)]'
            }`}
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
                <span className="rounded-full border border-[#1F3D2B]/35 bg-[#1F3D2B]/12 dark:border-[#62AD80]/35 dark:bg-[#1F3D2B]/45 px-2 py-0.5 text-[10px] font-semibold text-[#1F3D2B] dark:text-[#E8DCC4]">
                  {tpl.category} {tpl.custom ? '· Custom' : ''}
                </span>
                {tpl.custom && (
                  <button
                    type="button"
                    onClick={() => deleteCustomTemplate(tpl.id)}
                    className="text-[var(--fg-secondary)] hover:text-rose-500"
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
              <button
                type="button"
                onClick={() => useTpl(tpl)}
                className="zv-btn-primary flex-1 h-8 rounded-xl px-3 text-[11px] font-semibold"
              >
                <span className="inline-flex items-center gap-1"><Copy className="h-3.5 w-3.5" /> Use Template</span>
              </button>
            </div>
          </SoapBubbleSurface>
        ))}
      </div>

      {preview && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onClick={() => setPreview(null)}>
          <div className="w-full max-w-lg max-h-[80dvh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <SoapBubbleSurface radius={22} className="p-5 space-y-3">
              <div className="relative z-10 flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-[var(--fg-primary)]">{preview.title}</h3>
                <button type="button" onClick={() => setPreview(null)} className="p-1 text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="relative z-10 space-y-1.5 rounded-xl border border-[var(--border-editorial)] bg-[#0C0C0C] p-3 text-xs text-[#E8DCC4]">
                {preview.blocks.map((b, i) => (
                  <p key={i} className={b.type === 'h1' ? 'font-bold text-sm text-[#F4EFE6]' : b.type === 'h2' ? 'font-semibold text-[#62AD80] pt-1' : 'text-[#E8DCC4]/85'}>
                    {b.type === 'checklist' ? '☐ ' : b.type === 'bullet' ? '• ' : ''}{b.content}
                  </p>
                ))}
              </div>
              <div className="relative z-10 flex justify-end gap-2">
                <SoapBubbleButton onClick={() => setPreview(null)} className="h-9 px-4 text-xs">Close</SoapBubbleButton>
                <button
                  type="button"
                  onClick={() => {
                    useTpl(preview);
                    setPreview(null);
                  }}
                  className="zv-btn-primary h-9 rounded-xl px-4 text-xs font-semibold"
                >
                  Duplicate to Workspace
                </button>
              </div>
            </SoapBubbleSurface>
          </div>
        </div>
      )}
    </div>
  );
};
