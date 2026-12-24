import React, { useState } from 'react';
import {
  ArrowLeft,
  Scissors,
  FileText,
  FolderOpen,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { api } from '../../api';
import { useToast } from '../../context/ToastContext';
import { SplitPreviewResponse, SplitExecuteResponse, SplitGroup } from '../../types';
import { isWebMode } from '../../services/environment';
import { DesktopUpsellModal } from '../DesktopUpsellModal';
import { SplitBoundaryPreview, PageZoomModal } from '../MergerWorkspace/components/SplitBoundaryPreview';
import { ThemeToggleButton } from '../ThemeToggleButton';

interface SplitterWorkspaceProps {
  onBackToHub: () => void;
  initialFile?: string | null;
}

export const SplitterWorkspace: React.FC<SplitterWorkspaceProps> = ({
  onBackToHub,
  initialFile = null,
}) => {
  const { toast } = useToast();
  const [selectedPath, setSelectedPath] = useState<string | null>(initialFile);
  const [outputDir, setOutputDir] = useState<string | null>(null);
  const [preview, setPreview] = useState<SplitPreviewResponse | null>(null);
  const [mode, setMode] = useState<'auto' | 'custom'>('auto');
  const [customRanges, setCustomRanges] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSplitting, setIsSplitting] = useState<boolean>(false);
  const [result, setResult] = useState<SplitExecuteResponse | null>(null);
  const [showUpsell, setShowUpsell] = useState<boolean>(false);
  const [zoomPage, setZoomPage] = useState<number | null>(null);

  const loadPreview = async (path: string) => {
    setIsLoading(true);
    setResult(null);
    try {
      const info = await api.splitPdfPreview(path);
      setPreview(info);
      setSelectedPath(path);
      if (info.suggested_groups.length > 0) {
        setCustomRanges(
          info.suggested_groups.map((g) => `${g.start_page}-${g.end_page}`).join(', ')
        );
      }
    } catch (e: any) {
      toast({
        title: 'PDF Analiz Hatası',
        description: e?.message || 'Seçilen PDF incelenemedi.',
        type: 'error',
      });
    } finally {
      setIsLoading(false);
    }
  };

  React.useEffect(() => {
    if (initialFile && !isWebMode()) {
      loadPreview(initialFile);
    }
  }, [initialFile]);

  const handleChooseFile = async () => {
    if (isWebMode()) {
      setShowUpsell(true);
      return;
    }
    try {
      const chosen = await api.choosePdfs();
      if (chosen && chosen.length > 0) {
        await loadPreview(chosen[0]);
      }
    } catch {
      toast({
        title: 'Dosya Seçilemedi',
        description: 'PDF dosyası seçilirken bir hata oluştu.',
        type: 'error',
      });
    }
  };

  const handleChooseOutputDir = async () => {
    try {
      const chosen = await api.chooseDirectory();
      if (chosen) setOutputDir(chosen);
    } catch {
      toast({
        title: 'Klasör Seçilemedi',
        description: 'Hedef dizin belirlenemedi.',
        type: 'error',
      });
    }
  };

  const handleExecuteSplit = async () => {
    if (!selectedPath || !preview) return;
    setIsSplitting(true);
    try {
      let res: SplitExecuteResponse;
      if (mode === 'auto') {
        const groups: SplitGroup[] = preview.suggested_groups.map((g, i) => ({
          label: g.label || `Parça ${i + 1}`,
          start_page: g.start_page,
          end_page: g.end_page,
        }));
        res = await api.splitPdf({
          source_path: selectedPath,
          groups,
          output_dir: outputDir || undefined,
        });
      } else {
        res = await api.splitPdf({
          source_path: selectedPath,
          ranges_str: customRanges,
          output_dir: outputDir || undefined,
        });
      }
      setResult(res);
      toast({
        title: 'PDF Bölme Tamamlandı',
        description: `${res.part_count} parça oluşturuldu.`,
        type: res.all_under_uyap_limit ? 'success' : 'warning',
      });
    } catch (e: any) {
      toast({
        title: 'Bölme Hatası',
        description: e?.message || 'PDF bölünürken hata oluştu.',
        type: 'error',
      });
    } finally {
      setIsSplitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F4EF] text-[#1D2421] flex flex-col">
      {/* Header */}
      <header className="h-14 border-b border-[#C4623D]/45 bg-[#FFFFFF] px-4 sm:px-6 flex items-center justify-between shrink-0 shadow-[0_1px_3px_rgba(24,49,43,0.04)]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToHub}
            className="brutal-btn px-3 py-1.5 bg-[#F6F4EF] text-xs font-bold flex items-center gap-1.5 hover:bg-[#1D2421] hover:text-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Ana Ekran</span>
          </button>
          <div className="h-5 w-px bg-[#1D2421]/20" />
          <div className="flex items-center gap-2">
            <Scissors className="w-4 h-4 text-[#18312B]" />
            <h1 className="text-sm font-black tracking-tight">UYAP PDF Ayırıcı</h1>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="text-[11px] font-mono font-bold px-2 py-0.5 bg-[#F6F4EF] border border-[#1D2421]">
            Güvenli Tavan: 9.8 MB
          </span>
          <ThemeToggleButton />
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-8 space-y-6">
        {/* Step 1: Select PDF */}
        <section className="bg-[#FFFFFF] border border-[rgba(24,49,43,0.16)] brutal-shadow p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 bg-[#EEEBE3] border border-[#1D2421] flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5 text-[#18312B]" />
              </div>
              <div>
                <h2 className="text-sm font-black text-[#1D2421]">1. Bölünecek PDF Dosyası</h2>
                <p className="text-xs text-[#555B56]">
                  Büyük dava dosyanızı seçin; sayfa aralıkları UYAP 9.8 MB sınırına göre otomatik analiz edilir.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleChooseFile}
              disabled={isLoading}
              className="brutal-btn px-4 py-2 bg-[#18312B] text-white text-xs font-bold flex items-center justify-center gap-2 hover:bg-[#1D2421] shrink-0"
            >
              {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FolderOpen className="w-3.5 h-3.5" />}
              <span>{selectedPath ? 'Farklı PDF Seç' : 'PDF Seç'}</span>
            </button>
          </div>

          {preview && (
            <div className="mt-4 p-3 bg-[#F6F4EF] border border-[#1D2421] flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
              <span className="font-bold text-[#1D2421] truncate max-w-md" title={preview.path}>
                {preview.filename}
              </span>
              <div className="flex items-center gap-3">
                <span>{preview.total_pages} sayfa</span>
                <span className="font-bold">{preview.size_formatted}</span>
                {preview.under_uyap_limit ? (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-emerald-100 border border-emerald-600 text-emerald-800 text-[10px] font-bold">
                    <CheckCircle2 className="w-3 h-3" /> Sınır Altında
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-amber-100 border border-amber-600 text-amber-800 text-[10px] font-bold">
                    <AlertTriangle className="w-3 h-3" /> Bölünmeli
                  </span>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Step 2: Split Mode */}
        {preview && (
          <section className="bg-[#FFFFFF] border border-[rgba(24,49,43,0.16)] brutal-shadow p-5 sm:p-6 space-y-4">
            <h2 className="text-sm font-black text-[#1D2421]">2. Bölme Yöntemi</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setMode('auto')}
                className={`p-3 border-2 text-left transition-colors ${
                  mode === 'auto'
                    ? 'border-[#18312B] bg-[#18312B]/5'
                    : 'border-[#1D2421] bg-[#FFFFFF] hover:bg-[#F6F4EF]'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-black text-[#1D2421]">
                  <Sparkles className="w-3.5 h-3.5 text-[#18312B]" />
                  <span>Otomatik UYAP Önerisi (9.8 MB)</span>
                </div>
                <p className="text-[11px] text-[#555B56] mt-1">
                  {preview.suggested_groups.length} parçalık en uygun aralık önerildi.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setMode('custom')}
                className={`p-3 border-2 text-left transition-colors ${
                  mode === 'custom'
                    ? 'border-[#18312B] bg-[#18312B]/5'
                    : 'border-[#1D2421] bg-[#FFFFFF] hover:bg-[#F6F4EF]'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-black text-[#1D2421]">
                  <Scissors className="w-3.5 h-3.5 text-[#18312B]" />
                  <span>Özel Sayfa Aralıkları</span>
                </div>
                <p className="text-[11px] text-[#555B56] mt-1">
                  Delil bütünlüğüne göre tam sayfa numaralarını kendin gir.
                </p>
              </button>
            </div>

            {mode === 'auto' ? (
              <div className="space-y-1">
                {preview.suggested_groups.map((grp, i) => (
                  <React.Fragment key={i}>
                    <div
                      className={`p-2.5 border flex items-center justify-between text-xs font-mono ${
                        grp.oversized
                          ? 'border-red-600 bg-red-50'
                          : 'border-[#1D2421] bg-[#F6F4EF]'
                      }`}
                    >
                      <span className="font-bold">{grp.label}</span>
                      <span>
                        Sayfa {grp.start_page}-{grp.end_page} ({grp.page_count} sayfa)
                      </span>
                      <span className="font-bold">~{grp.estimated_formatted || '-'}</span>
                    </div>
                    {i < preview.suggested_groups.length - 1 && selectedPath && (
                      <SplitBoundaryPreview
                        sourcePath={selectedPath}
                        leftLabel={grp.label}
                        leftEndPage={grp.end_page}
                        rightLabel={preview.suggested_groups[i + 1].label}
                        rightStartPage={preview.suggested_groups[i + 1].start_page}
                        totalPages={preview.total_pages}
                        onZoomPage={(p) => setZoomPage(p)}
                      />
                    )}
                  </React.Fragment>
                ))}
              </div>
            ) : (
              <div>
                <label className="block text-xs font-bold text-[#1D2421] mb-1.5">
                  Sayfa Aralıkları (virgülle ayırın, örn: 1-10, 11-22, 23-{preview.total_pages})
                </label>
                <input
                  type="text"
                  value={customRanges}
                  onChange={(e) => setCustomRanges(e.target.value)}
                  placeholder={`1-10, 11-${preview.total_pages}`}
                  className="w-full px-3 py-2 border border-[rgba(24,49,43,0.16)] bg-white text-xs font-mono font-bold focus:outline-none focus:border-[#18312B]"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#1D2421]/15">
              <button
                type="button"
                onClick={handleChooseOutputDir}
                className="brutal-btn px-3 py-2 bg-[#F6F4EF] text-[#1D2421] text-xs font-bold flex items-center gap-1.5 hover:bg-[#1D2421] hover:text-white"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>{outputDir ? `Hedef: ${outputDir.split(/[/\\]/).pop()}` : 'Hedef Klasör Seç'}</span>
              </button>

              <button
                type="button"
                onClick={handleExecuteSplit}
                disabled={isSplitting || (mode === 'custom' && !customRanges.trim())}
                className="brutal-btn px-5 py-2.5 bg-[#18312B] text-white text-xs font-bold flex items-center gap-2 hover:bg-[#1D2421] disabled:opacity-60"
              >
                {isSplitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Bölünüyor...</span>
                  </>
                ) : (
                  <>
                    <Scissors className="w-4 h-4" />
                    <span>PDF'i Böl ve Kaydet</span>
                  </>
                )}
              </button>
            </div>
          </section>
        )}

        {/* Step 3: Results */}
        {result && (
          <section className="bg-[#FFFFFF] border border-[rgba(24,49,43,0.16)] brutal-shadow p-5 sm:p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black text-[#1D2421]">
                Oluşturulan Parçalar ({result.part_count})
              </h2>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await api.openDirectory(result.output_dir);
                  } catch {
                    toast({ title: 'Klasör Açılamadı', description: 'Hedef klasör açılamadı.', type: 'error' });
                  }
                }}
                className="brutal-btn px-3 py-1.5 bg-[#1D2421] text-white text-xs font-bold flex items-center gap-1.5 hover:bg-[#18312B]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Klasörde Göster</span>
              </button>
            </div>

            <div className="space-y-2">
              {result.parts.map((part) => (
                <div
                  key={part.index}
                  className="p-3 bg-[#F6F4EF] border border-[#1D2421] flex items-center justify-between gap-3 text-xs font-mono"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-[#1D2421] truncate">{part.filename}</div>
                    <div className="text-[11px] text-[#555B56]">
                      Sayfa {part.start_page}-{part.end_page} ({part.page_count} sayfa)
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-bold">{part.size_formatted}</span>
                    {part.under_uyap_limit ? (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-emerald-100 border border-emerald-600 text-emerald-800 text-[10px] font-bold">
                        <CheckCircle2 className="w-3 h-3" /> UYAP OK
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-red-100 border border-red-600 text-red-800 text-[10px] font-bold">
                        <AlertTriangle className="w-3 h-3" /> Sınır Üstü
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <DesktopUpsellModal
        isOpen={showUpsell}
        onClose={() => setShowUpsell(false)}
      />

      {selectedPath && preview && (
        <PageZoomModal
          sourcePath={selectedPath}
          pageNumber={zoomPage}
          totalPages={preview.total_pages}
          onChangePage={setZoomPage}
          onClose={() => setZoomPage(null)}
        />
      )}
    </div>
  );
};
