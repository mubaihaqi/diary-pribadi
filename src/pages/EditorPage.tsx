import TextAlign from '@tiptap/extension-text-align';
import StarterKit from '@tiptap/starter-kit';
import { EditorContent, useEditor } from '@tiptap/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createCatatanId, getCatatanById } from '../db/catatanRepo';
import type { FontCatatan, KategoriCatatan } from '../db/database';
import { IndentExtension } from '../editor/IndentExtension';
import { useIndonesianDictation } from '../hooks/useIndonesianDictation';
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
import { MaterialIcon } from '../components/MaterialIcon';
import { SyncStatusPill } from '../components/SyncStatusPill';

interface EditorPageProps {
  catatanId: string | null;
  initialMode: 'lihat' | 'edit';
  defaultDate?: string;
}

const FONT_OPTIONS: ReadonlyArray<{ id: FontCatatan; label: string; previewClass: string }> = [
  { id: 'Sans', label: 'Sans', previewClass: 'font-sans' },
  { id: 'Serif', label: 'Serif', previewClass: 'font-serif' },
  { id: 'Script', label: 'Script', previewClass: 'font-script text-[18px]' },
];

export function EditorPage({ catatanId, initialMode, defaultDate }: EditorPageProps) {
  const saveCatatanLocal = useAppStore((s) => s.saveCatatanLocal);
  const trashCatatan = useAppStore((s) => s.trashCatatan);
  const closeSubScreen = useAppStore((s) => s.closeSubScreen);
  const isOnline = useAppStore((s) => s.isOnline);

  const [resolvedId] = useState(() => catatanId ?? createCatatanId());
  const [hasSavedRecord, setHasSavedRecord] = useState(Boolean(catatanId));
  const [mode, setMode] = useState<'lihat' | 'edit'>(initialMode);
  const [isLoadingInitial, setIsLoadingInitial] = useState(Boolean(catatanId));

  const [tanggal, setTanggal] = useState(defaultDate ?? getTodayIsoDate());
  const [kategori, setKategori] = useState<KategoriCatatan>('Tulis');
  const [judul, setJudul] = useState('');
  const [kontenHtml, setKontenHtml] = useState('');
  const [font, setFont] = useState<FontCatatan>('Sans');
  const [lampiranIds, setLampiranIds] = useState<string[]>([]);
  const [createdAt, setCreatedAt] = useState<string | undefined>(undefined);

  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [showMenu, setShowMenu] = useState(false);
  const [isAudioRecorderOpen, setIsAudioRecorderOpen] = useState(false);

  const autosaveTimerRef = useRef<number | null>(null);
  const latestDraftRef = useRef({
    tanggal,
    kategori,
    judul,
    kontenHtml,
    font,
    lampiranIds,
    createdAt,
  });

  latestDraftRef.current = {
    tanggal,
    kategori,
    judul,
    kontenHtml,
    font,
    lampiranIds,
    createdAt,
  };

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
      const html = activeEditor.getHTML();
      setKontenHtml(html);
      scheduleAutosave({ ...latestDraftRef.current, kontenHtml: html });
    },
  });

  const performSave = useCallback(
    async (draft: typeof latestDraftRef.current) => {
      const plain = extractPlainText(draft.kontenHtml);
      const hasContent =
        draft.judul.trim().length > 0 ||
        plain.length > 0 ||
        draft.lampiranIds.length > 0;
      if (!hasContent && !hasSavedRecord) {
        setSaveStatus('idle');
        return;
      }

      setSaveStatus('saving');
      try {
        const saved = await saveCatatanLocal({
          id: resolvedId,
          tanggal: draft.tanggal,
          kategori: draft.kategori,
          judul: draft.judul,
          kontenHtml: draft.kontenHtml,
          font: draft.font,
          lampiranIds: draft.lampiranIds,
          createdAt: draft.createdAt,
        });
        setCreatedAt(saved.createdAt);
        setHasSavedRecord(true);
        setSaveStatus('saved');
      } catch {
        setSaveStatus('idle');
      }
    },
    [hasSavedRecord, resolvedId, saveCatatanLocal]
  );

  const scheduleAutosave = useCallback(
    (nextDraft: typeof latestDraftRef.current) => {
      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current);
      }
      setSaveStatus('saving');
      autosaveTimerRef.current = window.setTimeout(() => {
        autosaveTimerRef.current = null;
        void performSave(nextDraft);
      }, 450);
    },
    [performSave]
  );

  useEffect(() => {
    let active = true;
    if (!catatanId) {
      setIsLoadingInitial(false);
      return undefined;
    }

    void getCatatanById(catatanId).then((record) => {
      if (!active) return;
      if (record) {
        setTanggal(record.tanggal);
        setKategori(record.kategori);
        setJudul(record.judul);
        setKontenHtml(record.kontenHtml);
        setFont(record.font);
        setLampiranIds(record.lampiranIds ?? []);
        setCreatedAt(record.createdAt);
        setHasSavedRecord(true);
        setSaveStatus('saved');
        if (editor) {
          editor.commands.setContent(record.kontenHtml || '');
        }
      }
      setIsLoadingInitial(false);
    });

    return () => {
      active = false;
    };
  }, [catatanId, editor]);

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(mode === 'edit');
  }, [editor, mode]);

  useEffect(() => {
    return () => {
      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current);
      }
    };
  }, []);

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
    if (nextMode === 'lihat') {
      dictation.stop();
      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }
      await performSave(latestDraftRef.current);
    } else if (editor) {
      editor.commands.setContent(latestDraftRef.current.kontenHtml || '');
    }
    setMode(nextMode);
  };

  const handleBack = async () => {
    dictation.stop();
    if (autosaveTimerRef.current !== null) {
      window.clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    await performSave(latestDraftRef.current);
    closeSubScreen();
  };

  const handleFieldChange = <K extends keyof typeof latestDraftRef.current>(
    key: K,
    value: (typeof latestDraftRef.current)[K]
  ) => {
    const nextDraft = { ...latestDraftRef.current, [key]: value };
    scheduleAutosave(nextDraft);
  };

  const plainText = useMemo(() => extractPlainText(kontenHtml), [kontenHtml]);
  const lengthInfo = useMemo(() => evaluateNoteLength(plainText), [plainText]);
  const sanitizedViewHtml = useMemo(() => sanitizeCatatanHtml(kontenHtml), [kontenHtml]);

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

  return (
    <div className="min-h-dvh w-full max-w-full overflow-x-clip bg-surface text-on-surface flex flex-col">
      {/* Top App Bar Editor */}
      <header className="sticky top-0 z-30 h-16 w-full bg-surface-container-lowest/95 backdrop-blur-md border-b border-outline-variant/70 px-2 tablet:px-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleBack()}
            aria-label="Kembali ke beranda"
            className="w-12 h-12 rounded-full flex items-center justify-center text-on-surface m3-state"
          >
            <MaterialIcon name="arrow_back" />
          </button>

          {/* Segmented button Lihat / Edit */}
          <div
            role="group"
            aria-label="Mode editor"
            className="inline-flex h-10 p-1 rounded-full bg-surface-container border border-outline-variant/70"
          >
            <button
              type="button"
              onClick={() => void flushAndSwitchMode('lihat')}
              aria-pressed={mode === 'lihat'}
              className={`px-3.5 h-full rounded-full inline-flex items-center gap-1 m3-label-large transition-colors m3-state ${
                mode === 'lihat'
                  ? 'bg-primary text-on-primary shadow-xs'
                  : 'text-on-surface-variant'
              }`}
            >
              {mode === 'lihat' && <MaterialIcon name="check" className="text-[16px]" />}
              <span>Lihat</span>
            </button>
            <button
              type="button"
              onClick={() => void flushAndSwitchMode('edit')}
              aria-pressed={mode === 'edit'}
              className={`px-3.5 h-full rounded-full inline-flex items-center gap-1 m3-label-large transition-colors m3-state ${
                mode === 'edit'
                  ? 'bg-primary text-on-primary shadow-xs'
                  : 'text-on-surface-variant'
              }`}
            >
              {mode === 'edit' && <MaterialIcon name="check" className="text-[16px]" />}
              <span>Edit</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-0.5 relative">
          <SyncStatusPill compact />
          {/* Indikator simpan lokal */}
          <span
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-surface-container border border-outline-variant/60 m3-label-medium text-on-surface-variant"
            role="status"
          >
            <MaterialIcon
              name={saveStatus === 'saving' ? 'sync' : isOnline ? 'check_circle' : 'save'}
              className={`text-[16px] ${
                saveStatus === 'saving' ? 'text-warn' : 'text-ok'
              }`}
            />
            <span className="hidden tablet:inline">
              {saveStatus === 'saving'
                ? 'Menyimpan…'
                : hasSavedRecord
                  ? 'Tersimpan'
                  : 'Draf baru'}
            </span>
          </span>

          <button
            type="button"
            onClick={() => setShowMenu((prev) => !prev)}
            aria-label="Menu opsi catatan"
            aria-expanded={showMenu}
            className="w-12 h-12 rounded-full flex items-center justify-center text-on-surface-variant m3-state"
          >
            <MaterialIcon name="more_vert" />
          </button>

          {showMenu && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setShowMenu(false)}
                aria-hidden="true"
              />
              <div
                role="menu"
                className="absolute right-1 top-14 z-40 w-52 rounded-2xl bg-surface-container-lowest py-1.5 shadow-[var(--elevation-dialog)] border border-outline-variant"
              >
                <button
                  type="button"
                  role="menuitem"
                  disabled={!hasSavedRecord}
                  onClick={() => {
                    setShowMenu(false);
                    void trashCatatan(resolvedId);
                  }}
                  className="w-full min-h-[48px] px-4 flex items-center gap-3 text-left m3-body-medium text-error disabled:opacity-40 m3-state"
                >
                  <MaterialIcon name="delete" className="text-[20px]" />
                  <span>Hapus ke Sampah</span>
                </button>
              </div>
            </>
          )}
        </div>
      </header>

      {/* Konten Editor / Lihat (lembaran jurnal putih bersih maksimal 720px) */}
      <main className="flex-1 w-full max-w-[720px] mx-auto px-3.5 tablet:px-6 py-4 tablet:py-6">
        <div className="w-full rounded-3xl bg-surface-container-lowest border border-outline-variant/80 shadow-[var(--elevation-card)] p-5 tablet:p-7 space-y-5">
        {/* Tanggal */}
        <div>
          {mode === 'edit' ? (
            <label className="inline-flex items-center gap-2 rounded-full bg-surface-container px-4 h-11 border border-outline-variant/70">
              <MaterialIcon name="calendar_today" className="text-[18px] text-primary" />
              <input
                type="date"
                value={tanggal}
                onChange={(e) => {
                  const val = e.target.value || getTodayIsoDate();
                  setTanggal(val);
                  handleFieldChange('tanggal', val);
                }}
                aria-label="Tanggal catatan"
                className="bg-transparent text-on-surface m3-body-medium focus:outline-none"
              />
            </label>
          ) : (
            <p className="m3-body-medium text-on-surface-variant capitalize">
              {formatTanggalCatatanLengkap(tanggal)}
            </p>
          )}
        </div>

        {/* Judul */}
        <div>
          {mode === 'edit' ? (
            <input
              type="text"
              value={judul}
              onChange={(e) => {
                setJudul(e.target.value);
                handleFieldChange('judul', e.target.value);
              }}
              placeholder="Judul catatan…"
              aria-label="Judul catatan"
              className="w-full bg-transparent m3-headline-small text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none"
            />
          ) : (
            <h2 className="m3-headline-small text-on-surface">
              {judul.trim() || 'Tanpa judul'}
            </h2>
          )}
        </div>

        {/* Chip Kategori */}
        <div className="flex items-center gap-2 flex-wrap">
          {mode === 'edit' ? (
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
          )}
        </div>

        {/* Peringatan batas panjang teks (50.000 karakter) */}
        {lengthInfo.message && (
          <div
            role="alert"
            className={`rounded-md px-4 py-3 flex items-start gap-2.5 m3-body-medium ${
              lengthInfo.status === 'melebihi'
                ? 'bg-error-container text-on-error-container'
                : 'bg-tertiary-container text-on-tertiary-container'
            }`}
          >
            <MaterialIcon
              name={lengthInfo.status === 'melebihi' ? 'error' : 'warning'}
              className="text-[20px] shrink-0 mt-0.5"
            />
            <span>{lengthInfo.message}</span>
          </div>
        )}

        {/* Isi catatan: Mode Lihat (sanitized HTML) vs Mode Edit (Tiptap) */}
        {mode === 'lihat' ? (
          <article className={`catatan-content ${contentFontClass} pt-1 pb-4`}>
            {sanitizedViewHtml && plainText ? (
              <div dangerouslySetInnerHTML={{ __html: sanitizedViewHtml }} />
            ) : (
              <p className="text-on-surface-variant italic">
                Catatan ini belum memiliki isi. Ketuk tombol Edit di atas untuk mulai menulis.
              </p>
            )}
          </article>
        ) : (
          <div className={`catatan-content ${contentFontClass} pt-1 pb-4`}>
            <EditorContent editor={editor} />
          </div>
        )}

        {/* Blok lampiran foto & audio terpisah di bagian bawah teks */}
        <AttachmentSection
          catatanId={resolvedId}
          mode={mode}
          disableAudioRecorder={dictation.isListening}
          onRecorderOpenChange={setIsAudioRecorderOpen}
          onLampiranIdsChange={async (nextIds) => {
            setLampiranIds(nextIds);
            const nextDraft = { ...latestDraftRef.current, lampiranIds: nextIds };
            latestDraftRef.current = nextDraft;
            await performSave(nextDraft);
          }}
        />
        </div>
      </main>

      {/* Toolbar Editor menempel di bawah (khusus Mode Edit) */}
      {mode === 'edit' && editor && (
        <aside
          aria-label="Toolbar format dan pilihan font"
          className="sticky bottom-0 z-20 w-full bg-surface-container-lowest/95 backdrop-blur-md border-t border-outline-variant/80 shadow-[0_-4px_20px_rgb(26_38_37_/_0.06)]"
        >
          {/* Banner error / panduan izin dikte suara */}
          {dictation.errorMsg && (
            <div
              role="alert"
              className="max-w-[720px] mx-auto px-3 py-2 bg-error-container text-on-error-container border-b border-outline-variant/40 flex items-start justify-between gap-2"
            >
              <div className="flex items-start gap-2 min-w-0">
                <MaterialIcon name="mic_off" className="text-[18px] shrink-0 mt-0.5" />
                <p className="m3-body-medium text-xs leading-snug">{dictation.errorMsg}</p>
              </div>
              <button
                type="button"
                onClick={dictation.clearError}
                aria-label="Tutup pesan dikte"
                className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 m3-state"
              >
                <MaterialIcon name="close" className="text-[18px]" />
              </button>
            </div>
          )}

          {/* Panel indikator aktif & pratinjau transkrip sementara (interim) */}
          {(dictation.isListening || dictation.interimText) && (
            <div
              aria-live="polite"
              className="max-w-[720px] mx-auto px-3 py-2 bg-primary-container/75 text-on-primary-container border-b border-primary/15 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <span className="w-2.5 h-2.5 rounded-full bg-primary animate-pulse motion-reduce:animate-none shrink-0" />
                <div className="min-w-0 flex-1">
                  {dictation.interimText ? (
                    <p className="m3-body-medium text-on-surface truncate">
                      {dictation.interimText}
                    </p>
                  ) : (
                    <p className="m3-label-medium text-primary truncate">
                      Mendengarkan bahasa Indonesia… ucapkan titik, koma, atau baris baru
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={dictation.stop}
                className="h-8 px-3 rounded-full bg-surface-container-lowest text-primary border border-primary/25 m3-label-medium shrink-0 m3-state"
              >
                Berhenti
              </button>
            </div>
          )}

          {/* Pemberitahuan singkat saat tombol dikte nonaktif (offline / browser tidak mendukung / rekaman lampiran) */}
          {(!isOnline || !dictation.isSupported || isAudioRecorderOpen) && (
            <div className="max-w-[720px] mx-auto px-3 py-1.5 bg-surface-container text-on-surface-variant border-b border-outline-variant/30 flex items-center gap-1.5">
              <MaterialIcon name="info" className="text-[16px] shrink-0" />
              <span className="m3-label-medium text-[11px] leading-snug">
                {!dictation.isSupported
                  ? 'Dikte suara tidak didukung browser ini. Gunakan Chrome terbaru.'
                  : !isOnline
                    ? 'Dikte suara dinonaktifkan saat offline. Sambungkan internet untuk mendikte.'
                    : 'Dikte suara dijeda selama perekam lampiran audio terbuka.'}
              </span>
            </div>
          )}

          {/* Baris pilihan font (Sans / Serif / Script) */}
          <div className="max-w-[720px] mx-auto px-3 pt-2 pb-1 flex items-center justify-between gap-2 border-b border-outline-variant/30">
            <div className="flex items-center gap-1.5" role="group" aria-label="Pilihan font catatan">
              <span className="m3-label-medium text-on-surface-variant mr-1">Font:</span>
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
                    className={`h-9 min-w-[48px] px-3 rounded-full m3-label-medium transition-colors m3-state ${
                      opt.previewClass
                    } ${
                      active
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container text-on-surface-variant'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <span className="m3-label-medium text-on-surface-variant tabular-nums">
              {lengthInfo.length.toLocaleString('id-ID')} karakter
            </span>
          </div>

          {/* Baris ikon format Tiptap & tombol dikte suara (area sentuh 48x48px sesuai DESAIN.md) */}
          <div className="max-w-[720px] mx-auto px-2 py-1 flex items-center gap-1 overflow-x-auto">
            <ToolbarButton
              icon={!isOnline || !dictation.isSupported ? 'mic_off' : 'mic'}
              label={
                dictation.isListening
                  ? 'Hentikan dikte suara'
                  : !dictation.isSupported
                    ? 'Dikte suara tidak didukung'
                    : !isOnline
                      ? 'Dikte suara nonaktif (offline)'
                      : isAudioRecorderOpen
                        ? 'Dikte nonaktif saat merekam lampiran'
                        : 'Dikte suara bahasa Indonesia'
              }
              active={dictation.isListening}
              pulse={dictation.isListening}
              disabled={!isOnline || !dictation.isSupported || isAudioRecorderOpen}
              onClick={dictation.toggle}
            />

            <span className="w-px h-6 bg-outline-variant mx-1 shrink-0" aria-hidden="true" />

            <ToolbarButton
              icon="format_bold"
              label="Tebal"
              active={editor.isActive('bold')}
              onClick={() => editor.chain().focus().toggleBold().run()}
            />
            <ToolbarButton
              icon="format_italic"
              label="Miring"
              active={editor.isActive('italic')}
              onClick={() => editor.chain().focus().toggleItalic().run()}
            />

            <span className="w-px h-6 bg-outline-variant mx-1 shrink-0" aria-hidden="true" />

            <ToolbarButton
              icon="format_indent_decrease"
              label="Kurangi indent"
              active={false}
              onClick={() => editor.chain().focus().outdent().run()}
            />
            <ToolbarButton
              icon="format_indent_increase"
              label="Tambah indent"
              active={false}
              onClick={() => editor.chain().focus().indent().run()}
            />

            <span className="w-px h-6 bg-outline-variant mx-1 shrink-0" aria-hidden="true" />

            <ToolbarButton
              icon="format_align_left"
              label="Rata kiri"
              active={editor.isActive({ textAlign: 'left' })}
              onClick={() => editor.chain().focus().setTextAlign('left').run()}
            />
            <ToolbarButton
              icon="format_align_center"
              label="Rata tengah"
              active={editor.isActive({ textAlign: 'center' })}
              onClick={() => editor.chain().focus().setTextAlign('center').run()}
            />
            <ToolbarButton
              icon="format_align_right"
              label="Rata kanan"
              active={editor.isActive({ textAlign: 'right' })}
              onClick={() => editor.chain().focus().setTextAlign('right').run()}
            />
          </div>
        </aside>
      )}
    </div>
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
      className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 m3-state disabled:opacity-45 transition-colors ${
        pulse
          ? 'bg-primary text-on-primary ring-4 ring-primary/20 animate-pulse motion-reduce:animate-none'
          : active
            ? 'bg-primary-container text-primary'
            : 'text-on-surface-variant'
      }`}
    >
      <MaterialIcon name={icon} />
    </button>
  );
}
