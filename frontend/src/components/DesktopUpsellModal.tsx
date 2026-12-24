import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Download,
  X,
  AlertOctagon,
  HardDrive,
  ShieldCheck,
  FileText
} from 'lucide-react';
import { InspectionResult, formatBytes, MAX_CLIENT_PAGES, MAX_CLIENT_SIZE_BYTES } from '../services/clientPdfEngine';

export interface DesktopUpsellModalProps {
  isOpen: boolean;
  onClose: () => void;
  inspection?: InspectionResult | null;
  title?: string;
  subtitle?: string;
  customMessage?: string;
  customReasons?: string[];
}

export const DesktopUpsellModal: React.FC<DesktopUpsellModalProps> = ({
  isOpen,
  onClose,
  inspection = null,
  title = 'Masaüstü Sürümü Gereklidir',
  subtitle = 'Adli Evrak Koruma Bildirimi',
  customMessage,
  customReasons,
}) => {
  // ESC tuşuna basıldığında modalı kapat
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const exceedsPages = inspection ? inspection.totalPages > MAX_CLIENT_PAGES : false;
  const exceedsSize = inspection ? inspection.totalSizeBytes > MAX_CLIENT_SIZE_BYTES : false;
  const reasonsList = customReasons || (inspection ? inspection.reasons : []);

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#1D2421]/70 backdrop-blur-xs select-none"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="upsell-modal-title"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="relative w-full max-w-xl bg-[#FFFFFF] border border-[rgba(24,49,43,0.16)] brutal-shadow-lg p-6 sm:p-8 flex flex-col gap-6 text-[#1D2421] overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Üst Bar: Başlık, Mühür Rozeti ve Kapat */}
          <div className="flex items-start justify-between border-b border-[rgba(24,49,43,0.12)] pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-[#18312B] text-white flex items-center justify-center border border-[#1D2421] brutal-shadow-sm shrink-0">
                <AlertOctagon className="w-5 h-5 text-[#C4623D]" />
              </div>
              <div>
                <span className="text-[10px] font-black tracking-widest uppercase text-[#555B56]">
                  {subtitle}
                </span>
                <h2
                  id="upsell-modal-title"
                  className="text-lg sm:text-xl font-black text-[#1D2421] tracking-tight leading-snug"
                >
                  {title}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#555B56] hover:text-[#1D2421] hover:bg-[#EEEBE3] border border-transparent hover:border-[#1D2421] transition-colors"
              title="Kapat"
              aria-label="Kapat"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Gerekçe ve Hacim Analiz Kutusu */}
          <div className="bg-[#EEEBE3] border-l-4 border-[#18312B] p-4 flex flex-col gap-2.5">
            <p className="text-xs font-bold text-[#1D2421] leading-relaxed">
              {customMessage || 'Bu işlem tarayıcı bellek koruma sınırını (10 sayfa / 10 MB) aşmaktadır.'}
            </p>

            {reasonsList.length > 0 && (
              <ul className="text-xs text-[#555B56] space-y-1.5 list-disc list-inside">
                {reasonsList.map((reason, index) => (
                  <li key={index} className="leading-relaxed">
                    {reason}
                  </li>
                ))}
              </ul>
            )}

            {/* Sayısal Göstergeler */}
            {inspection && (
              <div className="grid grid-cols-2 gap-3 mt-2 pt-2.5 border-t border-[rgba(24,49,43,0.1)]">
                <div className="flex flex-col">
                  <span className="text-[10px] font-bold text-[#555B56] uppercase tracking-wider">
                    Tespit Edilen Sayfa
                  </span>
                  <span
                    className={`text-sm font-black font-mono ${
                      exceedsPages ? 'text-[#C4623D]' : 'text-[#1D2421]'
                    }`}
                  >
                    {inspection.totalPages} Sayfa{' '}
                    <span className="text-[11px] font-normal text-[#555B56]">
                      (Tarayıcı Üst Sınırı: {MAX_CLIENT_PAGES})
                    </span>
                  </span>
                </div>

                <div className="flex flex-col">
                  <span className="text-[10px] font-bold text-[#555B56] uppercase tracking-wider">
                    Toplam Dosya Boyutu
                  </span>
                  <span
                    className={`text-sm font-black font-mono ${
                      exceedsSize ? 'text-[#C4623D]' : 'text-[#1D2421]'
                    }`}
                  >
                    {formatBytes(inspection.totalSizeBytes)}{' '}
                    <span className="text-[11px] font-normal text-[#555B56]">
                      (Tarayıcı Üst Sınırı: {formatBytes(MAX_CLIENT_SIZE_BYTES)})
                    </span>
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Masaüstü Sürümü Avantajları (Hukuk Büroları İçin Kesintisiz İşlem) */}
          <div className="flex flex-col gap-2.5">
            <span className="text-[11px] font-black text-[#555B56] uppercase tracking-wider">
              Paralegal Masaüstü ile Sınırsız Çalışın
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="p-2.5 bg-[#FFFFFF] border border-[rgba(24,49,43,0.15)] flex flex-col gap-1">
                <div className="flex items-center gap-1.5 text-[#18312B]">
                  <HardDrive className="w-3.5 h-3.5 shrink-0" />
                  <span className="text-xs font-bold">Yüksek Kapasite</span>
                </div>
                <p className="text-[11px] text-[#555B56] leading-snug">
                  Büyük dava dosyalarını (yüzlerce sayfa) tarayıcı bellek sınırına takılmadan yerel olarak işleyin.
                </p>
              </div>

              <div className="p-2.5 bg-[#FFFFFF] border border-[rgba(24,49,43,0.15)] flex flex-col gap-1">
                <div className="flex items-center gap-1.5 text-[#18312B]">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span className="text-xs font-bold">%100 Yerel İcra</span>
                </div>
                <p className="text-[11px] text-[#555B56] leading-snug">
                  Dosyalarınız bilgisayarınızda kalır; ağ bağlantısı veya sunucu gerekmez.
                </p>
              </div>

              <div className="p-2.5 bg-[#FFFFFF] border border-[rgba(24,49,43,0.15)] flex flex-col gap-1">
                <div className="flex items-center gap-1.5 text-[#18312B]">
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                  <span className="text-xs font-bold">Geniş Format</span>
                </div>
                <p className="text-[11px] text-[#555B56] leading-snug">
                  Outlook (.msg, .eml), Word, Excel ve TIFF belgelerini doğrudan dönüştürün.
                </p>
              </div>
            </div>
          </div>

          {/* Aksiyon Butonları */}
          <div className="flex flex-col gap-2.5 pt-2 border-t border-[rgba(24,49,43,0.12)]">
            <a
              href={(import.meta as any).env?.VITE_DESKTOP_DOWNLOAD_URL || '/downloads/Paralegal_Setup.exe'}
              download="Paralegal_Setup.exe"
              className="btn-primary-court w-full py-3.5 px-5 font-bold text-xs sm:text-sm tracking-wide flex items-center justify-center gap-2.5 text-center brutal-shadow hover:translate-x-[-1px] hover:translate-y-[-1px] transition-all"
            >
              <Download className="w-4 h-4 text-[#C4623D] shrink-0" />
              <span>Windows Masaüstü Sürümünü İndir (Setup.exe)</span>
            </a>

            <div className="p-2.5 bg-[#EEEBE3] border border-[rgba(24,49,43,0.15)] text-[11px] text-[#555B56] leading-snug">
              <span className="font-bold text-[#1D2421] block mb-0.5">
                Platform ve İmza Bilgisi:
              </span>
              <span>
                Masaüstü kurulum paketi şu an yalnızca Windows (64-bit) içindir ve kod imzalama sertifikasıyla henüz imzalanmamıştır. Kurulum dosyasını yalnızca resmi GitHub Releases sayfasından indirin.
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="btn-chancery w-full py-2.5 px-4 font-bold text-xs tracking-wider uppercase text-[#1D2421] bg-[#FFFFFF] hover:bg-[#EEEBE3] text-center"
            >
              Kapat
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
