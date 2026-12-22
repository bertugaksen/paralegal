import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { FileCheck2, ExternalLink, Check, Shield, AlertTriangle, Scissors } from 'lucide-react';
import { api } from '../../../api';
import { isWebMode } from '../../../services/environment';
import { SplitPlan } from '../../../types';

export interface MergedResultInfo {
  output_path: string;
  total_pages: number;
  file_count: number;
  size_formatted: string;
  under_uyap_limit?: boolean;
  uyap_limit_formatted?: string;
  compression_tier?: string;
  split_plan?: SplitPlan | null;
}

interface MergerSuccessModalProps {
  mergedResult: MergedResultInfo | null;
  onClose: () => void;
  onOpenInRedactor?: (path: string) => void;
  onOpenSplitModal?: () => void;
  onRequireDesktop: () => void;
  onErrorToast: (title: string, description: string) => void;
}

export const MergerSuccessModal: React.FC<MergerSuccessModalProps> = ({
  mergedResult,
  onClose,
  onOpenInRedactor,
  onOpenSplitModal,
  onRequireDesktop,
  onErrorToast,
}) => {
  const exceedsUyap = mergedResult?.under_uyap_limit === false;

  return (
    <AnimatePresence>
      {mergedResult && (
        <div className="fixed inset-0 z-50 bg-[#1D2421]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            className="w-full max-w-lg bg-[#FFFFFF] border border-[rgba(24,49,43,0.16)] brutal-shadow p-6 sm:p-8"
          >
            <div
              className={`w-12 h-12 border-2 flex items-center justify-center mb-4 ${
                exceedsUyap
                  ? 'bg-amber-100 border-amber-600 text-amber-800'
                  : 'bg-emerald-100 border-emerald-600 text-emerald-700'
              }`}
            >
              {exceedsUyap ? <AlertTriangle className="w-6 h-6" /> : <FileCheck2 className="w-6 h-6" />}
            </div>

            <h3 className="text-xl font-black text-[#1D2421] mb-2 tracking-tight">
              {exceedsUyap
                ? 'Birleştirildi — UYAP Sınırı Aşıldı!'
                : 'Dava Dosyası Başarıyla Birleştirildi!'}
            </h3>

            <p className="text-xs text-[#555B56] mb-4 font-medium">
              {exceedsUyap
                ? `Dosya okunabilirlik alt sınırına kadar sıkıştırıldı ancak ${mergedResult.size_formatted} boyutunda kaldı (güvenli UYAP tavanı: ${mergedResult.uyap_limit_formatted || '9.8 MB'}). Belge bütünlüğünü koruyarak parçalara bölebilirsiniz.`
                : isWebMode()
                ? 'Tüm belgeler seçtiğiniz sırada tek bir PDF dosyasında birleştirildi.'
                : 'Tüm belgeler seçtiğiniz sırada, tıklanabilir yer imleriyle ve UYAP uyumlu formatta tek bir dosyada birleştirildi.'}
            </p>

            {exceedsUyap && (
              <div className="mb-4 p-3 bg-amber-50 border-2 border-amber-600 text-amber-900 text-xs font-bold flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Bu dosya bu hâliyle UYAP'a yüklenemez. Belge sınırlarını bozmadan bölme ekranını açın.
                </span>
              </div>
            )}

            <div className="p-3 bg-[#F6F4EF] border border-[#1D2421] mb-6 space-y-1.5 text-xs font-mono">
              <div className="flex justify-between">
                <span className="text-[#555B56]">Dosya Sayısı:</span>
                <span className="font-bold text-[#1D2421]">{mergedResult.file_count} adet PDF</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#555B56]">Toplam Sayfa:</span>
                <span className="font-bold text-[#1D2421]">{mergedResult.total_pages} sayfa</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#555B56]">Dosya Boyutu:</span>
                <span className={`font-bold ${exceedsUyap ? 'text-red-700' : 'text-emerald-800'}`}>
                  {mergedResult.size_formatted}
                  {exceedsUyap ? ` (> ${mergedResult.uyap_limit_formatted || '9.8 MB'})` : ''}
                </span>
              </div>
              <div
                className="pt-1.5 border-t border-[#1D2421]/10 text-[11px] truncate text-[#1D2421]"
                title={mergedResult.output_path}
              >
                {mergedResult.output_path}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              {exceedsUyap && onOpenSplitModal && !isWebMode() && (
                <button
                  type="button"
                  onClick={onOpenSplitModal}
                  className="brutal-btn flex-1 py-2.5 px-3 bg-[#18312B] text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#1D2421]"
                >
                  <Scissors className="w-3.5 h-3.5" />
                  <span>Belge Sınırlarından Böl</span>
                </button>
              )}

              {!isWebMode() ? (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await api.openDirectory(mergedResult.output_path);
                    } catch {
                      onErrorToast('Klasör Açılamadı', 'Dosya konumu açılamadı.');
                    }
                  }}
                  className="brutal-btn flex-1 py-2.5 px-3 bg-[#1D2421] text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#18312B]"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Klasörde Göster</span>
                </button>
              ) : (
                <div className="flex-1 py-2.5 px-3 bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold flex items-center justify-center gap-1.5">
                  <Check className="w-3.5 h-3.5" />
                  <span>İndirilenlere Kaydedildi</span>
                </div>
              )}

              {onOpenInRedactor && (
                <button
                  type="button"
                  onClick={() => {
                    if (isWebMode()) {
                      onRequireDesktop();
                      return;
                    }
                    const target = mergedResult.output_path;
                    onClose();
                    onOpenInRedactor(target);
                  }}
                  className="brutal-btn flex-1 py-2.5 px-3 bg-[#F6F4EF] text-[#1D2421] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#1D2421] hover:text-white"
                >
                  <Shield className="w-3.5 h-3.5 text-[#18312B]" />
                  <span>Bu Dosyayı Sansürle</span>
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="brutal-btn py-2.5 px-4 bg-[#F6F4EF] text-[#555B56] text-xs font-bold hover:bg-[#1D2421] hover:text-white"
              >
                Kapat
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
