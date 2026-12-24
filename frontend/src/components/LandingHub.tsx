import React, { useState, useRef } from 'react';
import {
  ShieldCheck,
  FileImage,
  ArrowRight,
  Shield,
  Layers,
  Scissors,
  UploadCloud,
  Check,
  X,
  Download
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { WorkspaceMode } from '../types';
import { api } from '../api';
import { useToast } from '../context/ToastContext';
import {
  inspectFiles,
  mergePdfsClientSide,
  convertImagesToPdfClientSide,
  downloadBlob,
  formatBytes,
  isPdfFile,
  isSupportedImageFile,
  InspectionResult,
  MAX_CLIENT_PAGES,
  MAX_CLIENT_SIZE_BYTES
} from '../services/clientPdfEngine';
import { isWebMode } from '../services/environment';
import { DesktopUpsellModal } from './DesktopUpsellModal';
import { ThemeToggleButton } from './ThemeToggleButton';
import { InteractiveDemoModal } from './InteractiveDemoModal';

interface LandingHubProps {
  onSelectMode: (mode: WorkspaceMode) => void;
  onOpenPdf: (pdfPath: string) => void;
  onOpenConverterWithFiles: (files: string[]) => void;
  onOpenMergerWithFiles: (files: string[]) => void;
}

export const LandingHub: React.FC<LandingHubProps> = ({
  onSelectMode,
  onOpenPdf,
}) => {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isDragOver, setIsDragOver] = useState(false);
  const [isProcessingFiles, setIsProcessingFiles] = useState(false);
  const [isExecutingClientOp, setIsExecutingClientOp] = useState(false);
  const [stagedFiles, setStagedFiles] = useState<File[]>([]);
  const [inspectionResult, setInspectionResult] = useState<InspectionResult | null>(null);
  const [clientOpStatus, setClientOpStatus] = useState<string | null>(null);
  const [showUpsellModal, setShowUpsellModal] = useState<boolean>(false);
  const [showDemoModal, setShowDemoModal] = useState<boolean>(false);
  const [upsellConfig, setUpsellConfig] = useState<{
    title?: string;
    subtitle?: string;
    message?: string;
    reasons?: string[];
  }>({});

  const openRedactorUpsell = () => {
    setInspectionResult(null);
    setUpsellConfig({
      title: 'Masaüstü Sürümü Gereklidir',
      subtitle: 'KVKK & Adli Evrak Koruma Bildirimi',
      message:
        'Adli Belge Anonimleştirme (TCKN, isim, sicil no ve kurum bilgilerini kalıcı kazıma) motoru %100 yerel veri gizliliği ve güvenlik için Python masaüstü çekirdeği gerektirir.',
      reasons: [
        'Hassas hukuki evraklarınız buluta yüklenmeden yerel bilgisayarınızda taranır.',
        'Yapay zeka ve adli mühür sertifikası masaüstü çekirdeğiyle oluşturulur.'
      ]
    });
    setShowUpsellModal(true);
  };

  // Sürükle-bırak olayları
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDragOver(false);
  };

  // Dosyaları analiz et ve limit kontrolü yap
  const processFiles = async (files: File[]) => {
    if (!files || files.length === 0) return;
    setIsProcessingFiles(true);
    setClientOpStatus(null);

    try {
      const inspection = await inspectFiles(files);
      setInspectionResult(inspection);

      if (inspection.exceedsLimit) {
        setUpsellConfig({});
        setShowUpsellModal(true);
        setStagedFiles([]);
      } else {
        setStagedFiles(files);
      }
    } catch (err: unknown) {
      console.error('Evrak inceleme hatası:', err);
      toast({
        title: 'İnceleme Hatası',
        description: 'Dosyalar analiz edilirken beklenmeyen bir problem oluştu.',
        type: 'error',
      });
    } finally {
      setIsProcessingFiles(false);
      setIsDragOver(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const filesArray = Array.from(e.dataTransfer.files) as File[];
      await processFiles(filesArray);
    }
  };

  const handleSelectFilesClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const filesArray = Array.from(e.target.files) as File[];
      await processFiles(filesArray);
    }
    e.target.value = '';
  };

  const areAllPdfs = stagedFiles.length > 0 && stagedFiles.every(isPdfFile);
  const areAllImages = stagedFiles.length > 0 && stagedFiles.every(isSupportedImageFile);
  const hasPdfs = stagedFiles.some(isPdfFile);
  const hasImages = stagedFiles.some(isSupportedImageFile);

  const handleClientMerge = async () => {
    if (stagedFiles.length === 0) return;
    setIsExecutingClientOp(true);
    setClientOpStatus(null);

    try {
      const pdfFiles = stagedFiles.filter(isPdfFile);
      if (pdfFiles.length === 0) {
        throw new Error('Birleştirilecek geçerli PDF dosyası bulunamadı.');
      }

      const result = await mergePdfsClientSide(pdfFiles);
      downloadBlob(result.blob, result.filename);

      const statusMsg = 'İşlem tarayıcınızda yerel ortamda tamamlandı.';
      setClientOpStatus(statusMsg);
      toast({ title: 'İşlem Başarılı', description: statusMsg, type: 'success' });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Birleştirme işlemi tamamlanamadı.';
      toast({ title: 'Birleştirme Hatası', description: message, type: 'error' });
    } finally {
      setIsExecutingClientOp(false);
    }
  };

  const handleClientConvertImages = async () => {
    if (stagedFiles.length === 0) return;
    setIsExecutingClientOp(true);
    setClientOpStatus(null);

    try {
      const imageFiles = stagedFiles.filter(isSupportedImageFile);
      if (imageFiles.length === 0) {
        throw new Error('Dönüştürülecek geçerli görsel dosyası bulunamadı.');
      }

      const result = await convertImagesToPdfClientSide(imageFiles);
      downloadBlob(result.blob, result.filename);

      const statusMsg = 'İşlem tarayıcınızda yerel ortamda tamamlandı.';
      setClientOpStatus(statusMsg);
      toast({ title: 'İşlem Başarılı', description: statusMsg, type: 'success' });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Dönüştürme işlemi tamamlanamadı.';
      toast({ title: 'Dönüştürme Hatası', description: message, type: 'error' });
    } finally {
      setIsExecutingClientOp(false);
    }
  };

  const handleClearStaged = () => {
    setStagedFiles([]);
    setInspectionResult(null);
    setClientOpStatus(null);
  };

  const tools: Array<{
    index: string;
    title: string;
    description: string;
    icon: React.ReactNode;
    webTag?: string;
    onClick: () => void;
  }> = [
    {
      index: '01',
      title: 'Belge Anonimleştir',
      description: 'TCKN, isim ve kurum bilgilerini kalıcı olarak kazıyın.',
      icon: <ShieldCheck className="w-[18px] h-[18px]" />,
      webTag: isWebMode() ? 'Masaüstü' : undefined,
      onClick: () => (isWebMode() ? openRedactorUpsell() : onSelectMode('redactor')),
    },
    {
      index: '02',
      title: 'Belge & Tablo Dönüştür',
      description: "Word, Excel ve görselleri UYAP'a uygun PDF'e çevirin.",
      icon: <FileImage className="w-[18px] h-[18px]" />,
      webTag: isWebMode() ? 'Görsel / Ofis' : undefined,
      onClick: () => onSelectMode('converter'),
    },
    {
      index: '03',
      title: 'PDF Birleştir',
      description: 'Çoklu belgeleri sıralı ve yer imli tek PDF yapın.',
      icon: <Layers className="w-[18px] h-[18px]" />,
      webTag: isWebMode() ? "Web'de Aktif" : undefined,
      onClick: () => onSelectMode('merger'),
    },
    {
      index: '04',
      title: 'PDF Ayırıcı',
      description: 'Büyük dosyaları UYAP 9.8 MB sınırına göre bölün.',
      icon: <Scissors className="w-[18px] h-[18px]" />,
      webTag: isWebMode() ? 'Masaüstü' : undefined,
      onClick: () => (isWebMode() ? setShowUpsellModal(true) : onSelectMode('splitter')),
    },
  ];

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`w-full min-h-full flex flex-col bg-[#F6F4EF] text-[#1D2421] select-none transition-colors duration-150 ${
        isDragOver ? 'bg-[#EEEBE3]' : ''
      }`}
    >
      {/* Gizli Dosya Girişi */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,.png,.jpg,.jpeg,.udf,.msg,.eml,.docx,.xlsx"
        className="hidden"
        onChange={handleFileInputChange}
      />

      {/* =====================================================================
          ÜST ORMAN YEŞİLİ BANT (#18312B) + 1px TERRACOTTA UFUK ÇİZGİSİ
          ===================================================================== */}
      <header className="w-full bg-[#18312B] text-[#F6F4EF] border-b border-[#C4623D] relative shrink-0">
        <div className="max-w-5xl xl:max-w-6xl mx-auto px-5 sm:px-8 md:px-10 pt-5 pb-20 sm:pb-24">
          {/* Üst Navigasyon Satırı */}
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="flex items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-[6px] bg-[#11241F] border border-[#F6F4EF]/15 text-[#F6F4EF] flex items-center justify-center font-extrabold text-lg tracking-tight shrink-0">
                P<span className="text-[#C4623D]">.</span>
              </div>
              <div className="flex flex-col">
                <span className="text-base sm:text-lg font-extrabold tracking-tight text-[#F6F4EF] leading-none">
                  PARALEGAL<span className="text-[#C4623D]">.</span>
                </span>
                <span className="text-[11px] text-[#F6F4EF]/65 font-normal mt-0.5 leading-none">
                  Avukatlar için.
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5">
              {isWebMode() && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowDemoModal(true)}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[6px] bg-transparent hover:bg-[#F6F4EF]/10 text-[#F6F4EF]/90 border border-[#F6F4EF]/20 text-xs font-medium transition-colors cursor-pointer"
                    title="Örnek bir Tensip Zaptı üzerinde KVKK anonimleştirme demosunu inceleyin"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[#F6F4EF]/80" />
                    <span className="hidden md:inline">Canlı Demo</span>
                  </button>
                  <a
                    href={(import.meta as any).env?.VITE_DESKTOP_DOWNLOAD_URL || '/downloads/Paralegal_Setup.exe'}
                    download="Paralegal_Setup.exe"
                    className="inline-flex items-center gap-1.5 h-8 px-3 sm:px-3.5 rounded-[6px] bg-[#F6F4EF] hover:bg-[#FFFFFF] text-[#18312B] text-xs font-semibold transition-colors tracking-tight"
                    title="Sınırsız yerel işlem için Windows masaüstü kurulumunu indirin"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden sm:inline">Masaüstü Sürümü (.exe)</span>
                    <span className="sm:hidden">İndir</span>
                  </a>
                </>
              )}

              <div className="inline-flex items-center gap-2 h-8 px-3 rounded-[6px] bg-[#11241F]/80 border border-[#F6F4EF]/15 text-[11px] font-medium text-[#F6F4EF]/90">
                <Shield className="w-3.5 h-3.5 text-[#F6F4EF]/75 shrink-0" />
                <span className="hidden sm:inline">Çevrimdışı Güvenlik</span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
              </div>

              <ThemeToggleButton variant="onDark" />
            </div>
          </motion.div>

          {/* Ana Başlık */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, delay: 0.04 }}
            className="mt-10 sm:mt-12 max-w-2xl"
          >
            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-[#F6F4EF] leading-[1.15]">
              Yerel Hukuk ve Evrak İstasyonu
            </h1>
            <p className="mt-2.5 text-sm sm:text-[15px] text-[#F6F4EF]/72 font-normal leading-relaxed">
              Belgeleriniz bilgisayarınızdan çıkmadan analiz edilir, dönüştürülür ve kalıcı olarak anonimleştirilir.
            </p>
          </motion.div>
        </div>
      </header>

      {/* =====================================================================
          ANA ÇALIŞMA ALANI (#F6F4EF) — UFUK ÇİZGİSİNE OTURAN DROPZONE
          ===================================================================== */}
      <main className="flex-1 w-full max-w-5xl xl:max-w-6xl mx-auto px-5 sm:px-8 md:px-10 pb-8 flex flex-col">
        {/* UFUK ÇİZGİSİNE OTURAN BEYAZ DROPZONE KARTI */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.08 }}
          onClick={handleSelectFilesClick}
          className={`-mt-12 sm:-mt-14 relative z-10 w-full bg-[#FFFFFF] rounded-[8px] border transition-all duration-150 cursor-pointer horizon-shadow p-5 sm:p-6 ${
            isDragOver
              ? 'border-[#C4623D] ring-2 ring-[#C4623D]/20'
              : 'border-[rgba(24,49,43,0.12)] hover:border-[rgba(24,49,43,0.28)]'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-11 h-11 rounded-[8px] bg-[#F6F4EF] border border-[rgba(24,49,43,0.10)] flex items-center justify-center text-[#18312B] shrink-0">
                <UploadCloud className="w-5 h-5 stroke-[1.75]" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-[#1D2421] tracking-tight truncate">
                  {isProcessingFiles
                    ? 'Dosyalar Analiz Ediliyor...'
                    : isDragOver
                    ? 'Dosyaları Buraya Bırakın'
                    : 'Dosyaları Buraya Bırakın veya Seçin'}
                </h2>
                <p className="text-xs sm:text-[13px] text-[#555B56] mt-0.5">
                  Otomatik tür algılama · %100 yerel işleme
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleSelectFilesClick();
              }}
              className="btn-primary-court h-10 px-5 text-xs font-semibold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              <span>Dosya Seç</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="mt-4 pt-4 border-t border-[rgba(24,49,43,0.08)] flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#555B56]/70 mr-1.5">
              Desteklenen:
            </span>
            {['PDF', 'DOCX', 'XLSX', 'TIFF', 'MSG', 'GÖRSEL'].map((ext) => (
              <span key={ext} className="kbd-cap">
                {ext}
              </span>
            ))}
          </div>
        </motion.div>

        {/* SINIRLAR DAHİLİNDEKİ DOSYALAR İÇİN TARAYICI İÇİ EYLEM PANELİ */}
        <AnimatePresence>
          {stagedFiles.length > 0 && (
            <motion.div
              initial={{ opacity: 0, scale: 0.99, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.99, y: -6 }}
              transition={{ duration: 0.18 }}
              className="mt-5 w-full bg-[#FFFFFF] rounded-[8px] border border-[rgba(24,49,43,0.16)] brutal-shadow p-5 flex flex-col gap-4"
            >
              <div className="flex items-center justify-between border-b border-[rgba(24,49,43,0.08)] pb-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-[6px] bg-[#18312B] text-[#F6F4EF] flex items-center justify-center font-mono font-semibold text-xs">
                    {stagedFiles.length}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#1D2421]">
                      {areAllPdfs
                        ? stagedFiles.length === 1
                          ? 'PDF Belgesi İşleme Hazır'
                          : 'Birleştirilmeye Hazır PDF Evrakları'
                        : areAllImages
                        ? "UYAP PDF'e Dönüştürülecek Görseller"
                        : 'Adli Evraklar İşleme Hazır'}
                    </h3>
                    <p className="text-[11px] text-[#555B56] font-mono">
                      {stagedFiles.length} dosya
                      {inspectionResult && ` · ${inspectionResult.totalPages} sayfa`}
                      {inspectionResult && ` · ${formatBytes(inspectionResult.totalSizeBytes)}`}
                      {' · '}
                      <span className="text-emerald-700 font-medium">
                        &lt;{MAX_CLIENT_PAGES} sayfa / &lt;{formatBytes(MAX_CLIENT_SIZE_BYTES)}
                      </span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleClearStaged();
                  }}
                  className="p-1.5 rounded-[6px] hover:bg-[#F6F4EF] text-[#555B56] hover:text-[#1D2421] transition-colors cursor-pointer"
                  title="Listeyi Temizle"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {clientOpStatus && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-emerald-50/70 border border-emerald-200 rounded-[6px] p-3 flex items-center justify-between text-xs font-medium text-emerald-950"
                >
                  <div className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>{clientOpStatus}</span>
                  </div>
                  <span className="text-[10px] text-emerald-700 uppercase tracking-wider font-mono">
                    UYAP UYUMLU
                  </span>
                </motion.div>
              )}

              <div className="flex flex-col sm:flex-row items-center gap-3">
                {(areAllPdfs || hasPdfs) && (
                  <button
                    type="button"
                    disabled={isExecutingClientOp}
                    onClick={handleClientMerge}
                    className="btn-primary-court w-full sm:flex-1 h-10 px-4 font-semibold text-xs flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <Layers className="w-4 h-4 text-[#F6F4EF]/85" />
                    <span>
                      {isExecutingClientOp
                        ? 'Birleştiriliyor...'
                        : 'Tarayıcıda Birleştir ve İndir'}
                    </span>
                  </button>
                )}

                {(areAllImages || hasImages) && (
                  <button
                    type="button"
                    disabled={isExecutingClientOp}
                    onClick={handleClientConvertImages}
                    className="btn-primary-court w-full sm:flex-1 h-10 px-4 font-semibold text-xs flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <FileImage className="w-4 h-4 text-[#F6F4EF]/85" />
                    <span>
                      {isExecutingClientOp
                        ? 'Dönüştürülüyor...'
                        : "UYAP PDF'e Dönüştür ve İndir"}
                    </span>
                  </button>
                )}

                {areAllPdfs && stagedFiles.length === 1 && (
                  <button
                    type="button"
                    disabled={isExecutingClientOp}
                    onClick={async () => {
                      if (isWebMode()) {
                        openRedactorUpsell();
                        return;
                      }
                      try {
                        const path = await api.uploadFile(stagedFiles[0]);
                        if (path) onOpenPdf(path);
                      } catch {
                        handleClientMerge();
                      }
                    }}
                    className="btn-chancery bg-[#FFFFFF] text-[#1D2421] w-full sm:flex-1 h-10 px-4 font-semibold text-xs flex items-center justify-center gap-2 hover:bg-[#F6F4EF]"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#18312B]" />
                    <span>Redaktörde Aç (TCKN Kazı)</span>
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ÇALIŞMA ARAÇLARI (4 TEMİZ KART) */}
        <section className="mt-8 sm:mt-10">
          <div className="flex items-center gap-3 mb-4">
            <span className="font-mono text-[11px] font-medium text-[#555B56] uppercase tracking-[0.12em] shrink-0">
              Çalışma Araçları
            </span>
            <div className="flex-1 h-[1px] bg-[rgba(24,49,43,0.10)]" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 w-full">
            {tools.map((tool) => (
              <div
                key={tool.index}
                role="button"
                tabIndex={0}
                onClick={tool.onClick}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    tool.onClick();
                  }
                }}
                className="brutal-card-interactive p-5 flex flex-col justify-between min-h-[168px] group relative overflow-hidden"
              >
                {/* İnce terracotta hover çizgisi */}
                <span className="absolute top-0 left-0 right-0 h-[2px] bg-[#C4623D] scale-x-0 group-hover:scale-x-100 transition-transform duration-200 origin-left" />

                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-9 h-9 rounded-[6px] bg-[#F6F4EF] border border-[rgba(24,49,43,0.10)] flex items-center justify-center text-[#18312B] group-hover:bg-[#18312B] group-hover:text-[#F6F4EF] transition-colors shrink-0">
                      {tool.icon}
                    </div>
                    <div className="flex items-center gap-2">
                      {tool.webTag && (
                        <span className="text-[10px] font-mono text-[#555B56] bg-[#F6F4EF] border border-[rgba(24,49,43,0.10)] rounded-[4px] px-1.5 py-0.5 leading-none">
                          {tool.webTag}
                        </span>
                      )}
                      <span className="font-mono text-[11px] font-medium text-[#555B56]/75">
                        {tool.index}
                      </span>
                    </div>
                  </div>

                  <h3 className="text-[15px] font-bold text-[#1D2421] mb-1.5 group-hover:text-[#18312B] transition-colors leading-snug">
                    {tool.title}
                  </h3>
                  <p className="text-xs text-[#555B56] leading-relaxed">
                    {tool.description}
                  </p>
                </div>

                <div className="mt-5 flex items-center text-xs font-semibold text-[#18312B] gap-1.5">
                  <span>Aç</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-1 text-[#C4623D]" />
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* ALT BİLGİ */}
      <footer className="w-full border-t border-[rgba(24,49,43,0.10)] bg-[#F6F4EF] shrink-0">
        <div className="max-w-5xl xl:max-w-6xl mx-auto px-5 sm:px-8 md:px-10 py-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="text-[11px] sm:text-xs text-[#555B56] text-center sm:text-left select-none flex items-center gap-2">
            <Shield className="w-3.5 h-3.5 text-[#18312B] shrink-0" />
            <span>Tüm işlemler yerel ortamda yürütülür; sunucuya hiçbir veri veya dosya aktarılmaz.</span>
          </p>
          <a
            href="https://github.com/bertugaksen/paralegal"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] font-semibold text-[#18312B] hover:text-[#C4623D] transition-colors shrink-0"
          >
            Açık Kaynak Denetim (GitHub)
          </a>
        </div>
      </footer>

      {/* İnteraktif KVKK Demosu */}
      <InteractiveDemoModal
        isOpen={showDemoModal}
        onClose={() => setShowDemoModal(false)}
      />

      {/* Tarayıcı Sınırını Aşan Durumlar İçin Masaüstü Yükseltme Modalı */}
      <DesktopUpsellModal
        isOpen={showUpsellModal}
        onClose={() => {
          setShowUpsellModal(false);
          setUpsellConfig({});
        }}
        inspection={inspectionResult}
        title={upsellConfig.title}
        subtitle={upsellConfig.subtitle}
        customMessage={upsellConfig.message}
        customReasons={upsellConfig.reasons}
      />
    </div>
  );
};
