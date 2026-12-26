import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Download,
  Edit2,
  Eye,
  FileText,
  Folder,
  FolderPlus,
  Lock,
  Mail,
  Printer,
  Search,
  Share2,
  ShieldCheck,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { useAppStore } from '@/stores/useAppStore';
import { formatBytes } from '@/utils/imageProcessor';
import {
  clearScannerPin,
  hasScannerPin,
  setScannerPin,
  verifyScannerPin,
} from '@/utils/scannerTools';
import { getVaultBlob } from '@/utils/vaultDb';
import { isSupabaseConfigured, supabase } from '@/services/supabase';
import type { VaultDocument } from '@/types';

interface ScannerDocumentsPanelProps {
  onImportDocumentToScanner?: (doc: VaultDocument, blob: Blob) => void;
  onClose?: () => void;
}

export const ScannerDocumentsPanel: React.FC<ScannerDocumentsPanelProps> = ({
  onImportDocumentToScanner,
  onClose,
}) => {
  const user = useAppStore((s) => s.user);
  const folders = useAppStore((s) => s.folders);
  const documents = useAppStore((s) => s.documents);
  const createFolder = useAppStore((s) => s.createFolder);
  const renameDocument = useAppStore((s) => s.renameDocument);
  const moveDocument = useAppStore((s) => s.moveDocument);
  const deleteDocument = useAppStore((s) => s.deleteDocument);

  const [selectedFolder, setSelectedFolder] = useState('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'name' | 'size'>('date');
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [previewDoc, setPreviewDoc] = useState<{ doc: VaultDocument; url: string } | null>(null);
  const [renameTarget, setRenameTarget] = useState<VaultDocument | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<VaultDocument | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // SHA-256 PIN Gate
  const [pinConfigured, setPinConfigured] = useState(() => hasScannerPin());
  const [unlocked, setUnlocked] = useState(() => !hasScannerPin());
  const [pinInput, setPinInput] = useState('');
  const [showPinSetup, setShowPinSetup] = useState(false);
  const [newPinInput, setNewPinInput] = useState('');

  const showStatus = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg(null), 3200);
  };

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = documents.filter((d) => {
      const folderOk = selectedFolder === 'all' || d.folder_id === selectedFolder;
      const searchOk = !q || d.title.toLowerCase().includes(q);
      return folderOk && searchOk;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.title.localeCompare(b.title);
      if (sortBy === 'size') return b.file_size_bytes - a.file_size_bytes;
      return b.created_at.localeCompare(a.created_at);
    });
  }, [documents, selectedFolder, search, sortBy]);

  const resolveBlob = async (doc: VaultDocument): Promise<Blob | null> => {
    const local = await getVaultBlob(doc.id);
    if (local) return local;
    if (isSupabaseConfigured && supabase && user?.auth_mode === 'supabase') {
      const { data } = await supabase.storage
        .from('documents')
        .createSignedUrl(doc.storage_path, 300);
      if (data?.signedUrl) {
        const res = await fetch(data.signedUrl);
        if (res.ok) return res.blob();
      }
    }
    return null;
  };

  const resolveUrl = async (doc: VaultDocument): Promise<string | null> => {
    if (isSupabaseConfigured && supabase && user?.auth_mode === 'supabase' && !doc.has_local_blob) {
      const { data } = await supabase.storage
        .from('documents')
        .createSignedUrl(doc.storage_path, 300);
      if (data?.signedUrl) return data.signedUrl;
    }
    const blob = await getVaultBlob(doc.id);
    return blob ? URL.createObjectURL(blob) : null;
  };

  const handleDownload = async (doc: VaultDocument) => {
    const url = await resolveUrl(doc);
    if (!url) {
      showStatus('Binary unavailable locally for this document.');
      return;
    }
    const ext = doc.mime_type.includes('pdf') ? 'pdf' : doc.mime_type.includes('png') ? 'png' : 'jpg';
    const a = document.createElement('a');
    a.href = url;
    a.download = `${doc.title.replace(/\s+/g, '_')}.${ext}`;
    a.click();
    if (url.startsWith('blob:')) window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handlePrint = async (doc: VaultDocument) => {
    const url = await resolveUrl(doc);
    if (!url) {
      showStatus('Cannot load document for printing.');
      return;
    }
    const w = window.open(url, '_blank', 'noopener,noreferrer');
    if (w) {
      window.setTimeout(() => {
        try {
          w.print();
        } catch {
          // User can trigger browser print in the opened tab
        }
      }, 650);
    }
  };

  const handleShare = async (doc: VaultDocument) => {
    const blob = await resolveBlob(doc);
    const ext = doc.mime_type.includes('pdf') ? 'pdf' : 'jpg';
    const navShare = navigator as Navigator & {
      canShare?: (data: ShareData) => boolean;
    };
    if (blob && navShare.share) {
      try {
        const file = new File([blob], `${doc.title.replace(/\s+/g, '_')}.${ext}`, {
          type: doc.mime_type,
        });
        if (!navShare.canShare || navShare.canShare({ files: [file] })) {
          await navShare.share({ title: doc.title, files: [file] });
          return;
        }
      } catch {
        // Cancelled or unsupported file share; fall back cleanly below
      }
    }
    if (navigator.share) {
      try {
        await navigator.share({
          title: doc.title,
          text: `${doc.title} (${doc.page_count} pages, ${formatBytes(doc.file_size_bytes)})`,
        });
        return;
      } catch {
        // ignore cancel
      }
    }
    showStatus('Native file share is unavailable here — use Download or Email Share.');
  };

  const handleEmailShare = (doc: VaultDocument) => {
    const subject = encodeURIComponent(`Document: ${doc.title}`);
    const body = encodeURIComponent(
      `Document details:\nTitle: ${doc.title}\nPages: ${doc.page_count}\nSize: ${formatBytes(doc.file_size_bytes)}\n\nPlease attach the downloaded PDF from Zenvora.`
    );
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  };

  if (!unlocked) {
    return (
      <div className="cam-surface rounded-3xl p-6 text-center space-y-4">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-sky-500/15 text-sky-500 dark:text-cyan-300">
          <Lock className="h-6 w-6" />
        </div>
        <h2 className="font-display text-lg font-bold text-[var(--fg-primary)]">
          My Documents Locked
        </h2>
        <p className="text-xs text-[var(--fg-secondary)] max-w-sm mx-auto">
          Enter your PIN to access your saved documents. PIN is verified against a local SHA-256 hash.
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await verifyScannerPin(pinInput);
            if (ok) {
              setUnlocked(true);
              setPinInput('');
            } else {
              showStatus('Incorrect PIN. Please try again.');
            }
          }}
          className="mx-auto flex max-w-xs gap-2"
        >
          <input
            type="password"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="Enter PIN..."
            className="flex-1 rounded-xl border border-[var(--cam-border)] bg-white dark:bg-slate-950/70 px-3 py-2 text-xs text-[var(--fg-primary)]"
          />
          <button
            type="submit"
            className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-white"
          >
            Unlock
          </button>
        </form>
        {statusMsg && <p className="text-xs text-rose-500">{statusMsg}</p>}
      </div>
    );
  }

  return (
    <div className="cam-surface rounded-3xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-[var(--fg-primary)] flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-500" />
            My Documents ({documents.length})
          </h2>
          <p className="text-xs text-[var(--fg-secondary)]">
            {user?.auth_mode === 'supabase'
              ? 'Private to your signed-in account via Supabase Storage RLS + local cache.'
              : 'Stored privately in this browser’s IndexedDB storage.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowNewFolder((v) => !v)}
            className="cam-subsurface inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs text-[var(--fg-primary)]"
          >
            <FolderPlus className="h-3.5 w-3.5 text-emerald-500" /> New Folder
          </button>
          <button
            type="button"
            onClick={() => setShowPinSetup((v) => !v)}
            className="cam-subsurface inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs text-[var(--fg-primary)]"
          >
            {pinConfigured ? <Lock className="h-3.5 w-3.5 text-amber-400" /> : <Unlock className="h-3.5 w-3.5 text-sky-400" />}
            {pinConfigured ? 'PIN Active' : 'Set App PIN'}
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="cam-subsurface rounded-xl px-3 py-1.5 text-xs text-[var(--fg-primary)]"
            >
              Close
            </button>
          )}
        </div>
      </div>

      {statusMsg && (
        <div className="cam-subsurface rounded-xl border border-sky-400/45 px-4 py-2 text-xs text-sky-600 dark:text-cyan-200">
          {statusMsg}
        </div>
      )}

      {showPinSetup && (
        <div className="cam-subsurface rounded-2xl p-4 space-y-2.5 border border-amber-400/40">
          <p className="text-xs font-semibold text-[var(--fg-primary)]">
            Optional Private Access PIN (SHA-256 hashed locally; protects this My Documents panel, does not encrypt PDF file binaries)
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              type="password"
              value={newPinInput}
              onChange={(e) => setNewPinInput(e.target.value)}
              placeholder="Min 4 digits/chars"
              className="rounded-xl border border-[var(--cam-border)] bg-white dark:bg-slate-950/70 px-3 py-1.5 text-xs text-[var(--fg-primary)]"
            />
            <button
              type="button"
              onClick={async () => {
                try {
                  await setScannerPin(newPinInput);
                  setPinConfigured(true);
                  setNewPinInput('');
                  setShowPinSetup(false);
                  showStatus('Access PIN saved (SHA-256 hash).');
                } catch (err) {
                  showStatus(err instanceof Error ? err.message : 'Invalid PIN.');
                }
              }}
              className="rounded-xl bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950"
            >
              Save PIN
            </button>
            {pinConfigured && (
              <>
                <button
                  type="button"
                  onClick={() => setUnlocked(false)}
                  className="cam-subsurface rounded-xl px-3 py-1.5 text-xs text-[var(--fg-primary)]"
                >
                  Lock Now
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearScannerPin();
                    setPinConfigured(false);
                    setShowPinSetup(false);
                    showStatus('Access PIN removed.');
                  }}
                  className="rounded-xl bg-rose-500/20 px-3 py-1.5 text-xs text-rose-400"
                >
                  Remove PIN
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {showNewFolder && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newFolderName.trim()) return;
            await createFolder(newFolderName.trim());
            setNewFolderName('');
            setShowNewFolder(false);
            showStatus('Folder created.');
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder="Folder name (e.g. Receipts, IDs, Invoices)"
            className="flex-1 rounded-xl border border-[var(--cam-border)] bg-white dark:bg-slate-950/70 px-3 py-2 text-xs text-[var(--fg-primary)]"
          />
          <button
            type="submit"
            className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950"
          >
            Create
          </button>
        </form>
      )}

      {/* Search, Folder Filter, Sort */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--fg-secondary)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search saved documents..."
            className="w-full rounded-xl border border-[var(--cam-border)] bg-white dark:bg-slate-950/70 py-2 pl-9 pr-3 text-xs text-[var(--fg-primary)]"
          />
        </div>

        <select
          value={selectedFolder}
          onChange={(e) => setSelectedFolder(e.target.value)}
          aria-label="Filter by folder"
          className="rounded-xl border border-[var(--cam-border)] bg-white dark:bg-slate-950/80 px-3 py-2 text-xs text-[var(--fg-primary)]"
        >
          <option value="all">All Folders ({documents.length})</option>
          {folders.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>

        <div className="inline-flex items-center gap-1 rounded-xl border border-[var(--cam-border)] px-2.5 py-1.5 text-xs text-[var(--fg-primary)]">
          <ArrowUpDown className="h-3.5 w-3.5 text-sky-500 dark:text-cyan-300" />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'date' | 'name' | 'size')}
            aria-label="Sort documents"
            className="bg-transparent text-xs text-[var(--fg-primary)] focus:outline-none"
          >
            <option value="date">Newest First</option>
            <option value="name">Name (A–Z)</option>
            <option value="size">File Size</option>
          </select>
        </div>
      </div>

      {filteredDocs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--cam-border)] py-10 text-center text-xs text-[var(--fg-secondary)]">
          No documents saved yet. Scan or import files above and save them to your vault.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredDocs.map((doc) => {
            const folderName = folders.find((f) => f.id === doc.folder_id)?.name ?? 'General';
            const formatLabel = doc.mime_type.includes('pdf')
              ? 'PDF'
              : doc.mime_type.includes('png')
              ? 'PNG'
              : 'JPG';

            return (
              <div key={doc.id} className="cam-subsurface rounded-2xl p-4 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-[var(--fg-primary)]">
                      {doc.title}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-[var(--fg-secondary)]">
                      {new Date(doc.created_at).toLocaleDateString()} · {doc.page_count} page{doc.page_count === 1 ? '' : 's'} · {formatLabel} · {formatBytes(doc.file_size_bytes)}
                    </p>
                  </div>
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-full border border-[var(--cam-border)] px-2 py-0.5 text-[10px] text-sky-600 dark:text-cyan-300">
                    <Folder className="h-3 w-3" /> {folderName}
                  </span>
                </div>

                {renameTarget?.id === doc.id && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!renameValue.trim()) return;
                      await renameDocument(doc.id, renameValue.trim());
                      setRenameTarget(null);
                    }}
                    className="flex gap-1.5"
                  >
                    <input
                      type="text"
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      className="flex-1 rounded-lg border border-[var(--cam-border)] bg-white dark:bg-slate-950/80 px-2.5 py-1 text-xs text-[var(--fg-primary)]"
                    />
                    <button type="submit" className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950">
                      Save
                    </button>
                  </form>
                )}

                <div className="flex items-center gap-1.5 text-[11px]">
                  <span className="text-[var(--fg-secondary)]">Folder:</span>
                  <select
                    value={doc.folder_id ?? ''}
                    onChange={(e) => moveDocument(doc.id, e.target.value || null)}
                    className="flex-1 rounded-lg border border-[var(--cam-border)] bg-white dark:bg-slate-950/80 px-2 py-1 text-[11px] text-[var(--fg-primary)]"
                  >
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mt-auto flex flex-wrap gap-1.5 pt-2 border-t border-[var(--cam-border)]">
                  <button
                    type="button"
                    onClick={async () => {
                      const url = await resolveUrl(doc);
                      if (!url) {
                        showStatus('Binary could not be located on this device.');
                        return;
                      }
                      setPreviewDoc({ doc, url });
                    }}
                    className="rounded-lg border border-[var(--cam-border)] px-2.5 py-1 text-[11px] text-[var(--fg-primary)] inline-flex items-center gap-1 hover:border-sky-400/50"
                  >
                    <Eye className="h-3 w-3 text-sky-500 dark:text-cyan-300" /> Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(doc)}
                    className="rounded-lg border border-[var(--cam-border)] px-2.5 py-1 text-[11px] text-[var(--fg-primary)] inline-flex items-center gap-1 hover:border-emerald-400/50"
                  >
                    <Download className="h-3 w-3 text-emerald-500" /> Download
                  </button>
                  <button
                    type="button"
                    onClick={() => handleShare(doc)}
                    className="rounded-lg border border-[var(--cam-border)] px-2 py-1 text-[11px] text-[var(--fg-primary)] inline-flex items-center gap-1"
                    title="Share"
                  >
                    <Share2 className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEmailShare(doc)}
                    className="rounded-lg border border-[var(--cam-border)] px-2 py-1 text-[11px] text-[var(--fg-primary)] inline-flex items-center gap-1"
                    title="Email Share"
                  >
                    <Mail className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePrint(doc)}
                    className="rounded-lg border border-[var(--cam-border)] px-2 py-1 text-[11px] text-[var(--fg-primary)] inline-flex items-center gap-1"
                    title="Print"
                  >
                    <Printer className="h-3 w-3" />
                  </button>
                  {onImportDocumentToScanner && doc.mime_type.includes('pdf') && (
                    <button
                      type="button"
                      onClick={async () => {
                        const blob = await resolveBlob(doc);
                        if (!blob) {
                          showStatus('Could not load PDF binary.');
                          return;
                        }
                        onImportDocumentToScanner(doc, blob);
                      }}
                      className="rounded-lg border border-sky-400/40 bg-sky-500/10 px-2 py-1 text-[11px] text-sky-600 dark:text-cyan-200 inline-flex items-center gap-1"
                      title="Open in Scanner Editor"
                    >
                      <FileText className="h-3 w-3" /> Edit
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setRenameTarget(doc);
                      setRenameValue(doc.title);
                    }}
                    className="rounded-lg border border-[var(--cam-border)] px-2 py-1 text-[11px] text-[var(--fg-primary)]"
                    title="Rename"
                  >
                    <Edit2 className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(doc)}
                    className="rounded-lg border border-rose-500/35 px-2 py-1 text-[11px] text-rose-500"
                    title="Delete"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Preview Modal */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => {
            if (previewDoc.url.startsWith('blob:')) URL.revokeObjectURL(previewDoc.url);
            setPreviewDoc(null);
          }}
        >
          <div
            className="cam-surface w-full max-w-4xl rounded-3xl p-4 sm:p-5 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-[var(--fg-primary)]">
                  {previewDoc.doc.title}
                </h3>
                <p className="text-[11px] text-[var(--fg-secondary)]">
                  {previewDoc.doc.page_count} page(s) · {formatBytes(previewDoc.doc.file_size_bytes)} · {new Date(previewDoc.doc.created_at).toLocaleString()}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleDownload(previewDoc.doc)}
                  className="rounded-xl bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white inline-flex items-center gap-1"
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </button>
                <button
                  type="button"
                  onClick={() => handlePrint(previewDoc.doc)}
                  className="cam-subsurface rounded-xl px-3 py-1.5 text-xs text-[var(--fg-primary)] inline-flex items-center gap-1"
                >
                  <Printer className="h-3.5 w-3.5" /> Print
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (previewDoc.url.startsWith('blob:')) URL.revokeObjectURL(previewDoc.url);
                    setPreviewDoc(null);
                  }}
                  className="cam-subsurface rounded-xl p-1.5 text-[var(--fg-primary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            {previewDoc.doc.mime_type.includes('pdf') ? (
              <iframe
                src={previewDoc.url}
                title={previewDoc.doc.title}
                className="h-[72dvh] w-full rounded-2xl bg-white"
              />
            ) : (
              <img
                src={previewDoc.url}
                alt={previewDoc.doc.title}
                className="mx-auto max-h-[72dvh] rounded-2xl object-contain"
              />
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete document permanently?"
        description={`"${deleteTarget?.title}" will be permanently deleted from your private vault.`}
        confirmLabel="Delete Document"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) await deleteDocument(deleteTarget.id);
          setDeleteTarget(null);
          showStatus('Document deleted.');
        }}
      />
    </div>
  );
};
