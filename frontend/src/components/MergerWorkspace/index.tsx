import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  Layers,
  FileText,
  Check,
  Trash2,
  FolderOpen,
  ArrowRight,
  Plus,
  ChevronUp,
  ChevronDown,
  Shield,
  AlertCircle,
  GripVertical,
  BookmarkCheck,
  FileCheck2,
  ExternalLink,
  RotateCw,
  SlidersHorizontal
} from 'lucide-react';
import { motion, AnimatePresence, Reorder } from 'motion/react';
import { api } from '../../api';
import { useToast } from '../../context/ToastContext';
import { PDFInfo } from '../../types';
import { isWebMode } from '../../services/environment';
import { mergePdfsClientSide, downloadBlob, formatBytes } from '../../services/clientPdfEngine';
import { PDFDocument } from 'pdf-lib';
import { DesktopUpsellModal } from '../DesktopUpsellModal';
import { MergerSuccessModal, MergedResultInfo } from './components/MergerSuccessModal';
import { SplitPreviewModal } from './components/SplitPreviewModal';
import { ReorderablePdfCard } from './components/ReorderablePdfCard';
import { ThemeToggleButton } from '../ThemeToggleButton';
import { useListReorder } from '../../hooks/useFileReorder';

interface MergerWorkspaceProps {
  onBackToHub: () => void;
  onOpenInRedactor?: (filePath: string) => void;
  initialFiles?: string[];
}

