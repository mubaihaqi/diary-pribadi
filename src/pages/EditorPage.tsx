import TextAlign from '@tiptap/extension-text-align';
import StarterKit from '@tiptap/starter-kit';
import { EditorContent, useEditor } from '@tiptap/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createCatatanId, getCatatanById } from '../db/catatanRepo';
import type { FontCatatan, KategoriCatatan, KoleksiItem, MoodCatatan } from '../db/database';
import { resolveKoleksiId } from '../db/koleksiRepo';
import { IndentExtension } from '../editor/IndentExtension';
import { useIndonesianDictation } from '../hooks/useIndonesianDictation';
import { useVisualViewport } from '../hooks/useVisualViewport';
import { useAppStore } from '../stores/useAppStore';
import {
  evaluateNoteLength,
  extractPlainText,
  sanitizeCatatanHtml,
} from '../utils/catatanHelpers';
import { prepareTiptapInsertion } from '../utils/dictationUtils';
import { formatTanggalCatatanLengkap, getTodayIsoDate } from '../utils/tanggal';
import { AttachmentSection } from '../components/AttachmentSection';
import { ALL_KATEGORI, KategoriChip } from '../components/KategoriChip';
import { KoleksiDialog } from '../components/KoleksiDialog';
import { KATEGORI_AKTIF } from '../config/fitur';
import { getWarnaOption } from '../config/warna';
import { MaterialIcon } from '../components/MaterialIcon';
import { MOOD_OPTIONS, MoodSticker } from '../components/MoodSticker';

interface EditorPageProps {
  catatanId: string | null;
  initialMode: 'lihat' | 'edit';
  defaultDate?: string;
  defaultTitle?: string;
  defaultKoleksiId?: string | null;
}

