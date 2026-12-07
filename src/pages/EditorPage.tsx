import TextAlign from '@tiptap/extension-text-align';
import StarterKit from '@tiptap/starter-kit';
import { EditorContent, useEditor } from '@tiptap/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createCatatanId, getCatatanById } from '../db/catatanRepo';
import {
  FONT_CLASS_MAP,
  getFontClass,
  type FontCatatan,
  type KategoriCatatan,
  type KoleksiItem,
  type MoodCatatan,
  type TeksturKertasCatatan,
  type TemaLatarCatatan,
} from '../db/database';
import { resolveKoleksiId } from '../db/koleksiRepo';
import { IndentExtension } from '../editor/IndentExtension';
import { TaskItemExtension, TaskListExtension } from '../editor/TaskChecklistExtensions';
import {
  TextColorMark,
  TextHighlightMark,
  TextSizeMark,
} from '../editor/TextFormattingExtensions';
import { useIndonesianDictation } from '../hooks/useIndonesianDictation';
import { useVisualViewport } from '../hooks/useVisualViewport';
import { useAppStore } from '../stores/useAppStore';
import {
  evaluateNoteLength,
  extractPlainText,
  sanitizeCatatanHtml,
} from '../utils/catatanHelpers';
import { prepareTiptapInsertion } from '../utils/dictationUtils';
import { ensureSubViewHistoryEntry } from '../utils/historyNavigation';
import { formatTanggalCatatanLengkap, getTodayIsoDate } from '../utils/tanggal';
import { AttachmentSection } from '../components/AttachmentSection';
import { ALL_KATEGORI, KategoriChip } from '../components/KategoriChip';
import { KoleksiDialog } from '../components/KoleksiDialog';
import { KATEGORI_AKTIF } from '../config/fitur';
import {
  getPaperThemeClasses,
  resolveTeksturKertas,
  resolveTemaLatar,
  TEKSTUR_KERTAS_OPTIONS,
  TEMA_LATAR_OPTIONS,
} from '../config/temaKertas';
import { getWarnaOption } from '../config/warna';
import { MaterialIcon } from '../components/MaterialIcon';
import { MOOD_OPTIONS, MoodSticker } from '../components/MoodSticker';
import { TextColorPickerDialog } from '../components/TextColorPickerDialog';

interface EditorPageProps {
  catatanId: string | null;
  initialMode: 'lihat' | 'edit';
  defaultDate?: string;
  defaultTitle?: string;
  defaultKoleksiId?: string | null;
}

const FONT_OPTIONS: ReadonlyArray<{
  id: FontCatatan;
  label: string;
  previewClass: string;
  fontFamily: string;
}> = [
  { id: 'Sans', label: 'Sans', previewClass: FONT_CLASS_MAP.Sans, fontFamily: "'Roboto', system-ui, sans-serif" },
  { id: 'Serif', label: 'Serif', previewClass: FONT_CLASS_MAP.Serif, fontFamily: "'Lora', Georgia, serif" },
  { id: 'Script', label: 'Script', previewClass: FONT_CLASS_MAP.Script, fontFamily: "'Caveat', cursive" },
  { id: 'Rounded', label: 'Bulat', previewClass: FONT_CLASS_MAP.Rounded, fontFamily: "'Nunito', system-ui, sans-serif" },
  { id: 'Typewriter', label: 'Mesin Tik', previewClass: FONT_CLASS_MAP.Typewriter, fontFamily: "'Courier Prime', 'Courier New', monospace" },
  { id: 'Hand', label: 'Tulis Rapi', previewClass: FONT_CLASS_MAP.Hand, fontFamily: "'Patrick Hand', cursive" },
  { id: 'Lexend', label: 'Mudah Dibaca', previewClass: FONT_CLASS_MAP.Lexend, fontFamily: "'Lexend', system-ui, sans-serif" },
  { id: 'Book', label: 'Buku Klasik', previewClass: FONT_CLASS_MAP.Book, fontFamily: "'Crimson Pro', Georgia, serif" },
];

const TEXT_SIZE_OPTIONS: ReadonlyArray<{ id: string | null; code: 'S' | 'M' | 'L' | 'XL'; title: string }> = [
  { id: '14px', code: 'S', title: 'Ukuran teks: Kecil (S)' },
  { id: null, code: 'M', title: 'Ukuran teks: Standar (M)' },
  { id: '20px', code: 'L', title: 'Ukuran teks: Sedang (L)' },
  { id: '24px', code: 'XL', title: 'Ukuran teks: Besar (XL)' },
];

const TEXT_COLOR_OPTIONS: ReadonlyArray<{ color: string | null; label: string }> = [
  { color: null, label: 'Warna default' },
  { color: '#49b0ac', label: 'Teal' },
  { color: '#e4809a', label: 'Raspberry' },
  { color: '#e49b56', label: 'Tangerine' },
  { color: '#5b9bd5', label: 'Biru' },
  { color: '#9b7ede', label: 'Ungu' },
];

const HIGHLIGHT_COLOR_OPTIONS: ReadonlyArray<{ color: string | null; label: string }> = [
  { color: null, label: 'Tanpa sorotan' },
  { color: '#f9ebad', label: 'Kuning Lemon' },
  { color: '#ccd5af', label: 'Pistachio' },
  { color: '#f1cca5', label: 'Tangerine' },
  { color: '#f3c6d2', label: 'Pink' },
  { color: '#d7ecfa', label: 'Biru Langit' },
];