export const MergerWorkspace: React.FC<MergerWorkspaceProps> = ({
  onBackToHub,
  onOpenInRedactor,
  initialFiles,
}) => {
  const { toast } = useToast();

  const [selectedPaths, setSelectedPaths] = useState<string[]>(initialFiles || []);
  const [pdfInfos, setPdfInfos] = useState<Record<string, PDFInfo>>({});
  const [isLoadingInfo, setIsLoadingInfo] = useState<boolean>(false);

  // Birleştirme Ayarları
  const [addBookmarks, setAddBookmarks] = useState<boolean>(true);
  const [addBatesNumbers, setAddBatesNumbers] = useState<boolean>(false);
  const [addIndexCover, setAddIndexCover] = useState<boolean>(false);
  const [pageConfigs, setPageConfigs] = useState<Record<string, { excludedPages: number[]; rotations: Record<number, number> }>>({});
  const [expandedFile, setExpandedFile] = useState<string | null>(null);
  const [outputDir, setOutputDir] = useState<string | null>(null);

  // İşlem Durumu
  const [isMerging, setIsMerging] = useState<boolean>(false);
  const [mergeProgress, setMergeProgress] = useState<string>('');
  const [mergedResult, setMergedResult] = useState<MergedResultInfo | null>(null);
  const [showSplitModal, setShowSplitModal] = useState<boolean>(false);

  // Sürükle & Bırak Durumları
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const {
    draggedIndex,
    setDraggedIndex,
    dragOverIndex,
    setDragOverIndex,
    moveUp,
    moveDown,
  } = useListReorder(setSelectedPaths);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const clientFilesMap = React.useRef<Map<string, File>>(new Map());
  const [showUpsellModal, setShowUpsellModal] = useState<boolean>(false);

  // Web ortamında seçilen File nesnelerini işleme
  const handleProcessClientFiles = async (files: File[]) => {
    const pdfFiles = files.filter(
      (f) => f.name.toLowerCase().endsWith('.pdf') || f.type === 'application/pdf'
    );
    if (pdfFiles.length === 0) {
      toast({
        title: 'Geçersiz Dosya Formatı',
        description: 'Yalnızca .pdf uzantılı dosyalar birleştirilebilir.',
        type: 'warning',
      });
      return;
    }

    setIsLoadingInfo(true);
    for (const file of pdfFiles) {
      clientFilesMap.current.set(file.name, file);
      try {
        const buf = await file.arrayBuffer();
        const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
        const pages = doc.getPageCount();
        setPdfInfos((prev) => ({
          ...prev,
          [file.name]: {
            path: file.name,
            filename: file.name,
            page_count: pages,
            is_encrypted: false,
            size_bytes: file.size,
            size_formatted: formatBytes(file.size),
            has_toc: false,
          },
        }));
      } catch {
        setPdfInfos((prev) => ({
          ...prev,
          [file.name]: {
            path: file.name,
            filename: file.name,
            page_count: 1,
            is_encrypted: false,
            size_bytes: file.size,
            size_formatted: formatBytes(file.size),
            has_toc: false,
          },
        }));
      }
    }
    setIsLoadingInfo(false);

    setSelectedPaths((prev) => {
      const set = new Set(prev);
      const toAdd = pdfFiles.map((f) => f.name).filter((n) => !set.has(n));
      return [...prev, ...toAdd];
    });

    toast({
      title: 'PDF Eklendi',
      description: `${pdfFiles.length} adet PDF belgesi listeye eklendi.`,
      type: 'success',
    });
  };

  // Seçilen PDF'lerin bilgilerini (sayfa sayısı, boyut) çek
  useEffect(() => {
    if (isWebMode()) return;

    const fetchInfos = async () => {
      const missingPaths = selectedPaths.filter((p) => !pdfInfos[p]);
      if (missingPaths.length === 0) return;

      setIsLoadingInfo(true);
      try {
        const newInfos: Record<string, PDFInfo> = {};
        for (const p of missingPaths) {
          try {
            const info = await api.getPdfInfo(p);
            newInfos[p] = info;
          } catch {
            // fallback
            newInfos[p] = {
              path: p,
              filename: p.split(/[/\\]/).pop() || p,
              page_count: 1,
              size_bytes: 0,
              size_formatted: 'Bilinmiyor',
            };
          }
        }
        setPdfInfos((prev) => ({ ...prev, ...newInfos }));
      } finally {
        setIsLoadingInfo(false);
      }
    };

    fetchInfos();
  }, [selectedPaths]);

  // Toplam sayfa sayısı ve dosya boyutu hesaplama
  const stats = useMemo(() => {
    let totalPages = 0;
    let totalBytes = 0;

    for (const p of selectedPaths) {
      const info = pdfInfos[p];
      if (info) {
        totalPages += info.page_count || 0;
        totalBytes += info.size_bytes || 0;
      }
    }

    // Format total size
    let sizeFormatted = '0 B';
    if (totalBytes > 0) {
      const units = ['B', 'KB', 'MB', 'GB'];
      let size = totalBytes;
      let unitIdx = 0;
      while (size >= 1024 && unitIdx < units.length - 1) {
        size /= 1024;
        unitIdx++;
      }
      sizeFormatted = `${size.toFixed(1)} ${units[unitIdx]}`;
    }

    return { totalPages, totalBytes, sizeFormatted };
  }, [selectedPaths, pdfInfos]);

  // Dosya Ekleme Diyalogu
  const handleAddPdfs = async () => {
    if (isWebMode()) {
      fileInputRef.current?.click();
      return;
    }
    try {
      const chosen = await api.choosePdfs();
      if (chosen && chosen.length > 0) {
        setSelectedPaths((prev) => {
          const set = new Set(prev);
          const toAdd = chosen.filter((p) => !set.has(p));
          return [...prev, ...toAdd];
        });
      }
    } catch {
      toast({
        title: 'Dosya Seçilemedi',
        description: 'PDF dosyaları seçilirken bir hata oluştu.',
        type: 'error',
      });
    }
  };

  // Harici Sürükle-Bırak Olayları
  const handleDragOver = (e: React.DragEvent) => {
    if (draggedIndex !== null || e.dataTransfer.types.includes('application/x-paralegal-reorder')) {
      return;
    }
    if (e.dataTransfer.types && !Array.from(e.dataTransfer.types).includes('Files')) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (draggedIndex !== null || e.dataTransfer.types.includes('application/x-paralegal-reorder')) {
      return;
    }

    const files = Array.from(e.dataTransfer.files || []) as File[];
    if (isWebMode()) {
      await handleProcessClientFiles(files);
      return;
    }
    const pdfFiles = files.filter((f) => f.name.toLowerCase().endsWith('.pdf'));

    if (pdfFiles.length === 0) {
      toast({
        title: 'Geçersiz Dosya Formatı',
        description: 'Yalnızca .pdf uzantılı dosyalar birleştirilebilir.',
        type: 'warning',
      });
      return;
    }

    try {
      const uploadPromises = pdfFiles.map((file) => api.uploadFile(file));
      const paths = await Promise.all(uploadPromises);
      setSelectedPaths((prev) => {
        const set = new Set(prev);
        const toAdd = paths.filter((p) => !set.has(p));
        return [...prev, ...toAdd];
      });
      toast({
        title: 'PDF Eklendi',
        description: `${paths.length} adet PDF belgesi listeye eklendi.`,
        type: 'success',
      });
    } catch {
      toast({
        title: 'Yükleme Hatası',
        description: 'Sürüklenen dosyalar yüklenirken bir hata oluştu.',
        type: 'error',
      });
    }
  };

  const removeFile = (idx: number) => {
    setSelectedPaths((prev) => {
      const target = prev[idx];
      if (target) {
        clientFilesMap.current.delete(target);
      }
      return prev.filter((_, i) => i !== idx);
    });
  };

  // Klasör seçimi
  const handleChooseOutputDir = async () => {
    try {
      const chosen = await api.chooseDirectory();
      if (chosen) {
        setOutputDir(chosen);
      }
    } catch {
      toast({
        title: 'Klasör Seçilemedi',
        description: 'Hedef dizin belirlenemedi.',
        type: 'error',
      });
    }
  };

  // Birleştirme İşlemini Başlat
  const handleExecuteMerge = async () => {
    if (selectedPaths.length < 2) {
      toast({
        title: 'Yetersiz Dosya',
        description: 'Birleştirme işlemi için en az 2 PDF belgesi seçmelisiniz.',
        type: 'warning',
      });
      return;
    }

    setIsMerging(true);

    if (isWebMode()) {
      setMergeProgress('Dava dosyası tarayıcınızda hazırlanıyor...');
      try {
        const orderedFiles = selectedPaths
          .map((p) => clientFilesMap.current.get(p))
          .filter((f): f is File => !!f);

        if (orderedFiles.length < 2) {
          throw new Error('Dosyalar tarayıcı hafızasında bulunamadı. Lütfen dosyaları tekrar seçin.');
        }

        const firstStem = (selectedPaths[0] || 'dosya').replace(/\.pdf$/i, '');
        const outFilename = `${firstStem}_birlestirilmis.pdf`;
        const result = await mergePdfsClientSide(orderedFiles, addBookmarks, outFilename, {
          addBatesNumbers,
          addIndexCover,
          pageConfigs,
        });
        downloadBlob(result.blob, result.filename);

        setMergedResult({
          output_path: result.filename,
          total_pages: result.totalPages,
          file_count: orderedFiles.length,
          size_formatted: formatBytes(result.sizeBytes),
        });

        toast({
          title: 'Birleştirme Tamamlandı',
          description: `${orderedFiles.length} adet PDF başarıyla birleştirildi ve indirildi (${result.totalPages} sayfa).`,
          type: 'success',
        });
      } catch (e: any) {
        toast({
          title: 'Birleştirme Hatası',
          description: e.message || 'PDF dosyaları birleştirilirken beklenmeyen bir hata oluştu.',
          type: 'error',
        });
      } finally {
        setIsMerging(false);
        setMergeProgress('');
      }
      return;
    }

    setMergeProgress('Dava dosyası hazırlanıyor ve sayfalar taranıyor...');

    try {
      // Hedef çıktı yolu belirle
      let targetOutputPath: string | undefined = undefined;
      if (outputDir) {
        const firstStem = (selectedPaths[0].split(/[\/\\]/).pop() || 'dosya').replace(/\.pdf$/i, '');
        targetOutputPath = `${outputDir}\\${firstStem}_birlestirilmis.pdf`;
      }

      const backendPageConfigs: Record<string, { excluded_pages: number[]; rotations: Record<number, number> }> = {};
      for (const [k, v] of Object.entries(pageConfigs)) {
        backendPageConfigs[k] = { excluded_pages: v.excludedPages, rotations: v.rotations };
      }
      const result = await api.mergePdfs(selectedPaths, targetOutputPath, addBookmarks, addBatesNumbers, addIndexCover, backendPageConfigs);

      setMergedResult({
        output_path: result.output_path,
        total_pages: result.total_pages,
        file_count: result.file_count,
        size_formatted: result.size_formatted,
        under_uyap_limit: result.under_uyap_limit,
        uyap_limit_formatted: result.uyap_limit_formatted,
        compression_tier: result.compression_tier,
        split_plan: result.split_plan ?? null,
      });

      if (result.under_uyap_limit === false) {
        toast({
          title: 'UYAP Boyut Sınırı Aşıldı',
          description: `Çıktı ${result.size_formatted}. Okunabilir sıkıştırma yeterli olmadı; belge sınırlarından bölebilirsiniz.`,
          type: 'warning',
        });
      } else {
        toast({
          title: 'Birleştirme Tamamlandı',
          description: `${result.file_count} adet PDF başarıyla birleştirildi (${result.total_pages} sayfa).`,
          type: 'success',
        });
      }
    } catch (e: any) {
      toast({
        title: 'Birleştirme Hatası',
        description: e.message || 'PDF dosyaları birleştirilirken beklenmeyen bir hata oluştu.',
        type: 'error',
      });
    } finally {
      setIsMerging(false);
      setMergeProgress('');
    }
  };

  return (
    <div className="h-full w-full flex flex-col bg-[#F6F4EF] text-[#1D2421] overflow-hidden">
      {/* Gizli Tarayıcı Dosya Seçici */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={async (e) => {
          if (e.target.files && e.target.files.length > 0) {
            const filesArray = Array.from(e.target.files) as File[];
            await handleProcessClientFiles(filesArray);
            e.target.value = '';
          }
        }}
      />

      {/* Üst Navigasyon Çubuğu */}
      <header className="h-14 border-b border-[#C4623D]/45 bg-[#FFFFFF] px-6 flex items-center justify-between shrink-0 shadow-[0_1px_3px_rgba(24,49,43,0.04)]">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onBackToHub}
            className="brutal-btn px-3 py-1.5 bg-[#F6F4EF] hover:bg-[#1D2421] hover:text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Ana Menü</span>
          </button>
          <div className="h-5 w-[1.5px] bg-[#1D2421]/20" />
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#1D2421]" />
            <h2 className="font-black text-sm tracking-tight">PDF Birleştirici</h2>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {selectedPaths.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSelectedPaths([]);
                setPdfInfos({});
                clientFilesMap.current.clear();
              }}
              className="text-xs font-bold text-[#555B56] hover:text-[#1D2421] flex items-center gap-1 underline"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Listeyi Temizle</span>
            </button>
          )}
          <ThemeToggleButton />
        </div>
      </header>

      {/* Ana Çalışma Alanı (Kendi içinde kaydırılabilir orta bölme) */}
      <div className="flex-1 min-h-0 overflow-y-auto">
      <main className="max-w-5xl w-full mx-auto p-6 md:p-8 flex flex-col justify-between">
        {selectedPaths.length === 0 ? (
          /* Single Expansive Drag & Drop Zone (Boş Durum) */
          <div
            className="my-auto"
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              onClick={handleAddPdfs}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`brutal-card p-12 text-center bg-[#FFFFFF] cursor-pointer transition-all border-2 border-dashed ${
                isDragging
                  ? 'border-[#18312B] bg-[#18312B]/5 ring-4 ring-[#18312B]/20'
                  : 'border-[#1D2421] hover:border-[#18312B]'
              }`}
            >
              <div className={`w-20 h-20 border-2 flex items-center justify-center mx-auto mb-6 brutal-shadow-sm transition-colors ${
                isDragging ? 'bg-[#18312B] text-white border-[#18312B]' : 'bg-[#F6F4EF] border-[#1D2421] text-[#1D2421]'
              }`}>
                <Layers className="w-10 h-10" />
              </div>

              <h3 className="text-2xl font-black text-[#1D2421] mb-2">
                {isDragging ? 'Dosyaları Buraya Bırakın' : 'Birleştirilecek PDF belgelerini seçin.'}
              </h3>
              <p className="text-sm text-[#555B56] max-w-lg mx-auto mb-6 font-medium">
                Bilgisayarınızda kayıtlı olan veya Paralegal ile dönüştürdüğünüz tüm .pdf dosyalarını seçin. Dosyaları buraya sürükleyip bırakabilir veya tıklayabilirsiniz.
              </p>

              <button
                type="button"
                className="brutal-btn py-3.5 px-8 bg-[#1D2421] text-white font-bold text-sm inline-flex items-center gap-2 hover:bg-[#18312B] transition-colors"
              >
                <FolderOpen className="w-4 h-4" />
                <span>Bilgisayardan Dosya Seç</span>
              </button>
            </motion.div>
          </div>
        ) : (
          /* Dolu Durum: Dosya Listesi, Sıralama ve Seçenekler */
          <div className="space-y-6">
            {/* Üst Özet ve Butonlar Çubuğu */}
            <div className="p-4 bg-[#FFFFFF] border border-[rgba(24,49,43,0.16)] brutal-shadow-sm flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                <span className="px-2.5 py-1 bg-[#1D2421] text-white text-xs font-black">
                  {selectedPaths.length} Dosya Seçildi
                </span>
                <span className="px-2.5 py-1 bg-[#F6F4EF] border border-[#1D2421] text-xs font-black">
                  {stats.totalPages} Toplam Sayfa
                </span>
                <span className="px-2.5 py-1 bg-[#F6F4EF] border border-[#1D2421] text-xs font-mono font-bold">
                  {stats.sizeFormatted}
                </span>
                {isLoadingInfo && (
                  <span className="text-xs text-[#555B56] font-semibold animate-pulse">
                    Bilgiler taranıyor...
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAddPdfs}
                  className="brutal-btn h-8 px-3 bg-[#1D2421] text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#18312B] whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>Daha Fazla PDF Ekle</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedPaths([]);
                    setPdfInfos({});
                    clientFilesMap.current.clear();
                  }}
                  className="brutal-btn h-8 px-3 bg-[#F6F4EF] text-red-600 border-red-600 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-red-600 hover:text-white whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Tümünü Kaldır</span>
                </button>
              </div>
            </div>

            {/* Gelişmiş Birleştirme Seçenekleri */}
            <div className="p-4 bg-[#FFFFFF] border border-[rgba(24,49,43,0.16)] brutal-shadow-sm">
              <div className="flex items-center justify-between mb-3 border-b border-[#1D2421]/10 pb-2">
                <div className="flex items-center gap-2">
                  <BookmarkCheck className="w-4 h-4 text-[#18312B]" />
                  <span className="text-xs font-black uppercase tracking-wider text-[#1D2421]">
                    Dava Dosyası Mizanpaj Seçenekleri
                  </span>
                </div>
                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-300 px-2 py-0.5">
                  UYAP 10 MB Koruma Aktif
                </span>
              </div>

              <label className={`flex items-start gap-3 select-none ${isWebMode() ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer group'}`}>
                <input
                  type="checkbox"
                  checked={isWebMode() ? false : addBookmarks}
                  disabled={isWebMode()}
                  onChange={(e) => setAddBookmarks(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#18312B] rounded-none cursor-pointer disabled:cursor-not-allowed"
                />
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-[#1D2421] group-hover:text-[#18312B] transition-colors">
                    {isWebMode()
                      ? 'Otomatik İçindekiler / Yer İmleri (Masaüstü Sürümüne Özel)'
                      : 'Otomatik İçindekiler / Yer İmleri (Bookmarks Fihristi) Oluştur'}
                  </span>
                  <span className="text-[11px] text-[#555B56] font-medium leading-relaxed">
                    {isWebMode()
                      ? 'Tarayıcı sürümünde belgeler sırayla birleştirilir; tıklanabilir fihrist (bookmarks) ağacı masaüstü çekirdeğinde oluşturulur.'
                      : 'Her belgenin dosya adını hiyerarşik yer imi olarak kaydeder. PDF açıldığında mahkeme heyeti veya avukatlar sol fihristten belgelere anında tıklar.'}
                  </span>
                </div>
              </label>

              <div className="mt-3 pt-3 border-t border-[#1D2421]/10 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex items-start gap-3 cursor-pointer group select-none">
                  <input
                    type="checkbox"
                    checked={addBatesNumbers}
                    onChange={(e) => setAddBatesNumbers(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#18312B] rounded-none cursor-pointer"
                  />
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-[#1D2421] group-hover:text-[#18312B] transition-colors">
                      Adli Bates Sayfa Numarası (Sayfa X / Y)
                    </span>
                    <span className="text-[11px] text-[#555B56] font-medium leading-relaxed">
                      Her sayfanın sağ alt köşesine mahkeme atıfı için sayfa numarası damgalar.
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-3 cursor-pointer group select-none">
                  <input
                    type="checkbox"
                    checked={addIndexCover}
                    onChange={(e) => setAddIndexCover(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#18312B] rounded-none cursor-pointer"
                  />
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-[#1D2421] group-hover:text-[#18312B] transition-colors">
                      Otomatik Dava Evrak Fihristi Kapağı
                    </span>
                    <span className="text-[11px] text-[#555B56] font-medium leading-relaxed">
                      Dosyanın ilk sayfasına belge adı ve başlangıç sayfasını içeren resmi fihrist tablosu ekler.
                    </span>
                  </div>
                </label>
              </div>
            </div>

            {/* Dosya Sıralama Listesi */}
            <div className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-black uppercase tracking-wider text-[#1D2421]">
                  Dosya Birleştirme Sırası ({selectedPaths.length})
                </span>
                <span className="text-[11px] text-[#555B56] font-semibold">
                  Sıralamayı tutamaktan sürükleyerek veya sağdaki oklarla değiştirebilirsiniz
                </span>
              </div>

              <Reorder.Group
                axis="y"
                values={selectedPaths}
                onReorder={setSelectedPaths}
                className="space-y-2 p-0 m-0"
              >
                {selectedPaths.map((filePath, index) => (
                  <ReorderablePdfCard
                    key={filePath}
                    filePath={filePath}
                    index={index}
                    totalCount={selectedPaths.length}
                    info={pdfInfos[filePath]}
                    isExpanded={expandedFile === filePath}
                    pageConfig={pageConfigs[filePath]}
                    onToggleExpand={() =>
                      setExpandedFile((prev) => (prev === filePath ? null : filePath))
                    }
                    onMoveUp={() => moveUp(index)}
                    onMoveDown={() => moveDown(index)}
                    onRemove={() => removeFile(index)}
                    onRotatePage={(pageNum) => {
                      setPageConfigs((prev) => {
                        const cur = prev[filePath] || { excludedPages: [], rotations: {} };
                        const nextRot = ((cur.rotations[pageNum] || 0) + 90) % 360;
                        return {
                          ...prev,
                          [filePath]: {
                            ...cur,
                            rotations: { ...cur.rotations, [pageNum]: nextRot },
                          },
                        };
                      });
                    }}
                    onToggleExcludePage={(pageNum) => {
                      setPageConfigs((prev) => {
                        const cur = prev[filePath] || { excludedPages: [], rotations: {} };
                        const exists = cur.excludedPages.includes(pageNum);
                        return {
                          ...prev,
                          [filePath]: {
                            ...cur,
                            excludedPages: exists
                              ? cur.excludedPages.filter((n) => n !== pageNum)
                              : [...cur.excludedPages, pageNum],
                          },
                        };
                      });
                    }}
                  />
                ))}
              </Reorder.Group>
            </div>
          </div>
        )}
      </main>
      </div>

      {/* Alt Eylem Paneli (Normal flex satırı — liste kartlarının üstüne asla binmez) */}
      {selectedPaths.length > 0 && (
        <div className="shrink-0 z-40 bg-[#FFFFFF] border-t border-[rgba(24,49,43,0.12)] p-4 brutal-shadow">
          <div className="max-w-5xl xl:max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
            {/* Sol: Hedef Klasör (Masaüstü) veya Yerel Bilgi (Web) */}
            <div className="flex items-center gap-3">
              {!isWebMode() ? (
                <>
                  <button
                    type="button"
                    onClick={handleChooseOutputDir}
                    className="brutal-btn px-3 py-2 bg-[#F6F4EF] text-[#1D2421] text-xs font-bold flex items-center gap-1.5 hover:bg-[#1D2421] hover:text-white"
                  >
                    <FolderOpen className="w-4 h-4" />
                    <span>Kayıt Klasörü: {outputDir ? 'Özel' : 'Kaynak Dizin'}</span>
                  </button>

                  {outputDir && (
                    <span className="text-[11px] font-mono text-[#555B56] truncate max-w-xs" title={outputDir}>
                      {outputDir}
                    </span>
                  )}
                </>
              ) : (
                <div className="text-xs font-bold text-[#555B56] flex items-center gap-1.5">
                  <Shield className="w-4 h-4 text-[#18312B]" />
                  <span>Tarayıcı Belleğinde İşlenir (%100 Çevrimdışı)</span>
                </div>
              )}
            </div>

            {/* Sağ: İlerleme veya Birleştirme Butonu */}
            <div className="flex items-center gap-3">
              {isMerging ? (
                <div className="flex items-center gap-2 px-4 py-2.5 bg-[#1D2421] text-white text-xs font-bold">
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>{mergeProgress || 'Birleştiriliyor...'}</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleExecuteMerge}
                  disabled={selectedPaths.length < 2}
                  className="brutal-btn px-6 py-3 bg-[#1D2421] text-white font-black text-sm flex items-center gap-2 hover:bg-[#18312B] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <Layers className="w-4 h-4" />
                  <span>PDF'leri Birleştir ({selectedPaths.length} Belge)</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Başarı Modalı */}
      <MergerSuccessModal
        mergedResult={mergedResult}
        onClose={() => setMergedResult(null)}
        onOpenInRedactor={onOpenInRedactor}
        onOpenSplitModal={() => setShowSplitModal(true)}
        onRequireDesktop={() => setShowUpsellModal(true)}
        onErrorToast={(title, description) => toast({ title, description, type: 'error' })}
      />

      {/* Belge Sınırı Korumalı PDF Bölme Modalı */}
      {mergedResult && (
        <SplitPreviewModal
          isOpen={showSplitModal}
          sourcePath={mergedResult.output_path}
          totalPages={mergedResult.total_pages}
          sourceSizeFormatted={mergedResult.size_formatted}
          uyapLimitFormatted={mergedResult.uyap_limit_formatted}
          initialPlan={mergedResult.split_plan ?? null}
          onClose={() => setShowSplitModal(false)}
          onErrorToast={(title, description) => toast({ title, description, type: 'error' })}
          onSuccessToast={(title, description) => toast({ title, description, type: 'success' })}
        />
      )}

      {/* Web Ortamında Masaüstü Yükseltme Modalı */}
      <DesktopUpsellModal
        isOpen={showUpsellModal}
        onClose={() => setShowUpsellModal(false)}
        title="Masaüstü Sürümü Gereklidir"
        subtitle="KVKK & Adli Evrak Koruma Bildirimi"
        customMessage="Adli Belge Anonimleştirme (TCKN, isim, sicil no ve kurum bilgilerini kalıcı kazıma) motoru %100 yerel veri gizliliği ve güvenlik için Python masaüstü çekirdeği gerektirir."
        customReasons={[
          "Hassas hukuki evraklarınız buluta yüklenmeden yerel bilgisayarınızda taranır.",
          "Yapay zeka ve adli mühür sertifikası masaüstü çekirdeğiyle oluşturulur."
        ]}
      />
    </div>
  );
};