const FONT_OPTIONS: ReadonlyArray<{ id: FontCatatan; label: string; previewClass: string }> = [
  { id: 'Sans', label: 'Sans', previewClass: 'font-sans' },
  { id: 'Serif', label: 'Serif', previewClass: 'font-serif' },
  { id: 'Script', label: 'Script', previewClass: 'font-script text-[18px]' },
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
  const trashCatatan = useAppStore((s) => s.trashCatatan);
  const closeSubScreen = useAppStore((s) => s.closeSubScreen);
  const showSnackbar = useAppStore((s) => s.showSnackbar);
  const isOnline = useAppStore((s) => s.isOnline);
  const koleksiList = useAppStore((s) => s.koleksiList);

  const [resolvedId] = useState(() => catatanId ?? createCatatanId());
  const [hasSavedRecord, setHasSavedRecord] = useState(Boolean(catatanId));
  const [mode, setMode] = useState<'lihat' | 'edit'>(initialMode);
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
  const [lampiranIds, setLampiranIds] = useState<string[]>([]);
  const [createdAt, setCreatedAt] = useState<string | undefined>(undefined);

  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showUnsavedDialog, setShowUnsavedDialog] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [activePanel, setActivePanel] = useState<'teks' | 'mood' | 'tag' | 'lampiran' | null>(null);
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
    ],
    content: '',
    editable: initialMode === 'edit',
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
      options?: { showToast?: boolean; silentEmpty?: boolean }
    ): Promise<boolean> => {
      const plain = extractPlainText(draft.kontenHtml);
      const hasExplicitTag =
        Boolean(draft.koleksiId) && (userTouchedTagRef.current || !defaultKoleksiId);
      const hasContent =
        draft.judul.trim().length > 0 ||
        plain.length > 0 ||
        draft.lampiranIds.length > 0 ||
        hasExplicitTag ||
        Boolean(draft.mood);
      if (!hasContent && !hasSavedRecord) {
        if (!options?.silentEmpty && options?.showToast) {
          showSnackbar('Tulis judul, isi catatan, atau pilih mood terlebih dahulu.');
        }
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
        if (options?.showToast) {
          showSnackbar('Catatan berhasil disimpan.');
        }
        return true;
      } catch {
        if (options?.showToast) {
          showSnackbar('Gagal menyimpan catatan. Silakan coba lagi.');
        }
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [defaultKoleksiId, hasSavedRecord, resolvedId, saveCatatanLocal, showSnackbar]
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

  const flushAndSwitchMode = async (nextMode: 'lihat' | 'edit') => {
    if (nextMode === mode) return;
    if (nextMode === 'lihat') {
      dictation.stop();
      if (isDirty) {
        const liveHtml = editor ? editor.getHTML() : latestDraftRef.current.kontenHtml;
        latestDraftRef.current = { ...latestDraftRef.current, kontenHtml: liveHtml };
        await performSave(latestDraftRef.current);
      }
    } else if (editor) {
      editor.commands.setContent(latestDraftRef.current.kontenHtml || '', { emitUpdate: false });
    }
    setMode(nextMode);
  };

  const handleBack = () => {
    dictation.stop();
    if (isDirty && mode === 'edit') {
      setShowUnsavedDialog(true);
      return;
    }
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

  const contentFontClass =
    font === 'Serif' ? 'font-serif' : font === 'Script' ? 'font-script' : 'font-sans';

  if (isLoadingInitial) {
    return (
      <div className="min-h-dvh bg-surface text-on-surface p-6 space-y-4 max-w-[720px] mx-auto">
        <div className="h-10 w-40 rounded-md bg-surface-container-high animate-pulse" />
        <div className="h-8 w-2/3 rounded-md bg-surface-container-high animate-pulse" />
        <div className="h-64 w-full rounded-md bg-surface-container-high animate-pulse" />
      </div>
    );
  }

  const togglePanel = (panel: 'teks' | 'mood' | 'tag' | 'lampiran') => {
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

  return (
    <div className="sketch-page min-h-dvh w-full max-w-full overflow-x-clip text-on-surface flex flex-col">
      {/* Header kaca editor */}
      <header className="glass !border-x-0 !border-t-0 sticky top-0 z-30 h-16 w-full px-2 tablet:px-4 flex items-center justify-between gap-1.5 tablet:gap-2">
        <div className="flex items-center gap-1.5 tablet:gap-2 min-w-0">
          <button
            type="button"
            onClick={() => void handleBack()}
            aria-label="Kembali ke beranda"
            data-testid="editor-back-button"
            className="w-10 h-10 tablet:w-11 tablet:h-11 rounded-full shrink-0 bg-[var(--sketch-paper)] shadow-[var(--elevation-card)] flex items-center justify-center text-on-surface active:scale-95 transition-transform"
          >
            <MaterialIcon name="arrow_back" />
          </button>

          <div role="group" aria-label="Mode editor" className="inline-flex h-10 tablet:h-11 p-1 rounded-full bg-[var(--sketch-paper)] shadow-[var(--elevation-card)] min-w-0 shrink">
            {(['lihat', 'edit'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => void flushAndSwitchMode(m)}
                aria-pressed={mode === m}
                data-testid={m === 'lihat' ? 'editor-view-mode-button' : 'editor-edit-mode-button'}
                className={`px-2.5 tablet:px-3.5 h-full rounded-full inline-flex items-center gap-1 text-[12px] tablet:text-[13px] font-bold whitespace-nowrap transition-colors duration-200 ${
                  mode === m ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
                }`}
              >
                <MaterialIcon name={m === 'lihat' ? 'visibility' : 'edit'} filled={mode === m} className="text-[15px] tablet:text-[16px] shrink-0" />
                <span>{m === 'lihat' ? 'Lihat' : 'Edit'}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1 tablet:gap-1.5 shrink-0 relative">
          <button
            type="button"
            onClick={() => setShowMenu((prev) => !prev)}
            aria-label="Menu opsi catatan"
            aria-expanded={showMenu}
            data-testid="editor-more-menu-button"
            className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center text-on-surface-variant hover:bg-[var(--sketch-soft)]"
          >
            <MaterialIcon name="more_horiz" />
          </button>

          {showMenu && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setShowMenu(false)} aria-hidden="true" />
              <div role="menu" className="glass animate-panel-pop absolute right-0 top-12 z-40 w-56 rounded-3xl p-1.5 shadow-[var(--elevation-dialog)]">
                <button
                  type="button"
                  role="menuitem"
                  disabled={!hasSavedRecord}
                  onClick={() => {
                    setShowMenu(false);
                    void trashCatatan(resolvedId);
                  }}
                  data-testid="editor-trash-note-button"
                  className="w-full h-12 px-4 rounded-full flex items-center gap-3 text-left text-[14px] font-bold text-error disabled:opacity-40 hover:bg-error-container"
                >
                  <MaterialIcon name="delete" className="text-[20px]" />
                  <span>Hapus ke Sampah</span>
                </button>
              </div>
            </>
          )}
        </div>
      </header>

      {/* Lembar catatan */}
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
        className={`flex-1 w-full max-w-[720px] mx-auto px-3.5 tablet:px-6 pt-4 ${mode === 'edit' ? 'pb-44' : 'pb-10'}`}
      >
        <div className="soft-card w-full bg-[var(--sketch-paper)] p-5 tablet:p-7 space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            {mode === 'edit' ? (
              <label className="inline-flex items-center gap-1.5 h-9 pl-3 pr-2 rounded-full bg-[var(--accent-mint)] text-[var(--md-on-primary-container)]">
                <MaterialIcon name="calendar_today" className="text-[16px]" />
                <input
                  type="date"
                  value={tanggal}
                  onChange={(e) => {
                    const val = e.target.value || getTodayIsoDate();
                    setTanggal(val);
                    handleFieldChange('tanggal', val);
                  }}
                  aria-label="Tanggal catatan"
                  data-testid="editor-date-input"
                  className="bg-transparent text-[13px] font-bold focus:outline-none"
                />
              </label>
            ) : (
              <span className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-[var(--accent-mint)] text-[var(--md-on-primary-container)] text-[13px] font-bold capitalize">
                <MaterialIcon name="calendar_today" className="text-[16px]" />
                {formatTanggalCatatanLengkap(tanggal)}
              </span>
            )}

            {mood && (
              <span
                data-testid={mode === 'lihat' ? 'editor-mood-display' : 'editor-mood-chip'}
                className="inline-flex items-center gap-1.5 h-9 pl-1.5 pr-3 rounded-full bg-[var(--accent-yellow-soft)] text-[13px] font-bold text-on-surface"
              >
                <MoodSticker mood={mood} className="w-6 h-6" />
                Merasa {mood.toLowerCase()}
              </span>
            )}

            {activeKoleksi &&
              (mode === 'edit' ? (
                <button
                  type="button"
                  onClick={() => togglePanel('tag')}
                  data-testid="editor-tag-chip"
                  className="inline-flex items-center gap-1.5 h-9 pl-2.5 pr-3 rounded-full bg-[var(--sketch-soft)] text-[13px] font-bold text-on-surface hover:brightness-95 transition"
                >
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: activeKoleksiDot ?? '#49b0ac' }}
                    aria-hidden="true"
                  />
                  <span>{activeKoleksi.nama}</span>
                </button>
              ) : (
                <span
                  data-testid="editor-tag-display"
                  className="inline-flex items-center gap-1.5 h-9 pl-2.5 pr-3 rounded-full bg-[var(--sketch-soft)] text-[13px] font-bold text-on-surface"
                >
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: activeKoleksiDot ?? '#49b0ac' }}
                    aria-hidden="true"
                  />
                  <span>{activeKoleksi.nama}</span>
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
                className="w-full bg-transparent text-[length:var(--ui-editor-title-size)] leading-[var(--ui-editor-title-lh)] font-extrabold tracking-tight text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none"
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

      {/* Mode Edit: panel opsi + dock melayang yang selalu berada di atas keyboard virtual */}
      {mode === 'edit' && editor && (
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

            {/* Panel Teks: font & format */}
            {activePanel === 'teks' && (
              <div
                data-testid="editor-panel-teks"
                style={{ maxHeight: panelMaxHeight }}
                className="glass animate-panel-pop rounded-[28px] p-3 shadow-[var(--elevation-dialog)] space-y-2.5 overflow-y-auto overscroll-contain"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5" role="group" aria-label="Pilihan font catatan">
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
                          data-testid={`editor-font-${opt.id.toLowerCase()}-button`}
                          className={`h-9 px-3.5 rounded-full text-[13px] transition-colors ${opt.previewClass} ${
                            active ? 'bg-primary text-on-primary font-bold' : 'bg-[var(--sketch-soft)] text-on-surface'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                  <span className="text-[12px] font-bold text-on-surface-variant tabular-nums">
                    {lengthInfo.length.toLocaleString('id-ID')} karakter
                  </span>
                </div>
                <div className="flex items-center gap-1 overflow-x-auto">
                  <ToolbarButton icon="format_bold" label="Tebal" active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()} />
                  <ToolbarButton icon="format_italic" label="Miring" active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()} />
                  <span className="w-px h-6 bg-outline mx-1 shrink-0" aria-hidden="true" />
                  <ToolbarButton icon="format_indent_decrease" label="Kurangi indent" active={false} onClick={() => editor.chain().focus().outdent().run()} />
                  <ToolbarButton icon="format_indent_increase" label="Tambah indent" active={false} onClick={() => editor.chain().focus().indent().run()} />
                  <span className="w-px h-6 bg-outline mx-1 shrink-0" aria-hidden="true" />
                  <ToolbarButton icon="format_align_left" label="Rata kiri" active={editor.isActive({ textAlign: 'left' })} onClick={() => editor.chain().focus().setTextAlign('left').run()} />
                  <ToolbarButton icon="format_align_center" label="Rata tengah" active={editor.isActive({ textAlign: 'center' })} onClick={() => editor.chain().focus().setTextAlign('center').run()} />
                  <ToolbarButton icon="format_align_right" label="Rata kanan" active={editor.isActive({ textAlign: 'right' })} onClick={() => editor.chain().focus().setTextAlign('right').run()} />
                </div>
              </div>
            )}

            {/* Panel Mood */}
            {activePanel === 'mood' && (
              <div
                data-testid="editor-mood-picker"
                style={{ maxHeight: panelMaxHeight }}
                className="glass animate-panel-pop rounded-[28px] p-3 shadow-[var(--elevation-dialog)] space-y-2 overflow-y-auto overscroll-contain"
              >
                <p className="text-[12px] font-bold text-on-surface-variant px-1">Mood hari ini · ketuk lagi untuk melepas</p>
                <div className="grid grid-cols-6 gap-1" role="group" aria-label="Pilih stiker mood">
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
                        className={`flex flex-col items-center gap-0.5 py-1.5 rounded-2xl transition-[background-color,transform] duration-200 ${
                          active ? 'bg-[var(--accent-mint)] scale-105' : 'hover:bg-[var(--sketch-soft)]'
                        }`}
                      >
                        <MoodSticker mood={opt.id} className="w-9 h-9" />
                        <span className={`text-[11px] leading-4 ${active ? 'text-on-surface font-extrabold' : 'text-on-surface-variant font-semibold'}`}>
                          {opt.label}
                        </span>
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
                    Tag koleksi (maks. 1) · ketuk lagi untuk melepas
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
                  <div className="flex flex-wrap gap-2" role="group" aria-label="Pilih tag koleksi catatan">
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
                          className={`h-10 pl-2.5 pr-4 rounded-full inline-flex items-center gap-2 text-[13px] font-bold transition-[background-color,color,box-shadow] duration-200 ${
                            selected
                              ? 'bg-primary text-on-primary shadow-[var(--elevation-fab)]'
                              : 'bg-[var(--sketch-paper)] text-on-surface shadow-[var(--elevation-card)] hover:shadow-[var(--elevation-dialog)]'
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded-full shrink-0 ${selected ? 'ring-2 ring-white/80' : ''}`}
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
            <span className="w-px h-6 bg-[var(--md-outline-variant)] mx-0.5 shrink-0" aria-hidden="true" />
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void handleManualSave()}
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
              className={`w-11 h-11 tablet:w-12 tablet:h-12 rounded-full flex items-center justify-center shrink-0 transition-all active:scale-95 m3-state disabled:opacity-60 ${
                isDirty || !hasSavedRecord
                  ? 'bg-[var(--accent-coral)] text-white shadow-[var(--elevation-card)]'
                  : 'bg-primary text-on-primary shadow-[var(--elevation-fab)]'
              }`}
            >
              <MaterialIcon
                name={isSaving ? 'sync' : 'save'}
                className={isSaving ? 'animate-spin' : undefined}
              />
            </button>
          </nav>
        </div>
      )}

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
      data-testid={testId}
      className={`relative h-11 tablet:h-12 rounded-full flex items-center justify-center gap-1.5 shrink-0 transition-[background-color,padding,color] duration-300 ease-emphasized ${
        active ? 'bg-primary text-on-primary px-3.5 tablet:px-4' : 'w-11 tablet:w-12 text-on-surface-variant hover:bg-[var(--sketch-soft)]'
      }`}
    >
      {stickerMood && !active ? <MoodSticker mood={stickerMood} className="w-7 h-7" /> : <MaterialIcon name={icon} filled={active} />}
      {active && <span className="text-[13px] tablet:text-[14px] font-bold whitespace-nowrap">{label}</span>}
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
}

function ToolbarButton({
  icon,
  label,
  active,
  onClick,
  disabled = false,
  pulse = false,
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
      className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 disabled:opacity-45 transition-colors ${
        pulse
          ? 'bg-primary text-on-primary animate-pulse motion-reduce:animate-none'
          : active
            ? 'bg-[var(--accent-mint)] text-[var(--md-on-primary-container)]'
            : 'text-on-surface hover:bg-[var(--sketch-soft)]'
      }`}
    >
      <MaterialIcon name={icon} />
    </button>
  );
}
