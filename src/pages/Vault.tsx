import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Camera,
  Download,
  Edit2,
  Eye,
  FileText,
  Folder,
  FolderPlus,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/navigation/AppShell';
import { GlassSidebar } from '@/components/navigation/GlassSidebar';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { useAppStore } from '@/stores/useAppStore';
import { useStatusStore } from '@/stores/useStatusStore';
import { formatBytes } from '@/utils/imageProcessor';
import { getVaultBlob } from '@/utils/vaultDb';
import { isSupabaseConfigured, supabase } from '@/services/supabase';
import type { VaultDocument } from '@/types';

export const Vault: React.FC = () => {
  const navigate = useNavigate();
  const user = useAppStore((s) => s.user);
  const folders = useAppStore((s) => s.folders);
  const documents = useAppStore((s) => s.documents);
  const createFolder = useAppStore((s) => s.createFolder);
  const uploadDocument = useAppStore((s) => s.uploadDocument);
  const renameDocument = useAppStore((s) => s.renameDocument);
  const moveDocument = useAppStore((s) => s.moveDocument);
  const deleteDocument = useAppStore((s) => s.deleteDocument);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFolder, setSelectedFolder] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [newFolderName, setNewFolderName] = useState('');
  const [showNewFolder, setShowNewFolder] = useState(false);

  const [previewDoc, setPreviewDoc] = useState<{ doc: VaultDocument; url: string } | null>(null);
  const [renameTarget, setRenameTarget] = useState<VaultDocument | null>(null);
  const [renameVal, setRenameVal] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<VaultDocument | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [vaultBusyMsg, setVaultBusyMsg] = useState<string | null>(null);

  useEffect(() => {
    const onSectionHome = (e: Event) => {
      const detail = (e as CustomEvent<{ to?: string }>).detail;
      if (detail?.to === '/vault') {
        setSelectedFolder('all');
        setSearch('');
        setShowNewFolder(false);
        setPreviewDoc(null);
        setRenameTarget(null);
        setDeleteTarget(null);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    window.addEventListener('slh:section-home', onSectionHome);
    return () => window.removeEventListener('slh:section-home', onSectionHome);
  }, []);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((d) => {
      const folderOk = selectedFolder === 'all' || d.folder_id === selectedFolder;
      const searchOk = !q || d.title.toLowerCase().includes(q);
      return folderOk && searchOk;
    });
  }, [documents, selectedFolder, search]);

  const totalStorage = documents.reduce((acc, d) => acc + d.file_size_bytes, 0);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3000);
  };

  const resolveDocUrl = async (doc: VaultDocument): Promise<string | null> => {
    if (isSupabaseConfigured && supabase && user?.auth_mode === 'supabase' && !doc.has_local_blob) {
      const { data } = await supabase.storage
        .from('documents')
        .createSignedUrl(doc.storage_path, 300);
      if (data?.signedUrl) return data.signedUrl;
    }
    const blob = await getVaultBlob(doc.id);
    if (!blob) return null;
    return URL.createObjectURL(blob);
  };

  const handlePreview = async (doc: VaultDocument) => {
    setVaultBusyMsg(`Loading "${doc.title}"...`);
    useStatusStore.getState().startOperation({
      key: 'vault-busy',
      mode: 'fullscreen',
      category: 'vault',
      silent: true,
      title: 'Vault',
      messages: [`Loading "${doc.title}"...`],
    });
    try {
      const url = await resolveDocUrl(doc);
      if (!url) {
        showToast('File binary could not be located on this device.');
        return;
      }
      setPreviewDoc({ doc, url });
    } finally {
      useStatusStore.getState().finishOperation('vault-busy');
      setVaultBusyMsg(null);
    }
  };

  const handleDownload = async (doc: VaultDocument) => {
    setVaultBusyMsg(`Preparing download for "${doc.title}"...`);
    useStatusStore.getState().startOperation({
      key: 'vault-busy',
      mode: 'fullscreen',
      category: 'vault',
      silent: true,
      title: 'Vault',
      messages: [`Preparing download for "${doc.title}"...`],
    });
    try {
      const url = await resolveDocUrl(doc);
      if (!url) {
        showToast('File binary could not be located on this device.');
        return;
      }
      const a = document.createElement('a');
      a.href = url;
      const ext = doc.mime_type.includes('pdf') ? 'pdf' : 'jpg';
      a.download = `${doc.title.replace(/\s+/g, '_')}.${ext}`;
      a.click();
      if (url.startsWith('blob:')) window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      useStatusStore.getState().finishOperation('vault-busy');
      setVaultBusyMsg(null);
    }
  };

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    const targetFolder = selectedFolder === 'all' ? folders[0]?.id ?? null : selectedFolder;
    if (!files.length) return;
    setVaultBusyMsg(`Uploading ${files.length} document${files.length > 1 ? 's' : ''} securely...`);
    useStatusStore.getState().startOperation({
      key: 'vault-busy',
      mode: 'fullscreen',
      category: 'vault',
      silent: true,
      title: 'Vault Upload',
      messages: ['Uploading documents securely...'],
    });
    try {
      for (const file of files) {
        await uploadDocument({
          title: file.name.replace(/\.[^.]+$/, ''),
          folderId: targetFolder,
          blob: file,
          mimeType: file.type || 'application/pdf',
          pageCount: 1,
          source: 'upload',
        });
      }
      showToast(`Uploaded ${files.length} document(s) securely.`);
    } finally {
      useStatusStore.getState().finishOperation('vault-busy');
      setVaultBusyMsg(null);
      e.target.value = '';
    }
  };

  return (
    <AppShell>
      <div className="theme-vault space-y-6 lg:pl-[240px]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="font-mono-tech text-[11px] tracking-[0.22em] text-[#1F3D2B] dark:text-[#62AD80]">
              ENCRYPTED DOCUMENT VAULT
            </p>
            <h1 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-[var(--fg-primary)]">
              Private Cloud Vault
            </h1>
            <p className="mt-1 text-sm text-[var(--fg-secondary)] flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[#1F3D2B] dark:text-[#62AD80]" />
              {user?.auth_mode === 'supabase'
                ? 'Protected by Supabase private bucket RLS & signed URLs'
                : 'Stored privately in local IndexedDB (add Supabase keys for cloud sync)'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,image/*"
              multiple
              onChange={handleUploadFiles}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => useStatusStore.getState().runPetGateNavigation(() => navigate('/scanner'))}
              className="zv-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-medium"
            >
              <Camera className="h-4 w-4 text-[#1F3D2B] dark:text-[#62AD80]" /> Scan New
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="zv-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold"
            >
              <Upload className="h-4 w-4" /> Upload File
            </button>
          </div>
        </div>

        {toast && (
          <div className="glass-panel-strong rounded-xl border border-[#8B5CF6]/45 px-4 py-2.5 text-xs font-medium text-[var(--fg-primary)]">
            {toast}
          </div>
        )}

        <div className="grid gap-6">
          {/* Folders Glassmorphic Sidebar with Expandable Submenus */}
          <GlassSidebar
            scopeId="vault"
            ariaLabel="Vault folders sidebar"
            mobileTriggerLabel="Folders"
            title="Folders"
            subtitle="Private Vault"
            headerAction={
              <button
                type="button"
                aria-label="Create folder"
                title="Create folder"
                onClick={() => setShowNewFolder((v) => !v)}
                className="zv-glass-icon-btn grid h-8 w-8 place-items-center rounded-lg transition active:scale-95"
              >
                <FolderPlus className="h-4 w-4" />
              </button>
            }
            aboveItems={
              showNewFolder ? (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newFolderName.trim()) return;
                    await createFolder(newFolderName);
                    setNewFolderName('');
                    setShowNewFolder(false);
                  }}
                  className="flex gap-1.5 pb-2 px-1"
                >
                  <input
                    type="text"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder="Folder name"
                    className="flex-1 min-w-0 rounded-lg border border-[var(--border-editorial)] bg-[var(--bg-base)] px-2.5 py-1.5 text-xs text-[var(--fg-primary)]"
                  />
                  <button
                    type="submit"
                    className="zv-btn-primary rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                  >
                    Add
                  </button>
                </form>
              ) : null
            }
            items={[
              {
                id: 'all',
                label: 'All Documents',
                icon: Folder,
                active: selectedFolder === 'all',
                badge: <span className="font-mono-tech text-[10px] opacity-75">{documents.length}</span>,
                onClick: () => setSelectedFolder('all'),
              },
              {
                id: 'folders-group',
                label: 'Folders',
                icon: FolderPlus,
                defaultExpanded: true,
                active: selectedFolder !== 'all',
                badge: <span className="font-mono-tech text-[10px] opacity-75">{folders.length}</span>,
                onClick: () => {},
                subItems: folders.map((f) => ({
                  id: f.id,
                  label: f.name,
                  active: selectedFolder === f.id,
                  badge: (
                    <span className="font-mono-tech text-[10px] opacity-75">
                      {documents.filter((d) => d.folder_id === f.id).length}
                    </span>
                  ),
                  onClick: () => setSelectedFolder(f.id),
                })),
              },
            ]}
            footer={
              <div className="px-2 text-[11px] zv-glass-subtitle">
                Total stored: <strong className="zv-glass-title">{formatBytes(totalStorage)}</strong>
              </div>
            }
          />

          {/* Documents Grid */}
          <div className="space-y-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--fg-secondary)]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search vault documents..."
                className="glass-panel w-full rounded-2xl py-3 pl-11 pr-4 text-sm text-[var(--fg-primary)] placeholder:text-[var(--fg-placeholder)] focus:border-[#8B5CF6] focus:outline-none"
              />
            </div>

            {filteredDocs.length === 0 ? (
              <div className="glass-panel rounded-3xl p-12 text-center space-y-3">
                <FileText className="mx-auto h-10 w-10 text-[#1F3D2B]/60 dark:text-[#62AD80]/70" />
                <h2 className="font-display text-lg font-semibold text-[var(--fg-primary)]">No documents here yet</h2>
                <p className="text-xs text-[var(--fg-secondary)] max-w-sm mx-auto">
                  Scan a multi-page PDF with your camera or upload existing PDFs and images to store them safely.
                </p>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {filteredDocs.map((doc) => {
                  const folderName = folders.find((f) => f.id === doc.folder_id)?.name ?? 'Unfiled';
                  return (
                    <div
                      key={doc.id}
                      className="glass-panel-strong rounded-2xl p-4 flex flex-col gap-3 hover:border-[#1F3D2B] dark:hover:border-[#8B5CF6]/50 transition"
                    >
                      <div className="flex items-start gap-3">
                        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#1F3D2B]/12 dark:bg-[#1F3D2B]/45 text-[#1F3D2B] dark:text-[#E8DCC4]">
                          <FileText className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="font-display text-sm font-bold text-[var(--fg-primary)] truncate">
                            {doc.title}
                          </h3>
                          <p className="text-[11px] text-[var(--fg-secondary)]">
                            {folderName} · {doc.page_count}p · {formatBytes(doc.file_size_bytes)}
                          </p>
                          <p className="font-mono-tech text-[10px] text-[#8B5CF6] uppercase mt-0.5">
                            {doc.source === 'scanner' ? 'Scanned PDF' : 'Uploaded'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-editorial)]">
                        <select
                          aria-label="Move folder"
                          value={doc.folder_id ?? ''}
                          onChange={(e) => moveDocument(doc.id, e.target.value || null)}
                          className="max-w-[130px] rounded-lg border border-[var(--border-editorial)] px-2 py-1 text-[11px] text-[var(--fg-body)]"
                        >
                          {folders.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.name}
                            </option>
                          ))}
                        </select>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            title="Preview"
                            onClick={() => handlePreview(doc)}
                            className="rounded-lg p-1.5 text-[var(--fg-secondary)] hover:bg-[#1F3D2B]/10 hover:text-[#1F3D2B] dark:hover:text-[#E8DCC4]"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            title="Rename"
                            onClick={() => {
                              setRenameTarget(doc);
                              setRenameVal(doc.title);
                            }}
                            className="rounded-lg p-1.5 text-[var(--fg-secondary)] hover:bg-[#1F3D2B]/10 hover:text-[var(--fg-primary)]"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            title="Download"
                            onClick={() => handleDownload(doc)}
                            className="rounded-lg p-1.5 text-[var(--fg-secondary)] hover:bg-[#1F3D2B]/10 hover:text-[#1F3D2B] dark:hover:text-[#62AD80]"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            title="Delete"
                            onClick={() => setDeleteTarget(doc)}
                            className="rounded-lg p-1.5 text-[var(--fg-secondary)] hover:bg-rose-500/20 hover:text-rose-500"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 backdrop-blur-sm p-4">
          <div className="glass-panel-strong w-full max-w-4xl h-[86dvh] flex flex-col rounded-3xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--border-editorial)] px-5 py-3">
              <h2 className="font-display text-sm font-bold text-[var(--fg-primary)] truncate">
                {previewDoc.doc.title}
              </h2>
              <button
                type="button"
                aria-label="Close preview"
                onClick={() => {
                  if (previewDoc.url.startsWith('blob:')) URL.revokeObjectURL(previewDoc.url);
                  setPreviewDoc(null);
                }}
                className="rounded-lg p-1.5 text-[var(--fg-secondary)] hover:bg-[var(--bg-subcard)] hover:text-[var(--fg-primary)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 bg-[#0C0C0C] text-[#F4EFE6] overflow-auto grid place-items-center p-2">
              {previewDoc.doc.mime_type.includes('pdf') ? (
                <iframe src={previewDoc.url} title={previewDoc.doc.title} className="h-full w-full rounded-xl" />
              ) : (
                <img src={previewDoc.url} alt={previewDoc.doc.title} className="max-h-full max-w-full rounded-xl object-contain" />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Rename Modal */}
      {renameTarget && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 backdrop-blur-sm p-4">
          <div className="glass-panel-strong w-full max-w-sm rounded-3xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[var(--fg-primary)]">Rename Document</h2>
            <input
              type="text"
              value={renameVal}
              onChange={(e) => setRenameVal(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] px-3 py-2 text-sm text-[var(--fg-primary)]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="zv-btn-secondary rounded-xl px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (renameVal.trim()) await renameDocument(renameTarget.id, renameVal);
                  setRenameTarget(null);
                  showToast('Document renamed.');
                }}
                className="zv-btn-primary rounded-xl px-4 py-2 text-xs font-semibold"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Document?"
        description={`"${deleteTarget?.title ?? ''}" will be permanently deleted from your private vault.`}
        confirmLabel="Delete"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) await deleteDocument(deleteTarget.id);
          setDeleteTarget(null);
          showToast('Document removed.');
        }}
      />
    </AppShell>
  );
};
