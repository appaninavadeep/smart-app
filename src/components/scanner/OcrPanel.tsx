import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileText,
  Languages,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { UniversalStatusAnimation } from '@/components/status/UniversalStatusAnimation';
import { useStatusStore } from '@/stores/useStatusStore';
import type { ScannedPage } from '@/types';
import { OCR_LANGUAGES, runOcrOnImage } from '@/utils/scannerTools';

interface OcrPanelProps {
  activePage: ScannedPage | null;
  initialText?: string;
  onSavePageOcr?: (pageId: string, text: string) => void;
  onClose?: () => void;
}

export const OcrPanel: React.FC<OcrPanelProps> = ({
  activePage,
  initialText = '',
  onSavePageOcr,
  onClose,
}) => {
  const [ocrLang, setOcrLang] = useState('eng');
  const [text, setText] = useState(activePage?.ocrText ?? initialText);
  const [running, setRunning] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [progressStatus, setProgressStatus] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [copied, setCopied] = useState(false);

  const matchCount = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q || !text) return 0;
    return text.toLowerCase().split(q).length - 1;
  }, [text, searchTerm]);

  const handleRunOcr = async () => {
    if (!activePage) {
      setErrorMsg('Capture, import an image, or import a PDF page first to run OCR.');
      return;
    }
    setRunning(true);
    setErrorMsg(null);
    setProgressPct(4);
    setProgressStatus('Initializing browser OCR worker...');
    useStatusStore.getState().startOperation({
      key: 'scanner-ocr',
      mode: 'fullscreen',
      category: 'scanner',
      silent: true,
      title: 'Extracting Text',
      messages: ['Reading document locally...'],
    });
    try {
      const result = await runOcrOnImage(activePage.processedDataUrl, ocrLang, (pct, status) => {
        setProgressPct(pct);
        setProgressStatus(status);
      });
      if (!result) {
        setErrorMsg('OCR completed, but no readable characters were recognized. Try Auto Enhance or B&W filter first.');
      } else {
        setText(result);
        onSavePageOcr?.(activePage.id, result);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `OCR error (${err.message}). Check network access if downloading ${ocrLang} language data for the first time.`
          : 'OCR engine failed to process this page.'
      );
    } finally {
      useStatusStore.getState().finishOperation('scanner-ocr');
      setRunning(false);
    }
  };

  const handleCopy = async () => {
    if (!text) return;
    await navigator.clipboard?.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadTxt = () => {
    if (!text) return;
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ocr-text-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="cam-surface rounded-3xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#1F3D2B]/15 dark:bg-[#1F3D2B]/45 text-[#1F3D2B] dark:text-[#62AD80]">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--fg-primary)]">
              Extract Text (Browser OCR)
            </h2>
            <p className="text-xs text-[var(--fg-secondary)]">
              Runs locally via Tesseract.js Web Worker. Supports English, Hindi, Kannada, Telugu &amp; Malayalam.
            </p>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="cam-subsurface rounded-xl px-3 py-1.5 text-xs text-[var(--fg-primary)] inline-flex items-center gap-1"
          >
            <X className="h-3.5 w-3.5" /> Close
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <label className="inline-flex items-center gap-2 text-xs text-[var(--fg-secondary)]">
          <Languages className="h-4 w-4 text-[#1F3D2B] dark:text-[#62AD80]" />
          <span>OCR Language</span>
          <select
            value={ocrLang}
            onChange={(e) => setOcrLang(e.target.value)}
            className="rounded-xl border border-[var(--cam-border)] px-3 py-2 text-xs text-[var(--fg-primary)]"
          >
            {OCR_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          disabled={running || !activePage}
          onClick={handleRunOcr}
          className="zv-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-45"
        >
          {running ? <UniversalStatusAnimation variant="button" messages={['Extracting...']} /> : <Sparkles className="h-3.5 w-3.5" />}
          {running ? `Extracting (${progressPct}%)` : 'Extract Text from Active Page'}
        </button>

        {activePage && (
          <span className="text-[11px] text-[var(--fg-secondary)]">
            Active page: {activePage.width}×{activePage.height}px ({activePage.mode})
          </span>
        )}
      </div>

      {running && (
        <div className="space-y-2.5">
          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subcard)]">
            <div
              className="h-full rounded-full bg-[#1F3D2B] dark:bg-[#8B5CF6] transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="text-[11px] font-mono-tech text-[var(--fg-secondary)]">
            {progressStatus} · {progressPct}%
          </p>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-amber-500/45 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200">
          {errorMsg}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--fg-secondary)]" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search recognized text..."
            className="w-full rounded-xl border border-[var(--cam-border)] py-1.5 pl-9 pr-3 text-xs text-[var(--fg-primary)]"
          />
        </div>
        {searchTerm.trim() && (
          <span className="text-[11px] font-mono-tech text-[#8B5CF6]">
            {matchCount} match{matchCount === 1 ? '' : 'es'}
          </span>
        )}
        <div className="flex gap-1.5">
          <button
            type="button"
            disabled={!text}
            onClick={handleCopy}
            className="cam-subsurface inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs text-[var(--fg-primary)] disabled:opacity-45"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#1F3D2B] dark:text-[#62AD80]" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy Text'}
          </button>
          <button
            type="button"
            disabled={!text}
            onClick={handleDownloadTxt}
            className="cam-subsurface inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs text-[var(--fg-primary)] disabled:opacity-45"
          >
            <Download className="h-3.5 w-3.5 text-[#1F3D2B] dark:text-[#62AD80]" /> Download TXT
          </button>
        </div>
      </div>

      <textarea
        rows={8}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          if (activePage) onSavePageOcr?.(activePage.id, e.target.value);
        }}
        placeholder="Recognized document text will appear here. You can edit, search, copy, or export it as TXT."
        className="w-full rounded-2xl border border-[var(--cam-border)] p-3.5 text-xs sm:text-sm leading-relaxed text-[var(--fg-primary)] focus:border-[#8B5CF6] focus:outline-none"
      />
    </div>
  );
};
