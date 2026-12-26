import React, { useCallback, useEffect, useRef, useState } from 'react';
import ReactCrop, { type Crop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Columns2,
  Crop as CropIcon,
  Download,
  Eye,
  FileImage,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  FileUp,
  Flashlight,
  FolderKanban,
  FolderUp,
  GripVertical,
  IdCard,
  Layers,
  PenTool,
  Printer,
  QrCode,
  RotateCcw,
  RotateCw,
  ScanLine,
  Sliders,
  Sparkles,
  SwitchCamera,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/navigation/AppShell';
import { GlassSidebar } from '@/components/navigation/GlassSidebar';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { UniversalStatusAnimation } from '@/components/status/UniversalStatusAnimation';
import { DocumentAnnotator } from '@/components/scanner/DocumentAnnotator';
import { OcrPanel } from '@/components/scanner/OcrPanel';
import { PerspectiveCornerEditor } from '@/components/scanner/PerspectiveCornerEditor';
import { QrScannerPanel } from '@/components/scanner/QrScannerPanel';
import { ScannerDocumentsPanel } from '@/components/scanner/ScannerDocumentsPanel';
import { useAppStore } from '@/stores/useAppStore';
import type {
  CornerPoint,
  EnhancementMode,
  PageAnnotation,
  PdfExportOptions,
  ScannedPage,
  VaultDocument,
} from '@/types';
import {
  DEFAULT_CORNERS,
  DEFAULT_PDF_OPTIONS,
  detectDocumentCorners,
  formatBytes,
  generateConfiguredPdfBlob,
  generateIdSheetDataUrl,
  processDocumentImage,
  renderAnnotatedPageDataUrl,
  warpPerspectiveImage,
} from '@/utils/imageProcessor';
import { safeUUID } from '@/utils/safeCrypto';
import {
  generateAnnotatedPdfWithPdfLib,
  importPdfPagesAndText,
} from '@/utils/scannerTools';

type ScannerToolMode =
  | 'scan'
  | 'multi'
  | 'id_card'
  | 'passport'
  | 'qr'
  | 'pdf'
  | 'ocr'
  | 'documents';

type EditorSubView = 'preview' | 'crop' | 'perspective' | 'annotate';

const ENHANCE_MODES: Array<{ id: EnhancementMode; label: string }> = [
  { id: 'original', label: 'Original' },
  { id: 'auto', label: 'Auto Enhance' },
  { id: 'color', label: 'Magic Color' },
  { id: 'grayscale', label: 'Grayscale' },
  { id: 'bw', label: 'Black & White' },
  { id: 'lighten', label: 'Lighten' },
  { id: 'darken', label: 'Darken' },
];

export const Scanner: React.FC = () => {
  const user = useAppStore((s) => s.user);
  const folders = useAppStore((s) => s.folders);
  const documents = useAppStore((s) => s.documents);
  const createFolder = useAppStore((s) => s.createFolder);
  const uploadDocument = useAppStore((s) => s.uploadDocument);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const idFrontInputRef = useRef<HTMLInputElement>(null);
  const idBackInputRef = useRef<HTMLInputElement>(null);

  const [toolMode, setToolMode] = useState<ScannerToolMode>('scan');
  const [subView, setSubView] = useState<EditorSubView>('preview');

  // Camera state (loaded strictly on user action)
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [pendingCaptureUrl, setPendingCaptureUrl] = useState<string | null>(null);

  // Scanned pages state
  const [pages, setPages] = useState<ScannedPage[]>([]);
  const [activePageId, setActivePageId] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [compareOriginal, setCompareOriginal] = useState(false);
  const [processing, setProcessing] = useState(false);

  // Corner & Crop state
  const [crop, setCrop] = useState<Crop>({ unit: '%', x: 5, y: 5, width: 90, height: 90 });
  const [detectedCorners, setDetectedCorners] = useState<{
    corners: [CornerPoint, CornerPoint, CornerPoint, CornerPoint];
    detected: boolean;
  }>({ corners: [...DEFAULT_CORNERS], detected: false });

  // ID Card / Passport Private Staging
  const [idSideTarget, setIdSideTarget] = useState<'front' | 'back'>('front');
  const [idFrontUrl, setIdFrontUrl] = useState<string | null>(null);
  const [idBackUrl, setIdBackUrl] = useState<string | null>(null);

  // PDF Export & Preview Options
  const [docTitle, setDocTitle] = useState(`Scan-${new Date().toISOString().slice(0, 10)}`);
  const [targetFolderId, setTargetFolderId] = useState<string>(folders[1]?.id ?? folders[0]?.id ?? '');
  const [pdfOpts, setPdfOpts] = useState<PdfExportOptions>(DEFAULT_PDF_OPTIONS);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [importedPdfText, setImportedPdfText] = useState('');
  const [confirmOverwriteOpen, setConfirmOverwriteOpen] = useState(false);

  // Ask Name + Folder BEFORE saving any camera photo, scanned doc, or imported file to Vault DB
  const [saveDialog, setSaveDialog] = useState<{
    kind: 'pages' | 'id_passport' | 'edited';
    pagesCount: number;
  } | null>(null);
  const [saveName, setSaveName] = useState('');
  const [saveFolderId, setSaveFolderId] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [savingToVault, setSavingToVault] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg(null), 3500);
  };

  useEffect(() => {
    const onSectionHome = (e: Event) => {
      const detail = (e as CustomEvent<{ to?: string }>).detail;
      if (detail?.to === '/scanner') {
        setToolMode('scan');
        setSubView('preview');
        setPendingCaptureUrl(null);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    window.addEventListener('slh:section-home', onSectionHome);
    return () => window.removeEventListener('slh:section-home', onSectionHome);
  }, []);

  const activePage = pages.find((p) => p.id === activePageId) ?? pages[0] ?? null;

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
    setTorchOn(false);
    setTorchSupported(false);
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  // Attach live MediaStream whenever the <video> element mounts or remounts (open, Retake, Add Page, ID mode)
  useEffect(() => {
    const vid = videoRef.current;
    const stream = streamRef.current;
    if (!cameraActive || pendingCaptureUrl || !vid || !stream) return;
    if (vid.srcObject !== stream) {
      vid.srcObject = stream;
    }
    void vid.play().catch(() => undefined);
  }, [cameraActive, pendingCaptureUrl, toolMode]);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user' = facingMode, deviceId?: string) => {
      setCameraError(null);
      setPendingCaptureUrl(null);
      stopCamera();
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          'Camera API is unavailable on this browser/origin. Ensure HTTPS or import images/PDFs instead.'
        );
        return;
      }
      try {
        const videoConstraints: MediaTrackConstraints = deviceId
          ? { deviceId: { exact: deviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } }
          : { facingMode: { ideal: mode }, width: { ideal: 1920 }, height: { ideal: 1080 } };

        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: videoConstraints,
            audio: false,
          });
        } catch {
          // Graceful fallback if exact device/resolution constraints are rejected by a mobile lens
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: mode } },
            audio: false,
          });
        }

        streamRef.current = stream;
        const track = stream.getVideoTracks()[0];
        const settings = track?.getSettings?.();
        if (settings?.deviceId) {
          setSelectedDeviceId(settings.deviceId);
        }
        const caps = (track?.getCapabilities?.() ?? {}) as { torch?: boolean };
        setTorchSupported(Boolean(caps.torch));
        setCameraActive(true);

        if (navigator.mediaDevices.enumerateDevices) {
          const all = await navigator.mediaDevices.enumerateDevices();
          setVideoDevices(all.filter((d) => d.kind === 'videoinput'));
        }
      } catch (err) {
        setCameraError(
          err instanceof Error
            ? `Camera access denied or unavailable (${err.message}). Upload images or PDFs directly below.`
            : 'Camera access denied. Use image or PDF import instead.'
        );
      }
    },
    [facingMode, stopCamera]
  );

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({ advanced: [{ torch: next } as MediaTrackConstraintSet] });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  };

  const addDataUrlPage = async (
    dataUrl: string,
    mode: EnhancementMode = 'auto',
    label?: string
  ) => {
    setProcessing(true);
    try {
      const processed = await processDocumentImage(dataUrl, {
        mode,
        rotation: 0,
        sharpness: mode === 'original' ? 0 : 40,
        sharpen: mode !== 'original',
      });
      const newPage: ScannedPage = {
        id: `page-${safeUUID()}`,
        originalDataUrl: dataUrl,
        processedDataUrl: processed.dataUrl,
        mode,
        rotation: 0,
        contrast: 0,
        brightness: 0,
        sharpness: mode === 'original' ? 0 : 40,
        denoise: false,
        sharpen: mode !== 'original',
        width: processed.width,
        height: processed.height,
        timestamp: new Date().toISOString(),
        label,
        annotations: [],
      };
      setPages((prev) => [...prev, newPage]);
      setActivePageId(newPage.id);
      return newPage;
    } finally {
      setProcessing(false);
    }
  };

  const captureVideoFrame = () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
      showToast('Camera stream is still starting — wait a moment and tap Capture.');
      return null;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.92);
  };

  const openSaveToVaultPrompt = useCallback(
    (kind: 'pages' | 'id_passport' | 'edited', suggestedName: string, pagesCount: number) => {
      const cleanName =
        kind === 'edited' && !suggestedName.endsWith('-Edited')
          ? `${suggestedName}-Edited`
          : suggestedName;
      setSaveName(cleanName || `Scan-${new Date().toISOString().slice(0, 10)}`);
      setSaveFolderId(targetFolderId || folders[1]?.id || folders[0]?.id || '');
      setCreatingFolder(false);
      setNewFolderName('');
      setSaveError(null);
      setSaveDialog({ kind, pagesCount });
    },
    [folders, targetFolderId]
  );

  const confirmSaveToVault = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saveDialog || savingToVault) return;
    const cleanTitle = saveName.trim();
    if (!cleanTitle) {
      setSaveError('Please enter a name for this document before saving.');
      return;
    }

    setSavingToVault(true);
    setSaveError(null);
    try {
      let chosenFolderId = saveFolderId || folders[0]?.id || null;
      if (creatingFolder && newFolderName.trim()) {
        const createdFolder = await createFolder(newFolderName.trim());
        chosenFolderId = createdFolder.id;
      }

      let blob: Blob;
      let pageCount = 1;

      if (saveDialog.kind === 'id_passport' && idFrontUrl) {
        const modeLabel = toolMode === 'passport' ? 'PASSPORT' : 'ID CARD';
        const combined = await generateIdSheetDataUrl(
          idFrontUrl,
          toolMode === 'id_card' ? idBackUrl : null,
          modeLabel
        );
        const sheetPage: ScannedPage = {
          id: `id-${safeUUID()}`,
          originalDataUrl: combined.dataUrl,
          processedDataUrl: combined.dataUrl,
          mode: 'original',
          rotation: 0,
          contrast: 0,
          brightness: 0,
          sharpen: false,
          width: combined.width,
          height: combined.height,
          timestamp: new Date().toISOString(),
        };
        blob = await generateConfiguredPdfBlob([sheetPage], cleanTitle, {
          ...pdfOpts,
          pageSize: 'a4',
          orientation: 'portrait',
        });
        pageCount = 1;
      } else {
        if (!pages.length) {
          setSaveError('No scanned pages to save.');
          setSavingToVault(false);
          return;
        }
        const usePdfLib =
          saveDialog.kind === 'edited' || pages.some((p) => (p.annotations?.length ?? 0) > 0);
        blob = usePdfLib
          ? await generateAnnotatedPdfWithPdfLib(pages, cleanTitle, pdfOpts)
          : await generateConfiguredPdfBlob(pages, cleanTitle, pdfOpts);
        pageCount = pages.length;
      }

      await uploadDocument({
        title: cleanTitle,
        folderId: chosenFolderId,
        blob,
        mimeType: 'application/pdf',
        pageCount,
        source: 'scanner',
      });

      setDocTitle(cleanTitle);
      if (chosenFolderId) setTargetFolderId(chosenFolderId);
      setSaveDialog(null);
      showToast(
        user?.auth_mode === 'supabase'
          ? `Saved "${cleanTitle}.pdf" (${formatBytes(blob.size)}) to Vault database (0 bytes stored on device).`
          : `Saved "${cleanTitle}.pdf" to Vault session (Sign in for permanent Cloud Database storage).`
      );
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save document to Vault.');
    } finally {
      setSavingToVault(false);
    }
  };

  const handleCaptureClick = async () => {
    const frameUrl = captureVideoFrame();
    if (!frameUrl) return;

    if (toolMode === 'id_card' || toolMode === 'passport') {
      const processed = await processDocumentImage(frameUrl, { mode: 'color', sharpness: 35 });
      if (toolMode === 'id_card') {
        if (idSideTarget === 'front') {
          setIdFrontUrl(processed.dataUrl);
          setIdSideTarget('back');
          showToast('ID Front captured! Capture Back side next, or click Save to Vault.');
        } else {
          setIdBackUrl(processed.dataUrl);
          stopCamera();
          openSaveToVaultPrompt('id_passport', docTitle, 1);
        }
      } else {
        setIdFrontUrl(processed.dataUrl);
        stopCamera();
        openSaveToVaultPrompt('id_passport', docTitle, 1);
      }
      return;
    }

    if (toolMode === 'multi') {
      await addDataUrlPage(frameUrl, 'auto');
      showToast(`Captured Page ${pages.length + 1}. Capture next page or tap Done to name & save to Vault.`);
      return;
    }

    // Single scan confirm/retake review
    setPendingCaptureUrl(frameUrl);
  };

  const handleConfirmPendingCapture = async (keepCameraOpen: boolean) => {
    if (!pendingCaptureUrl) return;
    const url = pendingCaptureUrl;
    setPendingCaptureUrl(null);
    const added = await addDataUrlPage(url, 'auto');
    if (!keepCameraOpen) {
      stopCamera();
      const edges = await detectDocumentCorners(url);
      setDetectedCorners(edges);
      setSubView(edges.detected ? 'perspective' : 'preview');
      openSaveToVaultPrompt('pages', docTitle, added ? pages.length + 1 : pages.length);
    } else {
      showToast(`Added Page ${pages.length + 1}. Tap Done when ready to name & save to Vault.`);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!files.length) return;
    stopCamera();
    let added = 0;
    let firstTitle = '';
    for (const file of files) {
      if (!file.type.startsWith('image/')) continue;
      const base = file.name.replace(/\.[^.]+$/, '');
      if (!firstTitle) firstTitle = base;
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
      });
      await addDataUrlPage(dataUrl, 'auto', base);
      added += 1;
    }
    if (added > 0) {
      const suggested = added === 1 && firstTitle ? firstTitle : docTitle;
      setDocTitle(suggested);
      setSubView('preview');
      if (toolMode === 'qr' || toolMode === 'documents') setToolMode('scan');
      openSaveToVaultPrompt('pages', suggested, pages.length + added);
    }
  };

  const handlePdfImport = async (file: File) => {
    stopCamera();
    setProcessing(true);
    try {
      const result = await importPdfPagesAndText(file, (cur, tot) => {
        setStatusMsg(`Importing PDF page ${cur} of ${tot}...`);
      });
      if (!result.pages.length) {
        showToast('No renderable pages found in that PDF.');
        return;
      }
      const created: ScannedPage[] = result.pages.map((p, i) => ({
        id: `page-${safeUUID()}`,
        originalDataUrl: p.dataUrl,
        processedDataUrl: p.dataUrl,
        mode: 'original',
        rotation: 0,
        contrast: 0,
        brightness: 0,
        sharpness: 0,
        denoise: false,
        sharpen: false,
        width: p.width,
        height: p.height,
        timestamp: new Date().toISOString(),
        label: `${file.name.replace(/\.pdf$/i, '')} p.${i + 1}`,
        annotations: [],
      }));
      setPages((prev) => [...prev, ...created]);
      setActivePageId(created[0].id);
      if (result.extractedText) setImportedPdfText(result.extractedText);
      const pdfName = file.name.replace(/\.pdf$/i, '');
      setDocTitle(pdfName);
      setSubView('preview');
      if (toolMode === 'documents' || toolMode === 'qr') setToolMode('pdf');
      openSaveToVaultPrompt('pages', pdfName, pages.length + created.length);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'PDF import failed.');
    } finally {
      setProcessing(false);
    }
  };

  const reprocessActive = async (
    patch: Partial<ScannedPage>,
    customCrop?: { x: number; y: number; width: number; height: number }
  ) => {
    if (!activePage) return;
    const next = { ...activePage, ...patch };
    setProcessing(true);
    try {
      const result = await processDocumentImage(next.originalDataUrl, {
        mode: next.mode,
        rotation: next.rotation,
        contrast: next.contrast,
        brightness: next.brightness,
        sharpness: next.sharpness ?? (next.sharpen ? 45 : 0),
        sharpen: next.sharpen,
        denoise: next.denoise,
        crop: customCrop,
        quality: pdfOpts.quality,
      });
      setPages((prev) =>
        prev.map((p) =>
          p.id === next.id
            ? {
                ...next,
                originalDataUrl: customCrop ? result.dataUrl : next.originalDataUrl,
                processedDataUrl: result.dataUrl,
                width: result.width,
                height: result.height,
              }
            : p
        )
      );
    } finally {
      setProcessing(false);
    }
  };

  const reorderPages = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || toIdx < 0 || toIdx >= pages.length) return;
    setPages((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return copy;
    });
  };

  const rotatePageAt = async (page: ScannedPage) => {
    const nextRot = (page.rotation + 90) % 360;
    setProcessing(true);
    try {
      const res = await processDocumentImage(page.originalDataUrl, {
        mode: page.mode,
        rotation: nextRot,
        contrast: page.contrast,
        brightness: page.brightness,
        sharpness: page.sharpness ?? 35,
        denoise: page.denoise,
      });
      setPages((prev) =>
        prev.map((p) =>
          p.id === page.id
            ? { ...p, rotation: nextRot, processedDataUrl: res.dataUrl, width: res.width, height: res.height }
            : p
        )
      );
    } finally {
      setProcessing(false);
    }
  };

  const deletePage = (id: string) => {
    setPages((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (activePageId === id) setActivePageId(next[0]?.id ?? null);
      return next;
    });
  };

  const exportDocument = async (
    action: 'download_pdf' | 'vault_pdf' | 'preview_pdf' | 'download_jpg' | 'download_png' | 'print' | 'save_edited_pdf'
  ) => {
    if (!pages.length) return;
    setProcessing(true);
    try {
      const title = docTitle.trim() || `Scan-${new Date().toISOString().slice(0, 10)}`;
      if (action === 'download_jpg' || action === 'download_png') {
        const target = activePage ?? pages[0];
        const mime = action === 'download_png' ? 'image/png' : 'image/jpeg';
        const dataUrl = await renderAnnotatedPageDataUrl(target, mime, pdfOpts.quality);
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = `${title.replace(/\s+/g, '_')}.${action === 'download_png' ? 'png' : 'jpg'}`;
        a.click();
        showToast(`Downloaded ${action === 'download_png' ? 'PNG' : 'JPG'} image.`);
        return;
      }

      const usePdfLib =
        action === 'save_edited_pdf' || pages.some((p) => (p.annotations?.length ?? 0) > 0);
      const blob = usePdfLib
        ? await generateAnnotatedPdfWithPdfLib(pages, title, pdfOpts)
        : await generateConfiguredPdfBlob(pages, title, pdfOpts);

      if (action === 'preview_pdf') {
        if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
        setPdfPreviewUrl(URL.createObjectURL(blob));
        return;
      }

      if (action === 'print') {
        const url = URL.createObjectURL(blob);
        const w = window.open(url, '_blank', 'noopener,noreferrer');
        if (w) window.setTimeout(() => { try { w.print(); } catch {} }, 600);
        return;
      }

      if (action === 'vault_pdf' || action === 'save_edited_pdf') {
        openSaveToVaultPrompt(
          action === 'save_edited_pdf' ? 'edited' : 'pages',
          title,
          pages.length
        );
        return;
      }

      // Download PDF
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${title.replace(/\s+/g, '_')}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Downloaded ${pdfOpts.pageSize.toUpperCase()} PDF (${formatBytes(blob.size)}).`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setProcessing(false);
    }
  };

  const handleCombineIdOrPassport = async (saveToVault: boolean, asJpg: boolean) => {
    if (!idFrontUrl) return;
    setProcessing(true);
    try {
      const modeLabel = toolMode === 'passport' ? 'PASSPORT' : 'ID CARD';
      const combined = await generateIdSheetDataUrl(
        idFrontUrl,
        toolMode === 'id_card' ? idBackUrl : null,
        modeLabel
      );
      const labelTitle = `${docTitle.trim() || modeLabel.replace(' ', '_')}`;
      if (asJpg) {
        const a = document.createElement('a');
        a.href = combined.dataUrl;
        a.download = `${labelTitle.replace(/\s+/g, '_')}.jpg`;
        a.click();
        showToast(`Exported private ${modeLabel} sheet as JPG.`);
        return;
      }

      const sheetPage: ScannedPage = {
        id: `id-${safeUUID()}`,
        originalDataUrl: combined.dataUrl,
        processedDataUrl: combined.dataUrl,
        mode: 'original',
        rotation: 0,
        contrast: 0,
        brightness: 0,
        sharpen: false,
        width: combined.width,
        height: combined.height,
        timestamp: new Date().toISOString(),
      };
      const blob = await generateConfiguredPdfBlob([sheetPage], labelTitle, {
        ...pdfOpts,
        pageSize: 'a4',
        orientation: 'portrait',
      });
      if (saveToVault) {
        await uploadDocument({
          title: labelTitle,
          folderId: targetFolderId || folders[0]?.id || null,
          blob,
          mimeType: 'application/pdf',
          pageCount: 1,
          source: 'scanner',
        });
        showToast(`Saved private ${modeLabel} PDF (${formatBytes(blob.size)}) to My Documents.`);
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${labelTitle.replace(/\s+/g, '_')}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
        showToast(`Downloaded private ${modeLabel} PDF.`);
      }
    } finally {
      setProcessing(false);
    }
  };

  const DASHBOARD_CARDS: Array<{
    id: string;
    label: string;
    hint: string;
    icon: React.ComponentType<{ className?: string }>;
    accent: string;
    active: boolean;
    onClick: () => void;
  }> = [
    {
      id: 'scan',
      label: 'Scan Document',
      hint: 'Smart camera + edge crop',
      icon: Camera,
      accent: 'text-[#1F3D2B] dark:text-[#62AD80]',
      active: toolMode === 'scan',
      onClick: () => {
        setToolMode('scan');
        setSubView('preview');
        void startCamera('environment');
      },
    },
    {
      id: 'multi',
      label: 'Scan Multiple Pages',
      hint: `${pages.length} queued`,
      icon: Layers,
      accent: 'text-[#8B5CF6]',
      active: toolMode === 'multi',
      onClick: () => {
        setToolMode('multi');
        setSubView('preview');
        void startCamera('environment');
      },
    },
    {
      id: 'import_img',
      label: 'Import Image',
      hint: 'JPG, PNG, WebP',
      icon: FileImage,
      accent: 'text-[#1F3D2B] dark:text-[#62AD80]',
      active: false,
      onClick: () => imageInputRef.current?.click(),
    },
    {
      id: 'import_pdf',
      label: 'Import PDF',
      hint: 'Edit, OCR & reorder',
      icon: FileUp,
      accent: 'text-[#C49B57]',
      active: false,
      onClick: () => pdfInputRef.current?.click(),
    },
    {
      id: 'id_card',
      label: 'ID Card Scanner',
      hint: 'Front + Back A4 sheet',
      icon: IdCard,
      accent: 'text-[#1F3D2B] dark:text-[#62AD80]',
      active: toolMode === 'id_card',
      onClick: () => {
        stopCamera();
        setToolMode('id_card');
        setDocTitle(`ID-Card-${new Date().toISOString().slice(0, 10)}`);
      },
    },
    {
      id: 'passport',
      label: 'Passport Scanner',
      hint: 'Private bio-page copy',
      icon: ScanLine,
      accent: 'text-[#8B5CF6]',
      active: toolMode === 'passport',
      onClick: () => {
        stopCamera();
        setToolMode('passport');
        setDocTitle(`Passport-${new Date().toISOString().slice(0, 10)}`);
      },
    },
    {
      id: 'qr',
      label: 'QR Code Scanner',
      hint: 'Camera or image decode',
      icon: QrCode,
      accent: 'text-[#1F3D2B] dark:text-[#62AD80]',
      active: toolMode === 'qr',
      onClick: () => {
        stopCamera();
        setToolMode('qr');
      },
    },
    {
      id: 'pdf',
      label: 'Create PDF',
      hint: 'Size, margins & compress',
      icon: FileSpreadsheet,
      accent: 'text-[#1F3D2B] dark:text-[#62AD80]',
      active: toolMode === 'pdf',
      onClick: () => {
        stopCamera();
        setToolMode('pdf');
      },
    },
    {
      id: 'ocr',
      label: 'Extract Text (OCR)',
      hint: 'EN, HI, KN, TE, ML',
      icon: FileText,
      accent: 'text-[#C49B57]',
      active: toolMode === 'ocr',
      onClick: () => {
        stopCamera();
        setToolMode('ocr');
      },
    },
    {
      id: 'documents',
      label: 'My Documents',
      hint: `${documents.length} saved`,
      icon: FolderKanban,
      accent: 'text-[#8B5CF6]',
      active: toolMode === 'documents',
      onClick: () => {
        stopCamera();
        setToolMode('documents');
      },
    },
  ];

  const handleUploadSideFile = async (file: File, side: 'front' | 'back') => {
    const dataUrl = await new Promise<string>((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result as string);
      r.readAsDataURL(file);
    });
    const processed = await processDocumentImage(dataUrl, { mode: 'color', sharpness: 35 });
    if (side === 'front') setIdFrontUrl(processed.dataUrl);
    else setIdBackUrl(processed.dataUrl);
    showToast(`${side === 'front' ? 'Front' : 'Back'} image ready.`);
  };

  return (
    <AppShell fullBleed>
      <div className="min-h-dvh w-full max-w-full overflow-x-clip theme-camera pt-20 pb-24 md:pb-12 px-3 sm:px-6 lg:pl-[256px]">
        {/* Floating Rounded Glassmorphic Scanner Sidebar */}
        <GlassSidebar
          scopeId="scanner"
          ariaLabel="Scanner tools sidebar"
          mobileTriggerLabel="Tools"
          title={
            <>
              doc <span className="text-[#8B5CF6]">scanner</span>
            </>
          }
          subtitle="Camera · OCR · PDF · Vault"
          items={DASHBOARD_CARDS.map(({ id, label, hint, icon, accent, active, onClick }) => ({
            id,
            label,
            hint,
            icon,
            iconClassName: accent,
            active,
            onClick,
            badge:
              id === 'multi' && pages.length > 0 ? (
                <span className="rounded-full bg-[#8B5CF6]/20 px-1.5 py-0.5 text-[10px] font-mono-tech text-[#8B5CF6]">
                  {pages.length}
                </span>
              ) : id === 'documents' ? (
                <span className="rounded-full bg-[#1F3D2B]/20 dark:bg-[#1F3D2B]/55 px-1.5 py-0.5 text-[10px] font-mono-tech text-[#1F3D2B] dark:text-[#E8DCC4]">
                  {documents.length}
                </span>
              ) : undefined,
          }))}
        />

        <div className="mx-auto w-full min-w-0 max-w-6xl space-y-6 bg-transparent">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 bg-transparent min-w-0">
            <div className="min-w-0 flex-1">
              <p className="font-mono-tech text-[11px] tracking-[0.18em] sm:tracking-[0.22em] text-[#1F3D2B] dark:text-[#62AD80] break-words">
                INTELLIGENT DOCUMENT WORKSPACE · AUTO-SYNCED TO VAULT
              </p>
              <h1 className="mt-1 font-display text-2xl sm:text-4xl font-bold text-[var(--fg-primary)] break-words">
                Smart Document Scanner
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-[var(--fg-secondary)] break-words">
                Camera captures auto-save straight to Vault. Crop, straighten corners, enhance ink, run OCR, sign PDFs &amp; decode QR codes privately.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleImageUpload}
                className="hidden"
              />
              <input
                ref={pdfInputRef}
                type="file"
                accept="application/pdf"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) void handlePdfImport(f);
                }}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="cam-surface inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-medium text-[var(--fg-primary)] hover:border-[#1F3D2B] dark:hover:border-[#8B5CF6]/50"
              >
                <Upload className="h-4 w-4 text-[#1F3D2B] dark:text-[#62AD80]" />
                Import Images
              </button>
              <button
                type="button"
                onClick={() => (cameraActive ? stopCamera() : startCamera(facingMode, selectedDeviceId || undefined))}
                className={`btn-shimmer inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                  cameraActive
                    ? 'bg-rose-500/15 border border-rose-500/50 text-rose-700 dark:text-rose-200'
                    : 'zv-btn-primary'
                }`}
              >
                <Camera className="h-4 w-4" />
                {cameraActive ? 'Stop Camera' : 'Open Camera'}
              </button>
            </div>
          </div>

          {savingToVault && (
            <UniversalStatusAnimation
              variant="inline"
              title="Saving to Document Vault"
              messages={[
                'Securing document pages...',
                'Storing directly inside your Vault...',
                'Almost finished...',
              ]}
            />
          )}

          {statusMsg && !savingToVault && (
            <div className="cam-surface rounded-xl border border-[#8B5CF6]/45 px-4 py-2.5 text-xs font-medium text-[var(--fg-primary)]">
              {statusMsg}
            </div>
          )}
          {cameraError && (
            <div className="cam-surface rounded-xl border border-amber-500/45 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
              {cameraError}
            </div>
          )}

          {/* MODE VIEWS: QR / OCR / MY DOCUMENTS / ID & PASSPORT */}
          {toolMode === 'qr' && (
            <QrScannerPanel onClose={() => setToolMode('scan')} />
          )}

          {toolMode === 'ocr' && (
            <OcrPanel
              activePage={activePage}
              initialText={importedPdfText}
              onSavePageOcr={(pageId, text) => {
                setPages((prev) => prev.map((p) => (p.id === pageId ? { ...p, ocrText: text } : p)));
              }}
              onClose={() => setToolMode('scan')}
            />
          )}

          {toolMode === 'documents' && (
            <ScannerDocumentsPanel
              onImportDocumentToScanner={async (_doc, blob) => {
                await handlePdfImport(new File([blob], `${_doc.title}.pdf`, { type: 'application/pdf' }));
              }}
              onClose={() => setToolMode('scan')}
            />
          )}

          {(toolMode === 'id_card' || toolMode === 'passport') && (
            <div className="cam-surface rounded-3xl p-5 sm:p-6 space-y-5">
              <input
                ref={idFrontInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) void handleUploadSideFile(f, 'front');
                }}
                className="hidden"
              />
              <input
                ref={idBackInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) void handleUploadSideFile(f, 'back');
                }}
                className="hidden"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[var(--fg-primary)]">
                    {toolMode === 'id_card' ? 'Private ID Card Scanner (Front & Back)' : 'Private Passport Scanner'}
                  </h2>
                  <p className="text-xs text-[var(--fg-secondary)]">
                    Processed strictly locally in your browser — no personal data is ever read or uploaded automatically.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIdFrontUrl(null);
                      setIdBackUrl(null);
                      setIdSideTarget('front');
                    }}
                    className="cam-subsurface rounded-xl px-3 py-1.5 text-xs text-[var(--fg-primary)]"
                  >
                    Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopCamera();
                      setToolMode('scan');
                    }}
                    className="cam-subsurface rounded-xl px-3 py-1.5 text-xs text-[var(--fg-primary)]"
                  >
                    Close
                  </button>
                </div>
              </div>

              <div className={`grid gap-4 ${toolMode === 'id_card' ? 'sm:grid-cols-2' : 'sm:grid-cols-1 max-w-xl'}`}>
                {/* Front / Passport Bio Slot */}
                <div className="cam-subsurface rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[var(--fg-primary)]">
                      {toolMode === 'id_card' ? 'Front Side' : 'Passport Photo / Info Page'}
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setIdSideTarget('front');
                          void startCamera(facingMode);
                        }}
                        className="zv-btn-primary rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                      >
                        Camera
                      </button>
                      <button
                        type="button"
                        onClick={() => idFrontInputRef.current?.click()}
                        className="rounded-lg border border-[var(--cam-border)] px-2.5 py-1 text-[11px] text-[var(--fg-primary)]"
                      >
                        Upload
                      </button>
                    </div>
                  </div>
                  {idFrontUrl ? (
                    <img src={idFrontUrl} alt="ID front" className="mx-auto max-h-52 rounded-xl object-contain" />
                  ) : (
                    <div className="grid h-44 place-items-center rounded-xl border border-dashed border-[var(--cam-border)] text-xs text-[var(--fg-secondary)]">
                      Capture or upload Front Side
                    </div>
                  )}
                </div>

                {/* Back Slot (ID Card only) */}
                {toolMode === 'id_card' && (
                  <div className="cam-subsurface rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[var(--fg-primary)]">Back Side</span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setIdSideTarget('back');
                            void startCamera(facingMode);
                          }}
                          className="zv-btn-primary rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                        >
                          Camera
                        </button>
                        <button
                          type="button"
                          onClick={() => idBackInputRef.current?.click()}
                          className="rounded-lg border border-[var(--cam-border)] px-2.5 py-1 text-[11px] text-[var(--fg-primary)]"
                        >
                          Upload
                        </button>
                      </div>
                    </div>
                    {idBackUrl ? (
                      <img src={idBackUrl} alt="ID back" className="mx-auto max-h-52 rounded-xl object-contain" />
                    ) : (
                      <div className="grid h-44 place-items-center rounded-xl border border-dashed border-[var(--cam-border)] text-xs text-[var(--fg-secondary)]">
                        Capture or upload Back Side
                      </div>
                    )}
                  </div>
                )}
              </div>

              {cameraActive && (
                <div className="relative mx-auto w-full max-w-lg overflow-hidden rounded-2xl bg-[#0C0C0C] text-[#F4EFE6] aspect-[3/4] sm:aspect-[4/3]">
                  <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" />
                  <div className="pointer-events-none absolute inset-8 rounded-xl border-2 border-dashed border-[#8B5CF6]/80" />
                  <div className="absolute bottom-4 inset-x-0 flex justify-center gap-3">
                    <button
                      type="button"
                      onClick={handleCaptureClick}
                      className="zv-btn-primary rounded-full px-5 py-2.5 text-xs font-bold shadow-lg"
                    >
                      Capture {toolMode === 'id_card' ? `${idSideTarget.toUpperCase()} Side` : 'Passport'}
                    </button>
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="rounded-full bg-[#0C0C0C]/80 border border-[#E8DCC4]/25 px-4 py-2 text-xs text-[#F4EFE6]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!idFrontUrl || processing}
                  onClick={() => handleCombineIdOrPassport(false, false)}
                  className="zv-btn-primary rounded-xl px-4 py-2.5 text-xs font-semibold disabled:opacity-45 inline-flex items-center gap-1.5"
                >
                  <Download className="h-4 w-4" /> Export Combined PDF
                </button>
                <button
                  type="button"
                  disabled={!idFrontUrl || processing}
                  onClick={() => handleCombineIdOrPassport(false, true)}
                  className="cam-subsurface rounded-xl px-4 py-2.5 text-xs font-medium text-[var(--fg-primary)] disabled:opacity-45 inline-flex items-center gap-1.5"
                >
                  <FileImage className="h-4 w-4" /> Export Combined JPG
                </button>
                <button
                  type="button"
                  disabled={!idFrontUrl || processing}
                  onClick={() => openSaveToVaultPrompt('id_passport', docTitle, 1)}
                  className="cam-subsurface rounded-xl px-4 py-2.5 text-xs font-medium text-[#1F3D2B] dark:text-[#62AD80] disabled:opacity-45 inline-flex items-center gap-1.5"
                >
                  <FolderUp className="h-4 w-4" /> Save to Vault Database
                </button>
              </div>
            </div>
          )}

          {/* MAIN WORKSPACE: CAMERA + ENHANCE + MULTI-PAGE + PDF EDITOR + PDF EXPORT */}
          {(toolMode === 'scan' || toolMode === 'multi' || toolMode === 'pdf') && (
            <div className="grid min-w-0 gap-6 lg:grid-cols-3">
              {/* Left 2 Columns: Live Camera OR Active Page Studio */}
              <div className="lg:col-span-2 min-w-0 w-full overflow-hidden cam-surface rounded-3xl p-3.5 sm:p-5 space-y-4">
                {cameraActive ? (
                  pendingCaptureUrl ? (
                    <div className="space-y-4">
                      <div className="overflow-hidden rounded-2xl bg-[#0C0C0C] text-[#F4EFE6] p-2">
                        <img
                          src={pendingCaptureUrl}
                          alt="Captured document check"
                          className="mx-auto max-h-[420px] rounded-lg object-contain"
                        />
                      </div>
                      <div className="flex flex-wrap justify-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => setPendingCaptureUrl(null)}
                          className="cam-subsurface inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium text-[var(--fg-primary)]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> Retake
                        </button>
                        <button
                          type="button"
                          onClick={() => handleConfirmPendingCapture(true)}
                          className="cam-subsurface inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-[#1F3D2B] dark:text-[#62AD80]"
                        >
                          <Layers className="h-3.5 w-3.5" /> Add Another Page
                        </button>
                        <button
                          type="button"
                          onClick={() => handleConfirmPendingCapture(false)}
                          className="zv-btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-semibold"
                        >
                          <Check className="h-3.5 w-3.5" /> Confirm &amp; Adjust Corners
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPendingCaptureUrl(null);
                            stopCamera();
                          }}
                          className="cam-subsurface inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs text-rose-500"
                        >
                          <X className="h-3.5 w-3.5" /> Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="relative w-full max-w-full overflow-hidden rounded-2xl bg-[#0C0C0C] text-[#F4EFE6] aspect-[3/4] sm:aspect-[4/3]">
                      <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" />
                      <div className="pointer-events-none absolute inset-4 sm:inset-6 rounded-xl border-2 border-dashed border-[#8B5CF6]/70">
                        <div className="animate-scanline absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-[#8B5CF6] to-transparent" />
                      </div>
                      <div className="absolute top-3 left-2.5 right-2.5 flex items-center justify-between gap-2 min-w-0">
                        {videoDevices.length > 1 ? (
                          <select
                            aria-label="Select camera"
                            value={selectedDeviceId}
                            onChange={(e) => {
                              setSelectedDeviceId(e.target.value);
                              void startCamera(facingMode, e.target.value);
                            }}
                            className="min-w-0 max-w-[145px] sm:max-w-[200px] truncate rounded-full bg-[#0C0C0C]/80 px-3 py-1.5 text-[11px] text-[#F4EFE6] backdrop-blur"
                          >
                            {videoDevices.map((d, idx) => (
                              <option key={d.deviceId} value={d.deviceId}>
                                {d.label || `Camera ${idx + 1}`}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="rounded-full bg-[#0C0C0C]/75 px-3 py-1 text-[11px] font-medium text-[#E8DCC4]">
                            {toolMode === 'multi' ? 'Batch Multi-Page Mode' : 'Single Page Capture'}
                          </span>
                        )}

                        <div className="flex gap-2">
                          {torchSupported && (
                            <button
                              type="button"
                              onClick={toggleTorch}
                              aria-label="Toggle flashlight"
                              className={`rounded-full p-2.5 backdrop-blur ${
                                torchOn ? 'bg-[#C49B57] text-[#0C0C0C]' : 'bg-[#0C0C0C]/70 text-[#F4EFE6]'
                              }`}
                            >
                              <Flashlight className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            aria-label="Switch camera"
                            onClick={() => {
                              const next = facingMode === 'environment' ? 'user' : 'environment';
                              setFacingMode(next);
                              setSelectedDeviceId('');
                              void startCamera(next);
                            }}
                            className="rounded-full bg-[#0C0C0C]/70 p-2.5 text-[#F4EFE6] backdrop-blur"
                          >
                            <SwitchCamera className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <div className="absolute bottom-4 inset-x-0 flex items-center justify-center gap-4">
                        <span className="rounded-full bg-[#0C0C0C]/80 border border-[#E8DCC4]/20 px-3 py-1 font-mono-tech text-xs text-[#E8DCC4]">
                          {pages.length} PAGE{pages.length === 1 ? '' : 'S'}
                        </span>
                        <button
                          type="button"
                          onClick={handleCaptureClick}
                          disabled={processing}
                          aria-label="Capture page"
                          className="h-16 w-16 rounded-full border-4 border-[#F4EFE6] bg-[#1F3D2B] shadow-[0_0_0_3px_rgba(139,92,246,0.65)] transition hover:bg-[#295039] active:scale-95"
                        />
                        {pages.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              stopCamera();
                              openSaveToVaultPrompt('pages', docTitle, pages.length);
                            }}
                            className="rounded-full bg-[#1F3D2B] border border-[#8B5CF6] px-3.5 py-1.5 text-xs font-bold text-[#F4EFE6]"
                          >
                            Done &amp; Save ({pages.length})
                          </button>
                        )}
                      </div>
                    </div>
                  )
                ) : activePage ? (
                  <div className="space-y-4">
                    {/* Tool Sub-Modes: Preview / Crop / 4-Corner Perspective / Annotate & Sign */}
                    {subView === 'perspective' ? (
                      <PerspectiveCornerEditor
                        imageUrl={activePage.originalDataUrl}
                        initialCorners={detectedCorners.corners}
                        autoDetected={detectedCorners.detected}
                        onCancel={() => setSubView('preview')}
                        onApply={async (corners) => {
                          setProcessing(true);
                          try {
                            const warped = await warpPerspectiveImage(activePage.originalDataUrl, corners);
                            const enhanced = await processDocumentImage(warped.dataUrl, {
                              mode: activePage.mode,
                              rotation: 0,
                              contrast: activePage.contrast,
                              brightness: activePage.brightness,
                              sharpness: activePage.sharpness ?? 40,
                              denoise: activePage.denoise,
                            });
                            setPages((prev) =>
                              prev.map((p) =>
                                p.id === activePage.id
                                  ? {
                                      ...p,
                                      originalDataUrl: warped.dataUrl,
                                      processedDataUrl: enhanced.dataUrl,
                                      rotation: 0,
                                      width: enhanced.width,
                                      height: enhanced.height,
                                    }
                                  : p
                              )
                            );
                            setSubView('preview');
                            showToast('Perspective flattened & straightened.');
                          } finally {
                            setProcessing(false);
                          }
                        }}
                      />
                    ) : subView === 'annotate' ? (
                      <DocumentAnnotator
                        page={activePage}
                        onUpdateAnnotations={(anns: PageAnnotation[]) => {
                          setPages((prev) =>
                            prev.map((p) => (p.id === activePage.id ? { ...p, annotations: anns } : p))
                          );
                        }}
                        onSaveAsNewPdf={() => exportDocument('save_edited_pdf')}
                        onDone={() => setSubView('preview')}
                      />
                    ) : (
                      <>
                        {/* Preview / Crop Canvas */}
                        <div className="relative flex items-center justify-center overflow-hidden rounded-2xl bg-transparent border border-[var(--cam-border)] p-3 min-h-[340px]">
                          {subView === 'crop' ? (
                            <ReactCrop crop={crop} onChange={(c) => setCrop(c)}>
                              <img
                                src={activePage.originalDataUrl}
                                alt="Crop target"
                                className="max-h-[420px] w-auto object-contain"
                              />
                            </ReactCrop>
                          ) : (
                            <div className="relative">
                              <img
                                src={compareOriginal ? activePage.originalDataUrl : activePage.processedDataUrl}
                                alt={compareOriginal ? 'Original page' : 'Enhanced scanned page'}
                                className="max-h-[440px] w-auto rounded-lg shadow-2xl object-contain"
                              />
                              <span className="absolute left-2.5 top-2.5 rounded-full bg-[#0C0C0C]/80 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#F4EFE6]">
                                {compareOriginal ? 'Original' : activePage.mode}
                              </span>
                            </div>
                          )}
                          {processing && (
                            <div className="absolute inset-0 grid place-items-center bg-[#0C0C0C]/65 backdrop-blur-xs">
                              <span className="font-mono-tech text-xs text-[#E8DCC4]">PROCESSING...</span>
                            </div>
                          )}
                        </div>

                        {/* Enhancement Mode Pills + Action Buttons */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap gap-1.5">
                            {ENHANCE_MODES.map((m) => (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => {
                                  setCompareOriginal(false);
                                  void reprocessActive({
                                    mode: m.id,
                                    sharpen: m.id !== 'original',
                                    sharpness: m.id === 'original' ? 0 : activePage.sharpness ?? 40,
                                  });
                                }}
                                className={`rounded-xl px-2.5 py-1.5 text-[11px] font-medium border transition ${
                                  activePage.mode === m.id && !compareOriginal
                                    ? 'border-[#8B5CF6] bg-[#1F3D2B] text-[#F4EFE6]'
                                    : 'cam-subsurface text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]'
                                }`}
                              >
                                {m.label}
                              </button>
                            ))}
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => setCompareOriginal((v) => !v)}
                              className={`rounded-xl px-2.5 py-1.5 text-[11px] font-medium border inline-flex items-center gap-1 ${
                                compareOriginal
                                  ? 'border-[#C49B57] bg-[#C49B57]/20 text-[var(--fg-primary)]'
                                  : 'cam-subsurface text-[var(--fg-primary)]'
                              }`}
                            >
                              <Columns2 className="h-3.5 w-3.5" /> {compareOriginal ? 'Showing Original' : 'Compare'}
                            </button>
                            <button
                              type="button"
                              onClick={() => reprocessActive({ rotation: (activePage.rotation + 90) % 360 })}
                              className="cam-subsurface rounded-xl px-2.5 py-1.5 text-[11px] text-[var(--fg-primary)] inline-flex items-center gap-1"
                            >
                              <RotateCw className="h-3.5 w-3.5" /> Rotate
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await detectDocumentCorners(activePage.originalDataUrl);
                                setDetectedCorners(res);
                                setSubView('perspective');
                              }}
                              className="cam-subsurface rounded-xl px-2.5 py-1.5 text-[11px] text-[#1F3D2B] dark:text-[#62AD80] inline-flex items-center gap-1"
                            >
                              <ScanLine className="h-3.5 w-3.5" /> Perspective
                            </button>
                            {subView !== 'crop' ? (
                              <button
                                type="button"
                                onClick={() => setSubView('crop')}
                                className="cam-subsurface rounded-xl px-2.5 py-1.5 text-[11px] text-[var(--fg-primary)] inline-flex items-center gap-1"
                              >
                                <CropIcon className="h-3.5 w-3.5" /> Crop
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (crop.width > 5 && crop.height > 5) {
                                      await reprocessActive(
                                        { rotation: 0 },
                                        {
                                          x: crop.x / 100,
                                          y: crop.y / 100,
                                          width: crop.width / 100,
                                          height: crop.height / 100,
                                        }
                                      );
                                    }
                                    setSubView('preview');
                                  }}
                                  className="zv-btn-primary rounded-xl px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
                                >
                                  <Check className="h-3.5 w-3.5" /> Apply Crop
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSubView('preview')}
                                  className="cam-subsurface rounded-xl px-2.5 py-1.5 text-xs text-[var(--fg-primary)]"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => setSubView('annotate')}
                              className="rounded-xl border border-[#8B5CF6]/55 bg-[#8B5CF6]/12 px-2.5 py-1.5 text-[11px] font-semibold text-[#6D28D9] dark:text-[#DDD6FE] inline-flex items-center gap-1"
                            >
                              <PenTool className="h-3.5 w-3.5" /> Edit / Sign
                            </button>
                          </div>
                        </div>

                        {/* Fine-tuning Sliders: Contrast, Brightness, Sharpness, Denoise */}
                        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-xl cam-subsurface px-4 py-3 text-xs">
                          <label className="flex flex-col gap-1 text-[var(--fg-secondary)]">
                            <span className="flex items-center justify-between">
                              <span className="inline-flex items-center gap-1">
                                <Sliders className="h-3 w-3 text-[#1F3D2B] dark:text-[#62AD80]" /> Contrast
                              </span>
                              <span>{activePage.contrast}</span>
                            </span>
                            <input
                              type="range"
                              min={-40}
                              max={70}
                              value={activePage.contrast}
                              onChange={(e) => reprocessActive({ contrast: Number(e.target.value) })}
                              className="accent-[#1F3D2B] dark:accent-[#8B5CF6]"
                            />
                          </label>
                          <label className="flex flex-col gap-1 text-[var(--fg-secondary)]">
                            <span className="flex items-center justify-between">
                              <span>Brightness</span>
                              <span>{activePage.brightness}</span>
                            </span>
                            <input
                              type="range"
                              min={-40}
                              max={45}
                              value={activePage.brightness}
                              onChange={(e) => reprocessActive({ brightness: Number(e.target.value) })}
                              className="accent-[#1F3D2B] dark:accent-[#8B5CF6]"
                            />
                          </label>
                          <label className="flex flex-col gap-1 text-[var(--fg-secondary)]">
                            <span className="flex items-center justify-between">
                              <span>Sharpness</span>
                              <span>{activePage.sharpness ?? 0}%</span>
                            </span>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={activePage.sharpness ?? (activePage.sharpen ? 45 : 0)}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                void reprocessActive({ sharpness: val, sharpen: val > 0 });
                              }}
                              className="accent-[#1F3D2B] dark:accent-[#8B5CF6]"
                            />
                          </label>
                          <label className="flex items-center gap-2 text-[var(--fg-secondary)] cursor-pointer self-center pt-1">
                            <input
                              type="checkbox"
                              checked={Boolean(activePage.denoise)}
                              onChange={(e) => reprocessActive({ denoise: e.target.checked })}
                              className="accent-[#1F3D2B] dark:accent-[#8B5CF6]"
                            />
                            Noise Reduction
                          </label>
                        </div>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="grid place-items-center rounded-2xl border border-dashed border-[var(--cam-border)] bg-transparent min-h-[340px] p-8 text-center">
                    <div className="max-w-sm space-y-3">
                      <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#1F3D2B]/15 dark:bg-[#1F3D2B]/45 text-[#1F3D2B] dark:text-[#62AD80]">
                        <FilePlus2 className="h-7 w-7" />
                      </div>
                      <h2 className="font-display text-lg font-bold text-[var(--fg-primary)]">
                        Ready to Scan
                      </h2>
                      <p className="text-xs text-[var(--fg-secondary)] leading-relaxed">
                        Launch the live camera, import photos, or open an existing PDF. All cropping, perspective flattening, enhancement, OCR, and PDF building run privately in your browser.
                      </p>
                      <div className="flex flex-wrap justify-center gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => startCamera(facingMode)}
                          className="zv-btn-primary rounded-xl px-4 py-2 text-xs font-semibold"
                        >
                          Launch Camera
                        </button>
                        <button
                          type="button"
                          onClick={() => imageInputRef.current?.click()}
                          className="rounded-xl cam-subsurface px-4 py-2 text-xs text-[var(--fg-primary)]"
                        >
                          Import Photo
                        </button>
                        <button
                          type="button"
                          onClick={() => pdfInputRef.current?.click()}
                          className="rounded-xl cam-subsurface px-4 py-2 text-xs text-[var(--fg-primary)]"
                        >
                          Import PDF
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Right Column: Multi-Page Queue (Drag & Drop) + PDF Config & Export */}
              <div className="cam-surface min-w-0 w-full overflow-hidden rounded-3xl p-4 sm:p-5 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-sm font-semibold text-[var(--fg-primary)]">
                    Pages Queue ({pages.length})
                  </h2>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => startCamera(facingMode)}
                      className="text-xs font-medium text-[#1F3D2B] dark:text-[#62AD80] hover:underline"
                    >
                      + Camera
                    </button>
                    <button
                      type="button"
                      onClick={() => imageInputRef.current?.click()}
                      className="text-xs font-medium text-[#8B5CF6] hover:underline"
                    >
                      + Image
                    </button>
                  </div>
                </div>

                {pages.length === 0 ? (
                  <p className="text-xs text-[var(--fg-secondary)] py-6 text-center">
                    Drag &amp; drop to reorder pages once captured or imported.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
                    {pages.map((p, idx) => (
                      <div
                        key={p.id}
                        draggable
                        onDragStart={() => setDragIndex(idx)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (dragIndex !== null) reorderPages(dragIndex, idx);
                          setDragIndex(null);
                        }}
                        onClick={() => {
                          stopCamera();
                          setActivePageId(p.id);
                          setSubView('preview');
                        }}
                        className={`group relative cursor-pointer overflow-hidden rounded-xl border p-1 transition ${
                          activePage?.id === p.id ? 'border-[#8B5CF6] bg-[#1F3D2B]/15' : 'cam-subsurface'
                        }`}
                      >
                        <img
                          src={p.processedDataUrl}
                          alt={`Page ${idx + 1}`}
                          className="aspect-[3/4] w-full rounded-lg object-cover"
                        />
                        <span className="absolute left-2 top-2 rounded bg-black/75 px-1.5 py-0.5 font-mono-tech text-[10px] text-white">
                          {idx + 1}
                        </span>
                        <span
                          title="Drag to reorder"
                          className="absolute right-2 top-2 rounded bg-black/60 p-0.5 text-white opacity-75"
                        >
                          <GripVertical className="h-3 w-3" />
                        </span>
                        <div className="mt-1 flex items-center justify-between px-0.5">
                          <div className="flex gap-0.5">
                            <button
                              type="button"
                              aria-label="Move page earlier"
                              onClick={(e) => {
                                e.stopPropagation();
                                reorderPages(idx, idx - 1);
                              }}
                              className="rounded p-0.5 text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
                            >
                              <ArrowLeft className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              aria-label="Move page later"
                              onClick={(e) => {
                                e.stopPropagation();
                                reorderPages(idx, idx + 1);
                              }}
                              className="rounded p-0.5 text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
                            >
                              <ArrowRight className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              aria-label="Rotate page"
                              onClick={(e) => {
                                e.stopPropagation();
                                void rotatePageAt(p);
                              }}
                              className="rounded p-0.5 text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
                            >
                              <RotateCw className="h-3 w-3" />
                            </button>
                          </div>
                          <button
                            type="button"
                            aria-label="Delete page"
                            onClick={(e) => {
                              e.stopPropagation();
                              deletePage(p.id);
                            }}
                            className="rounded p-0.5 text-[var(--fg-secondary)] hover:text-rose-500"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* PDF Settings & Multi-Format Export */}
                <div className="mt-auto space-y-2.5 pt-3 border-t border-[var(--cam-border)]">
                  <div>
                    <label className="block text-[11px] text-[var(--fg-secondary)] mb-1">
                      PDF Document Name
                    </label>
                    <input
                      type="text"
                      value={docTitle}
                      onChange={(e) => setDocTitle(e.target.value)}
                      className="w-full rounded-xl border border-[var(--cam-border)] px-3 py-2 text-xs text-[var(--fg-primary)]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-[var(--fg-secondary)] mb-1">Page Size</label>
                      <select
                        value={pdfOpts.pageSize}
                        onChange={(e) =>
                          setPdfOpts((o) => ({
                            ...o,
                            pageSize: e.target.value as PdfExportOptions['pageSize'],
                          }))
                        }
                        className="w-full rounded-xl border border-[var(--cam-border)] px-2.5 py-1.5 text-xs text-[var(--fg-primary)]"
                      >
                        <option value="a4">A4</option>
                        <option value="a3">A3</option>
                        <option value="letter">Letter</option>
                        <option value="original">Original</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-[var(--fg-secondary)] mb-1">Orientation</label>
                      <select
                        value={pdfOpts.orientation}
                        onChange={(e) =>
                          setPdfOpts((o) => ({
                            ...o,
                            orientation: e.target.value as PdfExportOptions['orientation'],
                          }))
                        }
                        className="w-full rounded-xl border border-[var(--cam-border)] px-2.5 py-1.5 text-xs text-[var(--fg-primary)]"
                      >
                        <option value="auto">Auto</option>
                        <option value="portrait">Portrait</option>
                        <option value="landscape">Landscape</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[10px] text-[var(--fg-secondary)]">
                    <label className="flex flex-col gap-1">
                      <span>Margin: {pdfOpts.marginMm}mm</span>
                      <input
                        type="range"
                        min={0}
                        max={20}
                        value={pdfOpts.marginMm}
                        onChange={(e) => setPdfOpts((o) => ({ ...o, marginMm: Number(e.target.value) }))}
                        className="accent-[#1F3D2B] dark:accent-[#8B5CF6]"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span>Quality: {Math.round(pdfOpts.quality * 100)}%</span>
                      <input
                        type="range"
                        min={45}
                        max={95}
                        value={Math.round(pdfOpts.quality * 100)}
                        onChange={(e) =>
                          setPdfOpts((o) => ({ ...o, quality: Number(e.target.value) / 100 }))
                        }
                        className="accent-[#1F3D2B] dark:accent-[#8B5CF6]"
                      />
                    </label>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <label className="inline-flex items-center gap-1.5 text-[var(--fg-secondary)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pdfOpts.compress}
                        onChange={(e) => setPdfOpts((o) => ({ ...o, compress: e.target.checked }))}
                        className="accent-[#1F3D2B] dark:accent-[#8B5CF6]"
                      />
                      Compress PDF
                    </label>
                    <select
                      value={targetFolderId}
                      onChange={(e) => setTargetFolderId(e.target.value)}
                      aria-label="Target folder"
                      className="max-w-[140px] rounded-lg border border-[var(--cam-border)] px-2 py-1 text-[11px] text-[var(--fg-primary)]"
                    >
                      {folders.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    disabled={!pages.length || processing}
                    onClick={() => exportDocument('vault_pdf')}
                    className="zv-btn-primary btn-shimmer w-full inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold disabled:opacity-45"
                  >
                    <FolderUp className="h-4 w-4" /> Save PDF to My Documents
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={!pages.length || processing}
                      onClick={() => exportDocument('preview_pdf')}
                      className="cam-subsurface inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-medium text-[var(--fg-primary)] disabled:opacity-45"
                    >
                      <Eye className="h-3.5 w-3.5 text-[#1F3D2B] dark:text-[#62AD80]" /> Preview PDF
                    </button>
                    <button
                      type="button"
                      disabled={!pages.length || processing}
                      onClick={() => exportDocument('download_pdf')}
                      className="cam-subsurface inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-medium text-[var(--fg-primary)] disabled:opacity-45"
                    >
                      <Download className="h-3.5 w-3.5 text-[#1F3D2B] dark:text-[#62AD80]" /> Download PDF
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      disabled={!pages.length || processing}
                      onClick={() => exportDocument('download_jpg')}
                      className="cam-subsurface rounded-xl py-1.5 text-[11px] font-medium text-[var(--fg-primary)] disabled:opacity-45"
                    >
                      JPG
                    </button>
                    <button
                      type="button"
                      disabled={!pages.length || processing}
                      onClick={() => exportDocument('download_png')}
                      className="cam-subsurface rounded-xl py-1.5 text-[11px] font-medium text-[var(--fg-primary)] disabled:opacity-45"
                    >
                      PNG
                    </button>
                    <button
                      type="button"
                      disabled={!pages.length || processing}
                      onClick={() => exportDocument('print')}
                      className="cam-subsurface inline-flex items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-medium text-[var(--fg-primary)] disabled:opacity-45"
                    >
                      <Printer className="h-3 w-3" /> Print
                    </button>
                  </div>

                  {activePage && (
                    <button
                      type="button"
                      onClick={() => setToolMode('ocr')}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#8B5CF6]/45 bg-[#8B5CF6]/10 py-2 text-xs font-semibold text-[#6D28D9] dark:text-[#DDD6FE]"
                    >
                      <Sparkles className="h-3.5 w-3.5" /> Extract Text (OCR) from Active Page
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Live PDF Preview Modal */}
      {pdfPreviewUrl && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => {
            URL.revokeObjectURL(pdfPreviewUrl);
            setPdfPreviewUrl(null);
          }}
        >
          <div
            className="cam-surface w-full max-w-4xl rounded-3xl p-4 sm:p-5 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-[var(--fg-primary)]">
                PDF Preview · {docTitle} ({pages.length} page{pages.length === 1 ? '' : 's'})
              </h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => exportDocument('download_pdf')}
                  className="zv-btn-primary rounded-xl px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Download className="h-3.5 w-3.5" /> Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(pdfPreviewUrl);
                    setPdfPreviewUrl(null);
                  }}
                  className="cam-subsurface rounded-xl p-1.5 text-[var(--fg-primary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <iframe
              src={pdfPreviewUrl}
              title="Generated PDF Preview"
              className="h-[74dvh] w-full rounded-2xl bg-[#F4EFE6]"
            />
          </div>
        </div>
      )}

      {/* Save to Vault Database Dialog (asks Document Name & Folder before storing) */}
      {saveDialog && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => !savingToVault && setSaveDialog(null)}
        >
          <form
            onSubmit={confirmSaveToVault}
            onClick={(e) => e.stopPropagation()}
            className="cam-surface w-full max-w-md rounded-3xl p-5 sm:p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono-tech text-[10px] tracking-[0.18em] text-[#1F3D2B] dark:text-[#62AD80] uppercase">
                  Save to Vault Database
                </p>
                <h3 className="mt-0.5 font-display text-lg font-bold text-[var(--fg-primary)]">
                  Name &amp; Choose Folder ({saveDialog.pagesCount} page{saveDialog.pagesCount === 1 ? '' : 's'})
                </h3>
              </div>
              <button
                type="button"
                disabled={savingToVault}
                onClick={() => setSaveDialog(null)}
                aria-label="Close save dialog"
                className="rounded-xl border border-[var(--border-editorial)] p-1.5 text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-[#1F3D2B]/35 bg-[#1F3D2B]/10 dark:border-[#62AD80]/30 dark:bg-[#1F3D2B]/35 px-3.5 py-2.5 text-[11px] text-[var(--fg-body)]">
              {user?.auth_mode === 'supabase'
                ? 'Stored directly in your Supabase Vault database & private bucket — zero bytes written to your device storage.'
                : 'Zero bytes written to device disk storage. Sign in with your account to store permanently in the Supabase Vault database.'}
            </div>

            {saveError && (
              <div className="rounded-xl border border-rose-500/45 bg-rose-500/15 px-3.5 py-2 text-xs text-rose-700 dark:text-rose-300">
                {saveError}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="vault-save-name"
                  className="block text-xs font-medium text-[var(--fg-secondary)] mb-1"
                >
                  Document Name
                </label>
                <input
                  id="vault-save-name"
                  type="text"
                  required
                  autoFocus
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  placeholder="e.g. Semester Notes, Passport Copy, Receipt"
                  className="w-full rounded-xl border border-[var(--cam-border)] px-3.5 py-2.5 text-sm text-[var(--fg-primary)] focus:border-[#8B5CF6] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="vault-save-folder"
                    className="text-xs font-medium text-[var(--fg-secondary)]"
                  >
                    Vault Folder
                  </label>
                  <button
                    type="button"
                    onClick={() => setCreatingFolder((v) => !v)}
                    className="text-[11px] font-semibold text-[#1F3D2B] dark:text-[#62AD80] hover:underline"
                  >
                    {creatingFolder ? 'Use Existing Folder' : '+ New Folder'}
                  </button>
                </div>

                {creatingFolder ? (
                  <input
                    type="text"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder="Enter new folder name..."
                    className="w-full rounded-xl border border-[var(--cam-border)] px-3.5 py-2.5 text-sm text-[var(--fg-primary)] focus:border-[#8B5CF6] focus:outline-none"
                  />
                ) : (
                  <select
                    id="vault-save-folder"
                    value={saveFolderId}
                    onChange={(e) => setSaveFolderId(e.target.value)}
                    className="w-full rounded-xl border border-[var(--cam-border)] px-3.5 py-2.5 text-sm text-[var(--fg-primary)] focus:border-[#8B5CF6] focus:outline-none"
                  >
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {savingToVault && (
              <UniversalStatusAnimation
                variant="inline"
                title="Saving to Vault"
                messages={['Uploading document safely...', 'Syncing folder index...']}
              />
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={savingToVault}
                onClick={() => setSaveDialog(null)}
                className="cam-subsurface rounded-xl px-4 py-2 text-xs font-medium text-[var(--fg-primary)]"
              >
                Edit First
              </button>
              <button
                type="submit"
                disabled={savingToVault}
                className="zv-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2 text-xs font-semibold disabled:opacity-50"
              >
                {savingToVault && <UniversalStatusAnimation variant="button" messages={['Saving...']} />}
                {savingToVault ? 'Saving to Vault...' : 'Save to Vault'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={confirmOverwriteOpen}
        title="Confirm Overwrite?"
        description="Saving creates a separate new PDF copy by default so your original document remains safe."
        confirmLabel="Save Copy"
        onCancel={() => setConfirmOverwriteOpen(false)}
        onConfirm={() => {
          setConfirmOverwriteOpen(false);
          void exportDocument('save_edited_pdf');
        }}
      />
    </AppShell>
  );
};
