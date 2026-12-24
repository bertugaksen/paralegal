import React, { useState } from 'react';
import { Shield, Check, X, FileText, AlertTriangle, Stamp, Lock } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { PDFMeta, RedactionItem } from '../../../types';
import { getCategoryLabel } from '../hooks/useRedactorState';

interface SealingModalProps {
  isOpen: boolean;
  onClose: () => void;
  pdfMeta: PDFMeta | null;
  redactions: RedactionItem[];
  onConfirmSeal: (attachCertificate: boolean) => void;
  isSaving: boolean;
}

export const SealingModal: React.FC<SealingModalProps> = ({
  isOpen,
  onClose,
  pdfMeta,
  redactions,
  onConfirmSeal,
  isSaving,
}) => {
  const [attachCertificate, setAttachCertificate] = useState(true);

  if (!isOpen || !pdfMeta) return null;

  const approvedItems = redactions.filter((r) => r.approved);

  // Kategori dökümü
  const categoryCounts: Record<string, number> = {};
  for (const item of approvedItems) {
    const cat = getCategoryLabel(item.category || 'MANUEL');
    categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
  }

  const protocolId = `PL-${new Date().getFullYear()}/${Math.floor(10000 + Math.random() * 90000)}`;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1D2421]/50 backdrop-blur-xs flex items-center justify-center p-4 select-none"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        transition={{ duration: 0.2 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-[#FFFFFF] border border-[rgba(24,49,43,0.16)] brutal-shadow flex flex-col overflow-hidden"
      >
        {/* Protokol Başlığı */}
        <div className="bg-[#18312B] text-white px-5 py-3.5 flex items-center justify-between border-b border-[#1D2421]">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 bg-[#C4623D] text-white flex items-center justify-center font-bold text-xs rounded-none border border-white/30">
              <Stamp className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-xs sm:text-sm font-black tracking-tight uppercase">
                Adli Mühürleme & Tasdik Protokolü
              </h2>
              <p className="text-[10px] text-white/70 font-mono">
                Tutanak No: {protocolId}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 hover:bg-white/10 text-white/80 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tutanak Detay Gövdesi */}
        <div className="p-5 space-y-4 bg-[#F6F4EF]">
          {/* Belge Özeti */}
          <div className="p-3 bg-white border border-[rgba(24,49,43,0.12)] space-y-1.5 text-xs font-mono">
            <div className="flex justify-between">
              <span className="text-[#555B56]">Belge Adı:</span>
              <span className="font-bold text-[#1D2421] max-w-[280px] truncate" title={pdfMeta.filename}>
                {pdfMeta.filename}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#555B56]">Toplam Sayfa:</span>
              <span className="font-bold text-[#1D2421]">{pdfMeta.total_pages} Sayfa</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#555B56]">Kalıcı İmha Kalemi:</span>
              <span className="font-bold text-[#C4623D]">{approvedItems.length} Varlık</span>
            </div>
          </div>

          {/* İmha Edilecek Kategori Dökümü */}
          <div>
            <span className="text-[11px] font-bold text-[#555B56] uppercase block mb-1.5">
              İmha Edilecek Veri Dökümü:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(categoryCounts).map(([cat, count]) => (
                <span
                  key={cat}
                  className="px-2 py-0.5 bg-white border border-[#1D2421] text-[11px] font-mono font-bold text-[#1D2421] flex items-center gap-1"
                >
                  <span>{cat}:</span>
                  <span className="text-[#18312B] font-black">{count}</span>
                </span>
              ))}
            </div>
          </div>

          {/* Adli Güvenlik Taahhüdü */}
          <div className="p-3 bg-[#EEEBE3] border-l-3 border-[#18312B] text-[11px] text-[#1D2421] space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-[#18312B]">
              <Lock className="w-3.5 h-3.5" />
              <span>Kalıcı Metin ve Ek Alan Temizliği</span>
            </div>
            <p className="text-[10px] text-[#555B56] leading-relaxed">
              Bu işlem seçili alanlardaki metni ve alt görsel piksellerini dosyadan kaldırır; ayrıca yorum, form alanı, yer imi, ek dosya, üstveri ve XMP bilgilerini temizler. Kayıt sonrasında otomatik kontrol sonucu ekranda gösterilir.
            </p>
          </div>

          {/* Sade İşlem Özeti Sayfası Seçeneği */}
          <label className="flex items-start gap-2.5 p-3 bg-white border border-[rgba(24,49,43,0.15)] cursor-pointer hover:border-[#18312B] transition-colors">
            <input
              type="checkbox"
              checked={attachCertificate}
              onChange={(e) => setAttachCertificate(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#18312B] cursor-pointer"
            />
            <div className="text-xs">
              <span className="font-bold text-[#1D2421] block">
                Belgenin Sonuna "İşlem Özeti" Sayfası Ekle
              </span>
              <span className="text-[10px] text-[#555B56] block mt-0.5">
                İşlem tarihi, kaynak dosya SHA-256 özeti, kapatılan alan sayısı ve otomatik kontrol sonucunu içerir. Kaynak dosya adı eklenmez.
              </span>
            </div>
          </label>
        </div>

        {/* Aksiyon Barı */}
        <div className="p-4 bg-white border-t border-[rgba(24,49,43,0.12)] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="px-4 py-2 border border-[#1D2421] bg-white text-xs font-bold text-[#1D2421] hover:bg-[#EEEBE3] transition-colors cursor-pointer"
          >
            İptal
          </button>

          <button
            type="button"
            disabled={isSaving || approvedItems.length === 0}
            onClick={() => onConfirmSeal(attachCertificate)}
            className="btn-seal px-5 py-2 text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Stamp className="w-4 h-4" />
            <span>{isSaving ? 'Kaydediliyor...' : 'Anonimleştir ve Kaydet'}</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
};