export function EditorPage({
  catatanId,
  initialMode,
  defaultDate,
  defaultTitle,
  defaultKoleksiId,
}: EditorPageProps) {
  const saveCatatanLocal = useAppStore((s) => s.saveCatatanLocal);
  const updateCatatanLampiranLocal = useAppStore((s) => s.updateCatatanLampiranLocal);
  const archiveCatatanMany = useAppStore((s) => s.archiveCatatanMany);
  const trashCatatan = useAppStore((s) => s.trashCatatan);
  const closeSubScreen = useAppStore((s) => s.closeSubScreen);
  const isOnline = useAppStore((s) => s.isOnline);
  const koleksiList = useAppStore((s) => s.koleksiList);

  const [resolvedId] = useState(() => catatanId ?? createCatatanId());
  const [hasSavedRecord, setHasSavedRecord] = useState(Boolean(catatanId));
  const [mode, setMode] = useState<'lihat' | 'edit'>(initialMode);
  const [focusMode, setFocusMode] = useState(false);
  const [, setEditorTxTick] = useState(0);
  const [isLoadingInitial, setIsLoadingInitial] = useState(Boolean(catatanId));

  const [tanggal, setTanggal] = useState(defaultDate ?? getTodayIsoDate());
  const [kategori, setKategori] = useState<KategoriCatatan>('Tulis');
  const [judul, setJudul] = useState(defaultTitle ?? '');
  const [kontenHtml, setKontenHtml] = useState('');
  const [font, setFont] = useState<FontCatatan>('Sans');
  const [mood, setMood] = useState<MoodCatatan | null>(null);
  const [koleksiId, setKoleksiId] = useState<string | null | undefined>(
    catatanId ? undefined : (defaultKoleksiId ?? null)
  );
  const [temaLatar, setTemaLatar] = useState<TemaLatarCatatan | null>(null);
  const [teksturKertas, setTeksturKertas] = useState<TeksturKertasCatatan | null>(null);
  const [lampiranIds, setLampiranIds] = useState<string[]>([]);
  const [createdAt, setCreatedAt] = useState<string | undefined>(undefined);

  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showUnsavedDialog, setShowUnsavedDialog] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [activePanel, setActivePanel] = useState<'teks' | 'tema' | 'mood' | 'tag' | 'lampiran' | null>(null);
  const [colorPickerMode, setColorPickerMode] = useState<'closed' | 'text' | 'highlight'>('closed');
  const [koleksiDialog, setKoleksiDialog] = useState<{ open: boolean; koleksi: KoleksiItem | null }>({
    open: false,
    koleksi: null,
  });
  const [isAudioRecorderOpen, setIsAudioRecorderOpen] = useState(false);

  const { viewportHeight, keyboardHeight, isKeyboardOpen } = useVisualViewport();
  const userTouchedTagRef = useRef(false);
  const hasUserEditedRef = useRef(false);
  const loadedNoteIdRef = useRef<string | null>(catatanId ? null : '__new__');
  const hasAppliedEditorHtmlRef = useRef<string | null>(null);
  const latestDraftRef = useRef({
    tanggal,
    kategori,
    judul,
    kontenHtml,
    font,
    mood,
    koleksiId,
    temaLatar,
    teksturKertas,
    lampiranIds,
    createdAt,
  });

  const updateDraft = useCallback(
    (patch: Partial<typeof latestDraftRef.current>) => {
      hasUserEditedRef.current = true;
      latestDraftRef.current = { ...latestDraftRef.current, ...patch };
      setIsDirty(true);
    },
    []
  );

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      TextAlign.configure({
        types: ['heading', 'paragraph'],
      }),
      IndentExtension,
      TaskListExtension,
      TaskItemExtension,
      TextColorMark,
      TextHighlightMark,
      TextSizeMark,
    ],
    content: '',
    editable: initialMode === 'edit',
    onTransaction: () => {
      setEditorTxTick((n) => n + 1);
    },
    onUpdate: ({ editor: activeEditor }) => {
      // Abaikan pembaruan sebelum catatan awal selesai dimuat agar state tidak tertimpa.
      if (catatanId && loadedNoteIdRef.current !== catatanId) return;
      const html = activeEditor.getHTML();
      if (html === latestDraftRef.current.kontenHtml) return;
      setKontenHtml(html);
      updateDraft({ kontenHtml: html });
    },
  });

  const performSave = useCallback(
    async (
      draft: typeof latestDraftRef.current,
      _options?: { showToast?: boolean; silentEmpty?: boolean }
    ): Promise<boolean> => {
      const plain = extractPlainText(draft.kontenHtml);
      const hasExplicitTag =
        Boolean(draft.koleksiId) && (userTouchedTagRef.current || !defaultKoleksiId);
      const hasContent =
        draft.judul.trim().length > 0 ||
        plain.length > 0 ||
        draft.kontenHtml.includes('data-type="taskList"') ||
        draft.lampiranIds.length > 0 ||
        hasExplicitTag ||
        Boolean(draft.mood) ||
        Boolean(draft.temaLatar && draft.temaLatar !== 'putih') ||
        Boolean(draft.teksturKertas && draft.teksturKertas !== 'polos');
      if (!hasContent && !hasSavedRecord) {
        setIsDirty(false);
        return false;
      }

      setIsSaving(true);
      try {
        const saved = await saveCatatanLocal({
          id: resolvedId,
          tanggal: draft.tanggal,
          kategori: draft.kategori,
          judul: draft.judul,
          kontenHtml: draft.kontenHtml,
          font: draft.font,
          mood: draft.mood,
          koleksiId: draft.koleksiId,
          temaLatar: draft.temaLatar,
          teksturKertas: draft.teksturKertas,
          lampiranIds: draft.lampiranIds,
          createdAt: draft.createdAt,
        });
        latestDraftRef.current = {
          ...latestDraftRef.current,
          createdAt: saved.createdAt,
          lampiranIds: saved.lampiranIds,
        };
        setCreatedAt(saved.createdAt);
        setHasSavedRecord(true);
        setIsDirty(false);
        return true;
      } catch {
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [defaultKoleksiId, hasSavedRecord, resolvedId, saveCatatanLocal]
  );

  // Muat catatan sekali per catatanId; jangan bergantung pada `editor` agar editan tidak tereset.
  useEffect(() => {
    let active = true;
    if (!catatanId) {
      loadedNoteIdRef.current = '__new__';
      hasAppliedEditorHtmlRef.current = null;
      hasUserEditedRef.current = false;
      setIsLoadingInitial(false);
      return undefined;
    }

    loadedNoteIdRef.current = null;
    hasAppliedEditorHtmlRef.current = null;
    hasUserEditedRef.current = false;

    void getCatatanById(catatanId).then((record) => {
      if (!active) return;
      if (record) {
        loadedNoteIdRef.current = record.id;
        if (!hasUserEditedRef.current) {
          const loadedDraft = {
            tanggal: record.tanggal,
            kategori: record.kategori,
            judul: record.judul,
            kontenHtml: record.kontenHtml,
            font: record.font,
            mood: record.mood ?? null,
            koleksiId: record.koleksiId,
            temaLatar: record.temaLatar ?? null,
            teksturKertas: record.teksturKertas ?? null,
            lampiranIds: record.lampiranIds ?? [],
            createdAt: record.createdAt,
          };
          latestDraftRef.current = loadedDraft;
          setTanggal(loadedDraft.tanggal);
          setKategori(loadedDraft.kategori);
          setJudul(loadedDraft.judul);
          setKontenHtml(loadedDraft.kontenHtml);
          setFont(loadedDraft.font);
          setMood(loadedDraft.mood);
          setKoleksiId(loadedDraft.koleksiId);
          setTemaLatar(loadedDraft.temaLatar);
          setTeksturKertas(loadedDraft.teksturKertas);
          setLampiranIds(loadedDraft.lampiranIds);
          setCreatedAt(loadedDraft.createdAt);
          setHasSavedRecord(true);
          setIsDirty(false);
        }
      }
      setIsLoadingInitial(false);
    });

    return () => {
      active = false;
    };
  }, [catatanId]);

  // Sinkronkan konten awal ke Tiptap sekali saja tanpa memicu event `onUpdate`.
  useEffect(() => {
    if (!editor || isLoadingInitial) return;
    const key = catatanId ?? '__new__';
    if (hasAppliedEditorHtmlRef.current === key) return;
    hasAppliedEditorHtmlRef.current = key;
    if (!hasUserEditedRef.current) {
      editor.commands.setContent(latestDraftRef.current.kontenHtml || '', { emitUpdate: false });
    }
  }, [catatanId, editor, isLoadingInitial]);

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(mode === 'edit');
  }, [editor, mode]);

  const handleManualSave = useCallback(async () => {
    const liveHtml = editor ? editor.getHTML() : latestDraftRef.current.kontenHtml;
    const snapshot = { ...latestDraftRef.current, kontenHtml: liveHtml };
    latestDraftRef.current = snapshot;
    await performSave(snapshot, { showToast: true });
  }, [editor, performSave]);

  useEffect(() => {
    if (mode !== 'edit') return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        void handleManualSave();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, handleManualSave]);

  const handleDictatedTranscript = useCallback(
    (processedText: string) => {
      if (!editor) return;
      const { from, to } = editor.state.selection;
      const blockStart = editor.state.selection.$to.start();
      const textBeforeCursor = editor.state.doc.textBetween(blockStart, to, ' ', ' ');
      const plan = prepareTiptapInsertion(textBeforeCursor, processedText);
      if (!plan) return;

      let chain = editor.chain().focus();
      if (from !== to) {
        chain = chain.setTextSelection(to);
      }

      const firstSegment = `${plan.leadingSpace}${plan.paragraphs[0] ?? ''}`;
      if (firstSegment.length > 0) {
        chain = chain.insertContent(firstSegment);
      }

      for (let i = 1; i < plan.paragraphs.length; i += 1) {
        chain = chain.splitBlock();
        const segment = plan.paragraphs[i] ?? '';
        if (segment.length > 0) {
          chain = chain.insertContent(segment);
        }
      }

      chain.run();
    },
    [editor]
  );

  const dictation = useIndonesianDictation({
    isOnline,
    disabled: mode !== 'edit' || isAudioRecorderOpen,
    onFinalTranscript: handleDictatedTranscript,
  });

  const handleSaveAndSwitchToView = useCallback(async () => {
    ensureSubViewHistoryEntry('lihat');
    dictation.stop();
    setActivePanel(null);
    setFocusMode(false);
    const liveHtml = editor ? editor.getHTML() : latestDraftRef.current.kontenHtml;
    const snapshot = { ...latestDraftRef.current, kontenHtml: liveHtml };
    latestDraftRef.current = snapshot;
    await performSave(snapshot, { showToast: true });
    ensureSubViewHistoryEntry('lihat');
    setMode('lihat');
  }, [dictation, editor, performSave]);

  const flushAndSwitchMode = async (nextMode: 'lihat' | 'edit') => {
    if (nextMode === mode) return;
    ensureSubViewHistoryEntry(nextMode === 'lihat' ? 'lihat' : 'editor');
    if (nextMode === 'lihat') {
      dictation.stop();
      setActivePanel(null);
      setFocusMode(false);
      if (isDirty) {
        const liveHtml = editor ? editor.getHTML() : latestDraftRef.current.kontenHtml;
        latestDraftRef.current = { ...latestDraftRef.current, kontenHtml: liveHtml };
        await performSave(latestDraftRef.current);
      }
      ensureSubViewHistoryEntry('lihat');
    } else if (editor) {
      editor.commands.setContent(latestDraftRef.current.kontenHtml || '', { emitUpdate: false });
    }
    setMode(nextMode);
  };

  const handleHardwareBackRef = useRef<(evt: Event) => void>(() => {});
  handleHardwareBackRef.current = (evt: Event) => {
    if (isAudioRecorderOpen) {
      evt.preventDefault();
      return;
    }
    if (colorPickerMode !== 'closed') {
      setColorPickerMode('closed');
      evt.preventDefault();
      return;
    }
    if (koleksiDialog.open) {
      setKoleksiDialog({ open: false, koleksi: null });
      evt.preventDefault();
      return;
    }
    if (showUnsavedDialog) {
      setShowUnsavedDialog(false);
      evt.preventDefault();
      return;
    }
    if (showMenu) {
      setShowMenu(false);
      evt.preventDefault();
      return;
    }
    if (activePanel !== null) {
      setActivePanel(null);
      evt.preventDefault();
      return;
    }
    if (focusMode) {
      setFocusMode(false);
      evt.preventDefault();
      return;
    }
    dictation.stop();
    if (isDirty && mode === 'edit') {
      setShowUnsavedDialog(true);
      evt.preventDefault();
      return;
    }
    closeSubScreen();
  };

  useEffect(() => {
    const onBackRequest = (evt: Event) => handleHardwareBackRef.current(evt);
    window.addEventListener('mindnotes:editor-back', onBackRequest);
    return () => window.removeEventListener('mindnotes:editor-back', onBackRequest);
  }, []);

  const handleArchiveNote = async () => {
    dictation.stop();
    if (!hasSavedRecord) {
      const liveHtml = editor ? editor.getHTML() : latestDraftRef.current.kontenHtml;
      latestDraftRef.current = { ...latestDraftRef.current, kontenHtml: liveHtml };
      const saved = await performSave(latestDraftRef.current, { silentEmpty: true });
      if (!saved) return;
    } else if (isDirty) {
      const liveHtml = editor ? editor.getHTML() : latestDraftRef.current.kontenHtml;
      latestDraftRef.current = { ...latestDraftRef.current, kontenHtml: liveHtml };
      await performSave(latestDraftRef.current);
    }
    await archiveCatatanMany([resolvedId]);
    closeSubScreen();
  };

  const handleFieldChange = <K extends keyof typeof latestDraftRef.current>(
    key: K,
    value: (typeof latestDraftRef.current)[K]
  ) => {
    updateDraft({ [key]: value } as Partial<typeof latestDraftRef.current>);
  };

  const plainText = useMemo(() => extractPlainText(kontenHtml), [kontenHtml]);
  const lengthInfo = useMemo(() => evaluateNoteLength(plainText), [plainText]);
  const sanitizedViewHtml = useMemo(() => sanitizeCatatanHtml(kontenHtml), [kontenHtml]);

  const validKoleksiIds = useMemo(() => new Set(koleksiList.map((k) => k.id)), [koleksiList]);
  const effectiveKoleksiId = useMemo(() => {
    const resolved = resolveKoleksiId({ koleksiId, kategori });
    return resolved && validKoleksiIds.has(resolved) ? resolved : null;
  }, [koleksiId, kategori, validKoleksiIds]);
  const activeKoleksi = useMemo(
    () => (effectiveKoleksiId ? koleksiList.find((k) => k.id === effectiveKoleksiId) ?? null : null),
    [effectiveKoleksiId, koleksiList]
  );
  const activeKoleksiDot = activeKoleksi ? getWarnaOption(activeKoleksi.warna)?.dot : undefined;

  const contentFontClass = getFontClass(font);

  if (isLoadingInitial) {
    return (
      <div className="min-h-dvh bg-surface text-on-surface p-6 space-y-4 max-w-[720px] mx-auto">
        <div className="h-10 w-40 rounded-md bg-surface-container-high animate-pulse" />
        <div className="h-8 w-2/3 rounded-md bg-surface-container-high animate-pulse" />
        <div className="h-64 w-full rounded-md bg-surface-container-high animate-pulse" />
      </div>
    );
  }

  const togglePanel = (panel: 'teks' | 'tema' | 'mood' | 'tag' | 'lampiran') => {
    setActivePanel((prev) => {
      const next = prev === panel ? null : panel;
      if (
        next &&
        next !== 'teks' &&
        typeof document !== 'undefined' &&
        document.activeElement instanceof HTMLElement
      ) {
        document.activeElement.blur();
      }
      return next;
    });
  };

  const panelMaxHeight = Math.max(150, Math.min(360, viewportHeight - 160));

  const attachmentSection = (
    <AttachmentSection
      catatanId={resolvedId}
      mode={mode}
      disableAudioRecorder={dictation.isListening}
      onRecorderOpenChange={setIsAudioRecorderOpen}
      onLampiranIdsChange={async (nextIds) => {
        setLampiranIds(nextIds);
        latestDraftRef.current = { ...latestDraftRef.current, lampiranIds: nextIds };
        if (hasSavedRecord) {
          await updateCatatanLampiranLocal(resolvedId, nextIds);
        } else {
          await performSave(latestDraftRef.current, { silentEmpty: true });
        }
      }}
    />
  );

  const dictationLabel = dictation.isListening
    ? 'Hentikan dikte suara'
    : !dictation.isSupported
      ? 'Dikte suara tidak didukung'
      : !isOnline
        ? 'Dikte suara nonaktif (offline)'
        : isAudioRecorderOpen
          ? 'Dikte nonaktif saat merekam lampiran'
          : 'Dikte suara bahasa Indonesia';

  const paperThemeClasses = getPaperThemeClasses(temaLatar, teksturKertas);

  return (
    <div
      className={`min-h-dvh w-full max-w-full overflow-x-clip text-on-surface flex flex-col transition-colors duration-200 ${paperThemeClasses}`}
    >
      {/* Header editor: Kiri Simpan (✓) · Tengah Undo/Redo · Kanan Menu Titik Tiga */}
      <header className="sticky top-0 z-30 h-14 tablet:h-16 w-full px-3 tablet:px-6 bg-transparent [-webkit-backdrop-filter:blur(12px)_saturate(1.2)] backdrop-blur-md grid grid-cols-3 items-center gap-2">
        <div className="flex items-center justify-start">
          {mode === 'edit' ? (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void handleSaveAndSwitchToView()}
              aria-label={
                isSaving
                  ? 'Sedang menyimpan catatan'
                  : isDirty || !hasSavedRecord
                    ? 'Simpan perubahan (belum tersimpan)'
                    : 'Simpan catatan (sudah tersimpan)'
              }
              title={
                isSaving
                  ? 'Menyimpan…'
                  : isDirty || !hasSavedRecord
                    ? 'Simpan perubahan · Ctrl+S (belum tersimpan)'
                    : 'Sudah tersimpan · Ctrl+S'
              }
              data-testid="editor-save-button"
              data-save-state={isSaving ? 'saving' : isDirty || !hasSavedRecord ? 'unsaved' : 'saved'}
              className={`w-10 h-10 tablet:w-11 tablet:h-11 rounded-full shrink-0 flex items-center justify-center hover:bg-[var(--sketch-soft)] active:scale-95 transition-colors disabled:opacity-50 ${
                isDirty ? 'text-[var(--accent-coral)]' : 'text-on-surface'
              }`}
            >
              <MaterialIcon
                name={isSaving ? 'sync' : 'check'}
                className={isSaving ? 'animate-spin' : undefined}
              />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                dictation.stop();
                closeSubScreen();
              }}
              aria-label="Kembali ke beranda"
              data-testid="editor-back-button"
              className="w-10 h-10 tablet:w-11 tablet:h-11 rounded-full shrink-0 flex items-center justify-center text-on-surface hover:bg-[var(--sketch-soft)] active:scale-95 transition-colors"
            >
              <MaterialIcon name="arrow_back" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-center">
          <div
            role="group"
            aria-label="Riwayat suntingan"
            className="inline-flex h-10 tablet:h-11 items-center gap-1 shrink-0"
          >
            <button
              type="button"
              disabled={mode !== 'edit' || !editor?.can().undo()}
              onClick={() => editor?.chain().focus().undo().run()}
              aria-label="Urungkan (Undo)"
              title="Undo"
              data-testid="editor-undo-button"
              className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface hover:bg-[var(--sketch-soft)] disabled:opacity-35 transition-colors"
            >
              <MaterialIcon name="undo" className="text-[20px]" />
            </button>
            <button
              type="button"
              disabled={mode !== 'edit' || !editor?.can().redo()}
              onClick={() => editor?.chain().focus().redo().run()}
              aria-label="Ulangi (Redo)"
              title="Redo"
              data-testid="editor-redo-button"
              className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface hover:bg-[var(--sketch-soft)] disabled:opacity-35 transition-colors"
            >
              <MaterialIcon name="redo" className="text-[20px]" />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-end shrink-0 relative">
          <button
            type="button"
            onClick={() => setShowMenu((prev) => !prev)}
            aria-label="Menu opsi catatan"
            aria-expanded={showMenu}
            data-testid="editor-more-menu-button"
            className="w-10 h-10 tablet:w-11 tablet:h-11 rounded-full shrink-0 flex items-center justify-center text-on-surface hover:bg-[var(--sketch-soft)] transition-colors"
          >
            <MaterialIcon name="more_vert" />
          </button>
        </div>
      </header>

      {/* Menu dropdown titik tiga di luar <header> agar backdrop-filter glassmorphism tidak terblokir nested blur */}
      {showMenu && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setShowMenu(false)} aria-hidden="true" />
          <div
            role="menu"
            aria-label="Opsi halaman catatan"
            data-testid="editor-more-menu"
            className="glass !border-[var(--md-outline-variant)] animate-panel-pop fixed right-3 top-14 tablet:right-6 tablet:top-16 z-50 w-56 rounded-3xl p-1.5 space-y-0.5"
          >
            <button
              type="button"
              role="menuitemradio"
              aria-checked={mode === 'lihat' && !focusMode}
              onClick={() => {
                setShowMenu(false);
                setFocusMode(false);
                void flushAndSwitchMode('lihat');
              }}
              data-testid="editor-view-mode-button"
              className={`w-full h-11 px-3.5 rounded-2xl flex items-center gap-3 text-left text-[13px] font-bold transition-colors ${
                mode === 'lihat' && !focusMode
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface hover:bg-[var(--sketch-soft)]'
              }`}
            >
              <MaterialIcon name="visibility" className="text-[19px]" />
              <span className="flex-1">Mode Lihat</span>
              {mode === 'lihat' && !focusMode && <MaterialIcon name="check" className="text-[17px]" />}
            </button>

            <button
              type="button"
              role="menuitemradio"
              aria-checked={mode === 'edit' && !focusMode}
              onClick={() => {
                setShowMenu(false);
                setFocusMode(false);
                void flushAndSwitchMode('edit');
              }}
              data-testid="editor-edit-mode-button"
              className={`w-full h-11 px-3.5 rounded-2xl flex items-center gap-3 text-left text-[13px] font-bold transition-colors ${
                mode === 'edit' && !focusMode
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface hover:bg-[var(--sketch-soft)]'
              }`}
            >
              <MaterialIcon name="edit" className="text-[19px]" />
              <span className="flex-1">Mode Edit</span>
              {mode === 'edit' && !focusMode && <MaterialIcon name="check" className="text-[17px]" />}
            </button>

            <button
              type="button"
              role="menuitemradio"
              aria-checked={focusMode}
              onClick={() => {
                setShowMenu(false);
                const nextFocus = !focusMode;
                if (nextFocus) {
                  setActivePanel(null);
                  if (mode !== 'edit') void flushAndSwitchMode('edit');
                }
                setFocusMode(nextFocus);
              }}
              data-testid="editor-focus-mode-button"
              className={`w-full h-11 px-3.5 rounded-2xl flex items-center gap-3 text-left text-[13px] font-bold transition-colors ${
                focusMode
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface hover:bg-[var(--sketch-soft)]'
              }`}
            >
              <MaterialIcon name="center_focus_strong" className="text-[19px]" />
              <span className="flex-1">Mode Fokus</span>
              {focusMode && <MaterialIcon name="check" className="text-[17px]" />}
            </button>

            <div className="border-t border-[var(--md-outline-variant)] mx-2 my-1" />

            <button
              type="button"
              role="menuitem"
              disabled={!hasSavedRecord && !isDirty}
              onClick={() => {
                setShowMenu(false);
                void handleArchiveNote();
              }}
              data-testid="editor-archive-note-button"
              className="w-full h-11 px-3.5 rounded-2xl flex items-center gap-3 text-left text-[13px] font-bold text-on-surface disabled:opacity-40 hover:bg-[var(--sketch-soft)] transition-colors"
            >
              <MaterialIcon name="archive" className="text-[19px] text-secondary" />
              <span>Pindahkan ke Arsip</span>
            </button>

            <button
              type="button"
              role="menuitem"
              disabled={!hasSavedRecord}
              onClick={() => {
                setShowMenu(false);
                void trashCatatan(resolvedId);
              }}
              data-testid="editor-trash-note-button"
              className="w-full h-11 px-3.5 rounded-2xl flex items-center gap-3 text-left text-[13px] font-bold text-error disabled:opacity-40 hover:bg-error-container/75 transition-colors"
            >
              <MaterialIcon name="delete" className="text-[19px]" />
              <span>Hapus ke Sampah</span>
            </button>
          </div>
        </>
      )}

      {/* Lembar catatan luas (loss layout tanpa kotak card) */}
      <main
        style={
          mode === 'edit'
            ? {
                paddingBottom: Math.max(
                  176,
                  keyboardHeight + (activePanel ? 240 : 120)
                ),
              }
            : undefined
        }
        className={`flex-1 w-full max-w-[780px] mx-auto px-6 tablet:px-10 pt-3 ${mode === 'edit' ? 'pb-44' : 'pb-12'}`}
      >
        <div className="w-full space-y-4">
          {!focusMode && (
          <div className="flex items-center justify-between gap-2 overflow-hidden">
            {mode === 'edit' ? (
              <label className="inline-flex items-center gap-2 h-8 min-w-0 text-[13px] font-semibold tracking-[0.01em] text-on-surface-variant hover:text-on-surface border-b border-transparent focus-within:border-primary transition-colors cursor-pointer">
                <span
                  aria-hidden="true"
                  className="w-6 h-6 rounded-lg bg-primary text-white inline-flex items-center justify-center shrink-0"
                >
                  <CalendarMiniIcon />
                </span>
                <input
                  type="date"
                  value={tanggal}
                  onClick={(e) => {
                    try {
                      (e.currentTarget as HTMLInputElement & { showPicker?: () => void }).showPicker?.();
                    } catch {
                      // Abaikan jika browser membatasi showPicker
                    }
                  }}
                  onChange={(e) => {
                    const val = e.target.value || getTodayIsoDate();
                    setTanggal(val);
                    handleFieldChange('tanggal', val);
                  }}
                  aria-label="Tanggal catatan"
                  data-testid="editor-date-input"
                  className="editor-date-clean appearance-none min-w-0 bg-transparent text-[13px] font-semibold tracking-[0.01em] tabular-nums text-on-surface-variant focus:text-on-surface focus:outline-none cursor-pointer"
                />
              </label>
            ) : (
              <span className="inline-flex items-center gap-2 h-8 min-w-0 truncate text-[13px] font-semibold tracking-[0.01em] text-on-surface-variant capitalize">
                <span
                  aria-hidden="true"
                  className="w-6 h-6 rounded-lg bg-primary text-white inline-flex items-center justify-center shrink-0"
                >
                  <CalendarMiniIcon />
                </span>
                <span className="truncate">{formatTanggalCatatanLengkap(tanggal)}</span>
              </span>
            )}

            <div className="flex items-center gap-2 shrink-0">
              {mood &&
                (mode === 'edit' ? (
                  <button
                    type="button"
                    onClick={() => togglePanel('mood')}
                    title={`Mood: ${mood} (ketuk untuk ubah)`}
                    aria-label={`Mood ${mood}`}
                    data-testid="editor-mood-chip"
                    className="inline-flex items-center justify-center w-6 h-6 shrink-0 hover:scale-105 transition-transform"
                  >
                    <MoodSticker mood={mood} className="w-6 h-6 scale-[1.16]" />
                  </button>
                ) : (
                  <span
                    title={`Mood: ${mood}`}
                    aria-label={`Mood ${mood}`}
                    data-testid="editor-mood-display"
                    className="inline-flex items-center justify-center w-6 h-6 shrink-0"
                  >
                    <MoodSticker mood={mood} className="w-6 h-6 scale-[1.16]" />
                  </span>
                ))}

              {activeKoleksi &&
                (mode === 'edit' ? (
                  <button
                    type="button"
                    onClick={() => togglePanel('tag')}
                    title={`Tag: ${activeKoleksi.nama} (ketuk untuk ubah)`}
                    aria-label={`Tag ${activeKoleksi.nama}`}
                    data-testid="editor-tag-chip"
                    className="inline-flex items-center justify-center w-6 h-6 shrink-0 hover:scale-105 transition-transform"
                  >
                    <span
                      className="w-6 h-6 rounded-full shrink-0 ring-1 ring-black/10"
                      style={{ backgroundColor: activeKoleksiDot ?? '#49b0ac' }}
                      aria-hidden="true"
                    />
                  </button>
                ) : (
                  <span
                    title={`Tag: ${activeKoleksi.nama}`}
                    aria-label={`Tag ${activeKoleksi.nama}`}
                    data-testid="editor-tag-display"
                    className="inline-flex items-center justify-center w-6 h-6 shrink-0"
                  >
                    <span
                      className="w-6 h-6 rounded-full shrink-0 ring-1 ring-black/10"
                      style={{ backgroundColor: activeKoleksiDot ?? '#49b0ac' }}
                      aria-hidden="true"
                    />
                  </span>
                ))}

              {KATEGORI_AKTIF &&
                (mode === 'edit' ? (
                  ALL_KATEGORI.map((kat) => (
                    <KategoriChip
                      key={kat}
                      kategori={kat}
                      selected={kategori === kat}
                      size="md"
                      onClick={() => {
                        setKategori(kat);
                        handleFieldChange('kategori', kat);
                      }}
                    />
                  ))
                ) : (
                  <KategoriChip kategori={kategori} size="md" />
                ))}
            </div>
          </div>
          )}

          {mode === 'edit' ? (
              <input
                type="text"
                value={judul}
                onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'nearest', behavior: 'smooth' })}
                onChange={(e) => {
                  setJudul(e.target.value);
                  handleFieldChange('judul', e.target.value);
                }}
                placeholder="Judul catatan…"
                aria-label="Judul catatan"
                data-testid="editor-title-input"
                className="w-full bg-transparent text-[length:var(--ui-editor-title-size)] leading-[var(--ui-editor-title-lh)] font-extrabold tracking-tight text-on-surface placeholder:text-on-surface-variant placeholder:opacity-50 focus:outline-none"
              />
          ) : (
            <h2 data-testid="editor-title-display" className="text-[length:var(--ui-editor-title-size)] leading-[var(--ui-editor-title-lh)] font-extrabold tracking-tight text-on-surface">
              {judul.trim() || 'Tanpa judul'}
            </h2>
          )}

          {lengthInfo.message && (
            <div
              role="alert"
              className={`rounded-2xl px-4 py-3 flex items-start gap-2.5 m3-body-medium ${
                lengthInfo.status === 'melebihi'
                  ? 'bg-error-container text-on-error-container'
                  : 'bg-[var(--accent-yellow-soft)] text-on-surface'
              }`}
            >
              <MaterialIcon name={lengthInfo.status === 'melebihi' ? 'error' : 'warning'} className="text-[20px] shrink-0 mt-0.5" />
              <span>{lengthInfo.message}</span>
            </div>
          )}

          {mode === 'lihat' ? (
            <article className={`catatan-content ${contentFontClass} pt-1 pb-2`}>
              {sanitizedViewHtml && plainText ? (
                <div dangerouslySetInnerHTML={{ __html: sanitizedViewHtml }} />
              ) : (
                <p className="text-on-surface-variant italic">
                  Catatan ini belum memiliki isi. Ketuk tombol Edit di atas untuk mulai menulis.
                </p>
              )}
            </article>
          ) : (
            <div className={`catatan-content ${contentFontClass} pt-1 pb-2`}>
              <EditorContent editor={editor} />
            </div>
          )}

          {/* Mode Lihat: lampiran tampil langsung di bawah isi */}
          {mode === 'lihat' && attachmentSection}
        </div>
      </main>

      {/* Mode Edit: panel opsi + dock ikon ringkas (disembunyikan saat Mode Fokus) */}
      {mode === 'edit' && editor && !focusMode && (
        <div
          style={isKeyboardOpen ? { bottom: keyboardHeight + 8 } : undefined}
          className="fixed inset-x-0 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 px-3 flex flex-col items-center gap-2 pointer-events-none"
        >
          <div className="w-full max-w-[640px] space-y-2 pointer-events-auto">
            {dictation.errorMsg && (
              <div role="alert" className="glass rounded-3xl px-4 py-2.5 shadow-[var(--elevation-card)] flex items-start justify-between gap-2 text-on-error-container bg-error-container">
                <div className="flex items-start gap-2 min-w-0">
                  <MaterialIcon name="mic_off" className="text-[18px] shrink-0 mt-0.5" />
                  <p className="text-[12px] leading-snug">{dictation.errorMsg}</p>
                </div>
                <button
                  type="button"
                  onClick={dictation.clearError}
                  aria-label="Tutup pesan dikte"
                  className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                >
                  <MaterialIcon name="close" className="text-[18px]" />
                </button>
              </div>
            )}

            {(dictation.isListening || dictation.interimText) && (
              <div aria-live="polite" className="glass rounded-full pl-4 pr-1.5 py-1.5 shadow-[var(--elevation-card)] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent-coral)] animate-pulse motion-reduce:animate-none shrink-0" />
                  <p className="text-[13px] font-semibold text-on-surface truncate">
                    {dictation.interimText || 'Mendengarkan… ucapkan titik, koma, atau baris baru'}
                  </p>
                </div>
                <button type="button" onClick={dictation.stop} className="h-8 px-3 rounded-full bg-primary text-on-primary text-[12px] shrink-0">
                  Berhenti
                </button>
              </div>
            )}

            {/* Panel Mood */}
            {activePanel === 'mood' && (
              <div
                data-testid="editor-mood-picker"
                style={{ maxHeight: panelMaxHeight }}
                className="glass animate-panel-pop rounded-[28px] p-3 shadow-[var(--elevation-dialog)] space-y-2 overflow-y-auto overscroll-contain"
              >
                <p className="text-[12px] font-bold text-on-surface-variant px-1">Mood hari ini</p>
                <div
                  className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5"
                  role="group"
                  aria-label="Pilih stiker mood"
                >
                  {MOOD_OPTIONS.map((opt) => {
                    const active = mood === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        aria-label={`Mood ${opt.label}`}
                        data-testid={`editor-mood-${opt.id.toLowerCase()}-button`}
                        onClick={() => {
                          const next = active ? null : opt.id;
                          setMood(next);
                          handleFieldChange('mood', next);
                        }}
                        style={
                          active
                            ? { border: '2px solid var(--md-primary)' }
                            : { border: '1px solid var(--md-outline)' }
                        }
                        className={`h-10 pl-2 pr-3.5 rounded-full bg-transparent inline-flex items-center gap-2 shrink-0 whitespace-nowrap text-[13px] transition-colors ${
                          active
                            ? 'text-on-surface font-bold'
                            : 'text-on-surface-variant hover:text-on-surface font-semibold'
                        }`}
                      >
                        <MoodSticker mood={opt.id} className="w-6 h-6 shrink-0" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Panel Tag / Koleksi (maksimal 1 tag per catatan) */}
            {activePanel === 'tag' && (
              <div
                data-testid="editor-tag-picker"
                style={{ maxHeight: panelMaxHeight }}
                className="glass animate-panel-pop rounded-[28px] p-3 shadow-[var(--elevation-dialog)] space-y-2.5 overflow-y-auto overscroll-contain"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12px] font-bold text-on-surface-variant px-1">
                    Tag koleksi
                  </p>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {activeKoleksi && (
                      <button
                        type="button"
                        onClick={() => setKoleksiDialog({ open: true, koleksi: activeKoleksi })}
                        data-testid="editor-tag-edit-button"
                        className="h-8 px-3 rounded-full bg-[var(--sketch-paper)] shadow-[var(--elevation-card)] text-[12px] font-bold text-on-surface inline-flex items-center gap-1"
                      >
                        <MaterialIcon name="edit" className="text-[14px]" />
                        <span>Ubah</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setKoleksiDialog({ open: true, koleksi: null })}
                      data-testid="editor-tag-create-button"
                      className="h-8 px-3 rounded-full bg-[var(--accent-mint)] text-primary text-[12px] font-bold inline-flex items-center gap-1 hover:bg-primary hover:text-on-primary transition-colors"
                    >
                      <MaterialIcon name="add" className="text-[15px]" />
                      <span>Baru</span>
                    </button>
                  </div>
                </div>

                {koleksiList.length === 0 ? (
                  <p className="text-[13px] text-on-surface-variant px-1 py-2">
                    Belum ada tag koleksi. Ketuk “Baru” untuk membuat tag pertamamu.
                  </p>
                ) : (
                  <div
                    className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5"
                    role="group"
                    aria-label="Pilih tag koleksi catatan"
                  >
                    {koleksiList.map((k) => {
                      const selected = activeKoleksi?.id === k.id;
                      const dot = getWarnaOption(k.warna)?.dot ?? '#49b0ac';
                      return (
                        <button
                          key={k.id}
                          type="button"
                          aria-pressed={selected}
                          data-testid={`editor-tag-option-${k.id}`}
                          onClick={() => {
                            userTouchedTagRef.current = true;
                            const nextId = selected ? null : k.id;
                            setKoleksiId(nextId);
                            handleFieldChange('koleksiId', nextId);
                          }}
                          style={
                            selected
                              ? { border: `2px solid ${dot}` }
                              : { border: '1px solid var(--md-outline)' }
                          }
                          className={`h-10 pl-2.5 pr-3.5 rounded-full bg-transparent inline-flex items-center gap-2 shrink-0 whitespace-nowrap text-[13px] transition-[border-color,color] duration-200 ${
                            selected
                              ? 'text-on-surface font-bold'
                              : 'text-on-surface-variant hover:text-on-surface font-semibold'
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full shrink-0"
                            style={{ backgroundColor: dot }}
                            aria-hidden="true"
                          />
                          <span>{k.nama}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Panel Lampiran — tetap terpasang agar rekaman audio tidak terputus saat ditutup */}
            <div
              data-testid="editor-panel-lampiran"
              style={{ maxHeight: panelMaxHeight }}
              className={`glass rounded-[28px] p-3 shadow-[var(--elevation-dialog)] overflow-y-auto overscroll-contain ${
                activePanel === 'lampiran' ? 'animate-panel-pop' : 'hidden'
              }`}
            >
              {attachmentSection}
            </div>
          </div>

          {/* Dock: tombol bulat yang melebar saat dipilih + tombol Simpan primary di ujung kanan */}
          <nav
            aria-label="Toolbar editor"
            data-testid="editor-dock"
            className="glass pointer-events-auto max-w-full overflow-x-auto no-scrollbar rounded-full p-1.5 flex items-center gap-0.5 tablet:gap-1 shadow-[var(--elevation-dialog)]"
          >
            <button
              type="button"
              onClick={dictation.toggle}
              disabled={!isOnline || !dictation.isSupported || isAudioRecorderOpen}
              aria-label={dictationLabel}
              aria-pressed={dictation.isListening}
              title={dictationLabel}
              data-testid="editor-toolbar-mic"
              className={`w-11 h-11 tablet:w-12 tablet:h-12 rounded-full flex items-center justify-center shrink-0 transition-colors disabled:opacity-40 ${
                dictation.isListening ? 'bg-[var(--accent-coral)] text-white animate-pulse motion-reduce:animate-none' : 'text-on-surface-variant hover:bg-[var(--sketch-soft)]'
              }`}
            >
              <MaterialIcon name={!isOnline || !dictation.isSupported ? 'mic_off' : 'mic'} />
            </button>
            <DockButton icon="text_fields" label="Teks" active={activePanel === 'teks'} onClick={() => togglePanel('teks')} testId="editor-dock-teks" />
            <DockButton
              icon="check_box"
              label="Checklist"
              active={editor.isActive('taskList')}
              onClick={() => {
                setActivePanel(null);
                editor.chain().focus().toggleTaskList().run();
              }}
              testId="editor-dock-checklist"
            />
            <DockButton
              icon="palette"
              label="Tema"
              active={activePanel === 'tema'}
              onClick={() => togglePanel('tema')}
              testId="editor-dock-tema"
            />
            <DockButton
              icon="add_reaction"
              label="Mood"
              active={activePanel === 'mood'}
              onClick={() => togglePanel('mood')}
              testId="editor-dock-mood"
              stickerMood={mood}
            />
            <DockButton
              icon="label"
              label="Tag"
              active={activePanel === 'tag'}
              onClick={() => togglePanel('tag')}
              testId="editor-dock-tag"
              dotColor={activeKoleksiDot}
            />
            <DockButton
              icon="attach_file"
              label="Lampiran"
              active={activePanel === 'lampiran'}
              onClick={() => togglePanel('lampiran')}
              testId="editor-dock-lampiran"
              badge={lampiranIds.length}
            />
          </nav>
        </div>
      )}

      {mode === 'edit' && editor && focusMode && (
        <div
          style={isKeyboardOpen ? { bottom: keyboardHeight + 8 } : undefined}
          className="fixed right-4 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 flex items-center gap-2"
        >
          <button
            type="button"
            onClick={() => setFocusMode(false)}
            aria-label="Keluar dari Mode Fokus"
            title="Keluar Mode Fokus"
            data-testid="editor-exit-focus-button"
            className="glass h-10 px-3.5 rounded-full shadow-[var(--elevation-card)] inline-flex items-center gap-1.5 text-[12px] font-bold text-on-surface"
          >
            <MaterialIcon name="fullscreen_exit" className="text-[18px] text-primary" />
            <span>Fokus</span>
          </button>
        </div>
      )}

      {mode === 'edit' && editor && activePanel === 'teks' && (() => {
        const currentAlign = editor.isActive({ textAlign: 'center' })
          ? 'center'
          : editor.isActive({ textAlign: 'right' })
            ? 'right'
            : 'left';
        const nextAlign = currentAlign === 'left' ? 'center' : currentAlign === 'center' ? 'right' : 'left';
        const alignIcon =
          currentAlign === 'center'
            ? 'format_align_center'
            : currentAlign === 'right'
              ? 'format_align_right'
              : 'format_align_left';
        const alignLabel =
          currentAlign === 'center'
            ? 'Perataan: Tengah (ketuk untuk ubah)'
            : currentAlign === 'right'
              ? 'Perataan: Kanan (ketuk untuk ubah)'
              : 'Perataan: Kiri (ketuk untuk ubah)';

        const currentList = editor.isActive('bulletList')
          ? 'bullet'
          : editor.isActive('orderedList')
            ? 'ordered'
            : 'none';

        const currentSize = editor.getAttributes('textSize').size as string | undefined;
        const activeSizeIndex = Math.max(
          0,
          TEXT_SIZE_OPTIONS.findIndex((sz) => sz.id === (currentSize ?? null))
        );
        const activeSizeObj = TEXT_SIZE_OPTIONS[activeSizeIndex];
        const nextSizeObj = TEXT_SIZE_OPTIONS[(activeSizeIndex + 1) % TEXT_SIZE_OPTIONS.length];
        const activeTextColor = (editor.getAttributes('textColor').color as string | undefined) ?? null;
        const activeHighlightColor = (editor.getAttributes('textHighlight').color as string | undefined) ?? null;
        const isCustomTextColor = Boolean(
          activeTextColor && !TEXT_COLOR_OPTIONS.some((opt) => opt.color?.toLowerCase() === activeTextColor.toLowerCase())
        );
        const isCustomHighlightColor = Boolean(
          activeHighlightColor &&
            !HIGHLIGHT_COLOR_OPTIONS.some((opt) => opt.color?.toLowerCase() === activeHighlightColor.toLowerCase())
        );

        const closeTextSheet = () => {
          setActivePanel(null);
        };

        return (
          <>
            <div
              className="fixed inset-0 z-40 bg-scrim/25 transition-opacity"
              onClick={closeTextSheet}
              aria-hidden="true"
            />
            <section
              role="dialog"
              aria-modal="false"
              aria-label="Pengaturan gaya teks"
              data-testid="editor-panel-teks"
              style={isKeyboardOpen ? { bottom: keyboardHeight } : undefined}
              className="fixed inset-x-0 bottom-0 z-40 rounded-t-[28px] bg-[var(--sketch-paper)] text-on-surface shadow-[var(--elevation-dialog)] border-t border-[var(--md-outline-variant)] px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] max-h-[75dvh] overflow-y-auto overscroll-contain animate-panel-pop"
            >
              <div className="w-full max-w-[640px] mx-auto space-y-2.5">
                {/* Header Bottom Sheet */}
                <div className="grid grid-cols-[1fr_auto_1fr] items-center">
                  <span className="text-[11px] font-bold text-on-surface-variant tabular-nums">
                    {lengthInfo.length.toLocaleString('id-ID')} kar
                  </span>
                  <h2 className="text-[15px] font-extrabold text-on-surface text-center">Font</h2>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={closeTextSheet}
                      aria-label="Tutup panel teks"
                      data-testid="editor-text-sheet-close"
                      className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface hover:bg-[var(--sketch-soft)] transition-colors"
                    >
                      <MaterialIcon name="check" className="text-[20px]" />
                    </button>
                  </div>
                </div>

                {/* Baris 1: Gaya Teks (B I U S), Perataan Cycle, Daftar Cycle, & Ukuran Teks Cycle */}
                <div className="bg-[var(--sketch-soft)] rounded-2xl px-2 py-1.5 flex items-center justify-between gap-1">
                  <div className="flex items-center gap-0.5">
                    <ToolbarButton
                      icon="format_bold"
                      label="Tebal"
                      compact
                      active={editor.isActive('bold')}
                      onClick={() => editor.chain().focus().toggleBold().run()}
                    />
                    <ToolbarButton
                      icon="format_italic"
                      label="Miring"
                      compact
                      active={editor.isActive('italic')}
                      onClick={() => editor.chain().focus().toggleItalic().run()}
                    />
                    <ToolbarButton
                      icon="format_underlined"
                      label="Garis bawah"
                      compact
                      active={editor.isActive('underline')}
                      onClick={() => editor.chain().focus().toggleUnderline().run()}
                    />
                    <ToolbarButton
                      icon="strikethrough_s"
                      label="Coret"
                      compact
                      active={editor.isActive('strike')}
                      onClick={() => editor.chain().focus().toggleStrike().run()}
                    />
                  </div>

                  <span className="w-px h-5 bg-[var(--md-outline-variant)] shrink-0" aria-hidden="true" />

                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => editor.chain().focus().setTextAlign(nextAlign).run()}
                      title={alignLabel}
                      aria-label={alignLabel}
                      data-testid="editor-align-cycle-button"
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        currentAlign !== 'left'
                          ? 'bg-primary-container text-primary'
                          : 'text-on-surface hover:bg-black/5 dark:hover:bg-white/5'
                      }`}
                    >
                      <MaterialIcon name={alignIcon} className="text-[19px]" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (currentList === 'none') editor.chain().focus().toggleBulletList().run();
                        else if (currentList === 'bullet') editor.chain().focus().toggleOrderedList().run();
                        else editor.chain().focus().toggleOrderedList().run();
                      }}
                      title="Ubah gaya daftar (Poin / Angka / Normal)"
                      aria-label="Ubah gaya daftar"
                      data-testid="editor-list-cycle-button"
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        currentList !== 'none'
                          ? 'bg-primary-container text-primary'
                          : 'text-on-surface hover:bg-black/5 dark:hover:bg-white/5'
                      }`}
                    >
                      <MaterialIcon
                        name={currentList === 'ordered' ? 'format_list_numbered' : 'format_list_bulleted'}
                        className="text-[19px]"
                      />
                    </button>
                  </div>

                  <span className="w-px h-5 bg-[var(--md-outline-variant)] shrink-0" aria-hidden="true" />

                  <button
                    type="button"
                    onClick={() => {
                      if (nextSizeObj.id) {
                        editor.chain().focus().setTextSize(nextSizeObj.id).run();
                      } else {
                        editor.chain().focus().unsetTextSize().run();
                      }
                    }}
                    title={`${activeSizeObj.title} (ketuk untuk ubah)`}
                    aria-label={`${activeSizeObj.title} (ketuk untuk ubah)`}
                    data-testid="editor-size-cycle-button"
                    className={`h-8 px-2.5 rounded-full text-[12px] font-bold inline-flex items-center gap-1 shrink-0 transition-colors ${
                      activeSizeObj.id !== null
                        ? 'bg-primary-container text-primary'
                        : 'bg-[var(--sketch-paper)] text-on-surface shadow-sm hover:bg-primary-container/30'
                    }`}
                  >
                    <MaterialIcon name="format_size" className="text-[16px]" />
                    <span>{activeSizeObj.code}</span>
                  </button>
                </div>

                {/* Baris 2: Sorot / Highlight Warna */}
                <div
                  className="bg-[var(--sketch-soft)] rounded-2xl px-2.5 py-2 flex items-center gap-2"
                  role="group"
                  aria-label="Warna sorotan highlight"
                >
                  <span
                    className="w-7 h-7 rounded-lg bg-[var(--accent-yellow-soft)] text-on-surface text-[13px] font-extrabold inline-flex items-center justify-center shrink-0"
                    aria-hidden="true"
                  >
                    A
                  </span>
                  <span className="w-px h-5 bg-[var(--md-outline-variant)] shrink-0" aria-hidden="true" />
                  <div className="flex-1 flex items-center justify-between gap-1.5">
                    {HIGHLIGHT_COLOR_OPTIONS.map((opt) => {
                      const active =
                        opt.color === null
                          ? !activeHighlightColor
                          : activeHighlightColor?.toLowerCase() === opt.color.toLowerCase();
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          title={opt.label}
                          aria-label={opt.label}
                          aria-pressed={active}
                          onClick={() => {
                            if (opt.color) editor.chain().focus().setTextHighlight(opt.color).run();
                            else editor.chain().focus().unsetTextHighlight().run();
                          }}
                          style={opt.color ? { backgroundColor: opt.color } : undefined}
                          className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform shrink-0 ${
                            opt.color === null
                              ? 'bg-[var(--sketch-paper)] border border-[var(--md-outline-variant)] text-on-surface-variant'
                              : 'border border-black/10'
                          } ${active ? 'ring-2 ring-primary ring-offset-2 scale-105' : 'hover:scale-105'}`}
                        >
                          {opt.color === null && (
                            <svg viewBox="0 0 24 24" className="w-4 h-4 stroke-current" fill="none" strokeWidth="2" aria-hidden="true">
                              <line x1="5" y1="19" x2="19" y2="5" />
                            </svg>
                          )}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setColorPickerMode('highlight')}
                      title="Pilih warna sorot lengkap"
                      aria-label="Pilih warna sorot lengkap"
                      data-testid="editor-highlight-wheel-button"
                      style={{
                        background:
                          'conic-gradient(from 0deg, #ff595e, #ffca3a, #8ac926, #1982c4, #6a4c93, #ff595e)',
                      }}
                      className={`w-7 h-7 rounded-full shrink-0 border border-black/10 transition-transform ${
                        isCustomHighlightColor ? 'ring-2 ring-primary ring-offset-2 scale-105' : 'hover:scale-105'
                      }`}
                    />
                  </div>
                </div>

                {/* Baris 3: Warna Teks */}
                <div
                  className="bg-[var(--sketch-soft)] rounded-2xl px-2.5 py-2 flex items-center gap-2"
                  role="group"
                  aria-label="Warna teks"
                >
                  <span
                    className="w-7 h-7 inline-flex items-center justify-center shrink-0 text-on-surface"
                    aria-hidden="true"
                  >
                    <MaterialIcon name="format_color_text" className="text-[19px]" />
                  </span>
                  <span className="w-px h-5 bg-[var(--md-outline-variant)] shrink-0" aria-hidden="true" />
                  <div className="flex-1 flex items-center justify-between gap-1.5">
                    {TEXT_COLOR_OPTIONS.map((opt) => {
                      const active =
                        opt.color === null
                          ? !activeTextColor
                          : activeTextColor?.toLowerCase() === opt.color.toLowerCase();
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          title={opt.label}
                          aria-label={opt.label}
                          aria-pressed={active}
                          onClick={() => {
                            if (opt.color) editor.chain().focus().setTextColor(opt.color).run();
                            else editor.chain().focus().unsetTextColor().run();
                          }}
                          style={opt.color ? { backgroundColor: opt.color } : undefined}
                          className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform shrink-0 ${
                            opt.color === null
                              ? 'bg-[var(--sketch-paper)] border border-[var(--md-outline-variant)] text-on-surface-variant'
                              : 'border border-black/10'
                          } ${active ? 'ring-2 ring-primary ring-offset-2 scale-105' : 'hover:scale-105'}`}
                        >
                          {opt.color === null && (
                            <svg viewBox="0 0 24 24" className="w-4 h-4 stroke-current" fill="none" strokeWidth="2" aria-hidden="true">
                              <line x1="5" y1="19" x2="19" y2="5" />
                            </svg>
                          )}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setColorPickerMode('text')}
                      title="Pilih warna teks lengkap"
                      aria-label="Pilih warna teks lengkap"
                      data-testid="editor-textcolor-wheel-button"
                      style={{
                        background:
                          'conic-gradient(from 0deg, #ff595e, #ffca3a, #8ac926, #1982c4, #6a4c93, #ff595e)',
                      }}
                      className={`w-7 h-7 rounded-full shrink-0 border border-black/10 transition-transform ${
                        isCustomTextColor ? 'ring-2 ring-primary ring-offset-2 scale-105' : 'hover:scale-105'
                      }`}
                    />
                  </div>
                </div>

                {/* Baris 4: Pilihan Jenis Font (Grid 3 Kolom Ringkas) */}
                <div className="grid grid-cols-3 gap-2 pt-0.5" role="group" aria-label="Pilihan font catatan">
                  {FONT_OPTIONS.map((opt) => {
                    const active = font === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setFont(opt.id);
                          handleFieldChange('font', opt.id);
                        }}
                        aria-pressed={active}
                        aria-label={`Font ${opt.label}`}
                        title={opt.label}
                        data-testid={`editor-font-${opt.id.toLowerCase()}-button`}
                        className={`min-h-[40px] rounded-xl flex items-center justify-center px-2 py-2 text-center transition-all ${
                          active
                            ? 'border border-primary ring-1 ring-primary text-primary bg-[var(--sketch-soft)]'
                            : 'border border-transparent bg-[var(--sketch-soft)] text-on-surface hover:border-[var(--md-outline-variant)]'
                        }`}
                      >
                        <span
                          style={{ fontFamily: opt.fontFamily }}
                          className={`text-sm leading-tight truncate font-normal ${opt.previewClass}`}
                        >
                          Mindnotes
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          </>
        );
      })()}

      {mode === 'edit' && editor && activePanel === 'tema' && (() => {
        const activeBgId = resolveTemaLatar(temaLatar);
        const activeTexId = resolveTeksturKertas(teksturKertas);
        const activeBgClass =
          TEMA_LATAR_OPTIONS.find((opt) => opt.id === activeBgId)?.bgClass ?? 'paper-bg-putih';

        return (
          <>
            <div
              className="fixed inset-0 z-40 bg-scrim/25 transition-opacity"
              onClick={() => setActivePanel(null)}
              aria-hidden="true"
            />
            <section
              role="dialog"
              aria-modal="false"
              aria-label="Pengaturan tema latar catatan"
              data-testid="editor-panel-tema"
              style={isKeyboardOpen ? { bottom: keyboardHeight } : undefined}
              className="fixed inset-x-0 bottom-0 z-40 rounded-t-[28px] bg-[var(--sketch-paper)] text-on-surface shadow-[var(--elevation-dialog)] border-t border-[var(--md-outline-variant)] px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] max-h-[75dvh] overflow-y-auto overscroll-contain animate-panel-pop"
            >
              <div className="w-full max-w-[640px] mx-auto space-y-4">
                <div className="grid grid-cols-[1fr_auto_1fr] items-center">
                  <span aria-hidden="true" />
                  <h2 className="text-[15px] font-extrabold text-on-surface text-center">Tema</h2>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setActivePanel(null)}
                      aria-label="Tutup panel tema"
                      data-testid="editor-theme-sheet-close"
                      className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface hover:bg-[var(--sketch-soft)] transition-colors"
                    >
                      <MaterialIcon name="check" className="text-[20px]" />
                    </button>
                  </div>
                </div>

                {/* Bagian Warna Background: 3 Pilihan */}
                <div className="space-y-2">
                  <p className="text-[12px] font-bold text-on-surface-variant px-0.5">
                    Warna Latar
                  </p>
                  <div className="grid grid-cols-3 gap-2.5" role="group" aria-label="Pilih warna latar kertas">
                    {TEMA_LATAR_OPTIONS.map((opt) => {
                      const active = activeBgId === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          data-testid={`editor-theme-bg-${opt.id}`}
                          onClick={() => {
                            setTemaLatar(opt.id);
                            handleFieldChange('temaLatar', opt.id);
                          }}
                          className={`rounded-2xl p-2.5 flex items-center gap-2.5 transition-all ${
                            active
                              ? 'border-2 border-primary bg-primary-container/25 text-on-surface font-bold shadow-sm'
                              : 'border border-transparent bg-[var(--sketch-soft)] text-on-surface-variant hover:text-on-surface hover:border-[var(--md-outline-variant)] font-semibold'
                          }`}
                        >
                          <span
                            className={`w-7 h-7 rounded-full shrink-0 border border-[var(--md-outline)] shadow-sm ${opt.bgClass}`}
                            aria-hidden="true"
                          />
                          <span className="text-[13px] truncate">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Bagian Tekstur Kertas: 4 Pilihan */}
                <div className="space-y-2">
                  <p className="text-[12px] font-bold text-on-surface-variant px-0.5">
                    Tekstur Kertas
                  </p>
                  <div className="grid grid-cols-4 gap-2" role="group" aria-label="Pilih tekstur kertas">
                    {TEKSTUR_KERTAS_OPTIONS.map((opt) => {
                      const active = activeTexId === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          data-testid={`editor-theme-tex-${opt.id}`}
                          onClick={() => {
                            setTeksturKertas(opt.id);
                            handleFieldChange('teksturKertas', opt.id);
                          }}
                          className={`rounded-[14px] p-1.5 flex flex-col items-center gap-1.5 transition-all ${
                            active
                              ? 'border-2 border-primary bg-primary-container/25 text-on-surface font-bold shadow-sm'
                              : 'border border-transparent bg-[var(--sketch-soft)] text-on-surface-variant hover:text-on-surface hover:border-[var(--md-outline-variant)] font-semibold'
                          }`}
                        >
                          <span
                            className={`w-full h-12 rounded-[8px] border border-[var(--md-outline-variant)] ${activeBgClass} ${opt.textureClass}`}
                            aria-hidden="true"
                          />
                          <span className="text-[11px] leading-tight">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>
          </>
        );
      })()}

      <KoleksiDialog
        open={koleksiDialog.open}
        koleksi={koleksiDialog.koleksi}
        onClose={() => setKoleksiDialog({ open: false, koleksi: null })}
        onSaved={(saved) => {
          if (!koleksiDialog.koleksi) {
            userTouchedTagRef.current = true;
            setKoleksiId(saved.id);
            handleFieldChange('koleksiId', saved.id);
          }
        }}
      />

      <TextColorPickerDialog
        open={colorPickerMode !== 'closed'}
        mode={colorPickerMode === 'highlight' ? 'highlight' : 'text'}
        activeColor={
          colorPickerMode === 'highlight'
            ? ((editor?.getAttributes('textHighlight').color as string | undefined) ?? null)
            : ((editor?.getAttributes('textColor').color as string | undefined) ?? null)
        }
        onSelectColor={(color) => {
          if (!editor) return;
          if (colorPickerMode === 'highlight') {
            if (color) editor.chain().focus().setTextHighlight(color).run();
            else editor.chain().focus().unsetTextHighlight().run();
          } else {
            if (color) editor.chain().focus().setTextColor(color).run();
            else editor.chain().focus().unsetTextColor().run();
          }
        }}
        onClose={() => setColorPickerMode('closed')}
      />

      {showUnsavedDialog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-scrim/30 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="editor-unsaved-title"
          data-testid="editor-unsaved-dialog"
        >
          <div className="sketch-dialog w-full max-w-sm rounded-3xl bg-[var(--sketch-paper)] text-on-surface p-6 shadow-[var(--elevation-dialog)] space-y-4">
            <h2 id="editor-unsaved-title" className="m3-title-large font-semibold">
              Simpan perubahan?
            </h2>
            <p className="m3-body-medium text-on-surface-variant">
              Kamu memiliki perubahan catatan yang belum disimpan. Simpan sebelum kembali ke beranda?
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowUnsavedDialog(false)}
                className="m3-label-large text-on-surface-variant px-4 h-11 rounded-full m3-state"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowUnsavedDialog(false);
                  closeSubScreen();
                }}
                data-testid="editor-discard-changes-button"
                className="m3-label-large bg-error-container text-on-error-container px-4 h-11 rounded-full m3-state"
              >
                Buang
              </button>
              <button
                type="button"
                onClick={async () => {
                  setShowUnsavedDialog(false);
                  await handleManualSave();
                  closeSubScreen();
                }}
                data-testid="editor-save-and-exit-button"
                className="m3-label-large bg-primary text-on-primary px-5 h-11 rounded-full m3-state"
              >
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface DockButtonProps {
  icon: string;
  label: string;
  active: boolean;
  onClick: () => void;
  testId: string;
  badge?: number;
  stickerMood?: MoodCatatan | null;
  dotColor?: string;
}

function DockButton({ icon, label, active, onClick, testId, badge = 0, stickerMood, dotColor }: DockButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={active}
      aria-label={label}
      title={label}
      data-testid={testId}
      className={`relative w-11 h-11 tablet:w-12 tablet:h-12 rounded-full flex items-center justify-center shrink-0 transition-colors duration-200 ${
        active
          ? 'bg-primary text-on-primary shadow-sm'
          : 'text-on-surface-variant hover:bg-[var(--sketch-soft)]'
      }`}
    >
      {stickerMood && !active ? (
        <MoodSticker mood={stickerMood} className="w-7 h-7" />
      ) : (
        <MaterialIcon name={icon} filled={active} />
      )}
      {dotColor && !active && (
        <span
          className="absolute top-1.5 right-1.5 w-3 h-3 rounded-full ring-2 ring-[var(--sketch-paper)]"
          style={{ backgroundColor: dotColor }}
          aria-hidden="true"
        />
      )}
      {badge > 0 && !active && (
        <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--accent-coral)] text-white text-[10px] font-extrabold flex items-center justify-center">
          {badge}
        </span>
      )}
    </button>
  );
}

interface ToolbarButtonProps {
  icon: string;
  label: string;
  active: boolean;
  onClick: () => void;
  disabled?: boolean;
  pulse?: boolean;
  compact?: boolean;
}

function ToolbarButton({
  icon,
  label,
  active,
  onClick,
  disabled = false,
  pulse = false,
  compact = false,
}: ToolbarButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      data-testid={`editor-toolbar-${icon}`}
      className={`${compact ? 'w-9 h-9' : 'w-11 h-11'} rounded-full flex items-center justify-center shrink-0 disabled:opacity-45 transition-colors ${
        pulse
          ? 'bg-primary text-on-primary animate-pulse motion-reduce:animate-none'
          : active
            ? 'bg-[var(--accent-mint)] text-[var(--md-on-primary-container)]'
            : 'text-on-surface hover:bg-[var(--sketch-soft)]'
      }`}
    >
      <MaterialIcon name={icon} className={compact ? 'text-[19px]' : undefined} />
    </button>
  );
}

function CalendarMiniIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="w-3.5 h-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3.5" y="4.5" width="17" height="16" rx="3" />
      <path d="M3.5 9.5h17" />
      <path d="M8 2.5v3.5M16 2.5v3.5" />
    </svg>
  );
}
