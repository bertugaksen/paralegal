import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, ShieldCheck, Stamp, Download, Eye, EyeOff } from 'lucide-react';

interface InteractiveDemoModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const InteractiveDemoModal: React.FC<InteractiveDemoModalProps> = ({ isOpen, onClose }) => {
  const [maskTckn, setMaskTckn] = useState(true);
  const [maskNames, setMaskNames] = useState(true);
  const [maskIban, setMaskIban] = useState(true);
  const [maskAddress, setMaskAddress] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const RedactSpan: React.FC<{ masked: boolean; text: string; tag: string }> = ({ masked, text, tag }) =>
    masked ? (
      <span
        className="inline-block bg-[#1D2421] text-[#1D2421] px-1 mx-0.5 select-none border border-[#1D2421]"
        title={`KVKK Kalıcı Kazıma: ${tag}`}
      >
        {text}
      </span>
    ) : (
      <span className="inline-block bg-amber-100 text-[#1D2421] px-1 mx-0.5 border border-amber-500 font-semibold">
        {text}
      </span>
    );

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 bg-[#1D2421]/60 backdrop-blur-xs flex items-center justify-center p-4"
        onClick={onClose}
      >
        <motion.div
          role="dialog"
          aria-modal="true"
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 10 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-2xl bg-[#FFFFFF] border border-[rgba(24,49,43,0.16)] brutal-shadow overflow-hidden flex flex-col max-h-[90vh]"
        >
          <div className="bg-[#18312B] text-white px-5 py-3.5 flex items-center justify-between border-b border-[rgba(24,49,43,0.12)]">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-[#C4623D]" />
              <div>
                <h2 className="text-xs sm:text-sm font-black uppercase tracking-tight">
                  İnteraktif KVKK Anonimleştirme Önizlemesi
                </h2>
                <p className="text-[10px] text-white/75">
                  Örnek Asliye Hukuk Mahkemesi Tensip Zaptı (Tamamen tarayıcı içi simülasyon)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1 hover:bg-white/15 transition-colors cursor-pointer"
              aria-label="Demoyu Kapat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 overflow-y-auto space-y-4">
            {/* Kategori Kontrol Çubuğu */}
            <div className="flex flex-wrap items-center gap-2 p-2.5 bg-[#F6F4EF] border border-[#1D2421]">
              <span className="text-[11px] font-black uppercase text-[#1D2421] mr-1">
                Katmanlar:
              </span>
              {[
                { label: 'TCKN', active: maskTckn, toggle: () => setMaskTckn((v) => !v) },
                { label: 'Taraf Adı', active: maskNames, toggle: () => setMaskNames((v) => !v) },
                { label: 'IBAN', active: maskIban, toggle: () => setMaskIban((v) => !v) },
                { label: 'Adres', active: maskAddress, toggle: () => setMaskAddress((v) => !v) },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.toggle}
                  className={`px-2.5 py-1 text-[11px] font-bold border border-[#1D2421] flex items-center gap-1 cursor-pointer transition-colors ${
                    item.active ? 'bg-[#1D2421] text-white' : 'bg-white text-[#1D2421]'
                  }`}
                >
                  {item.active ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>

            {/* Simüle Edilmiş Adli Evrak */}
            <div className="p-5 bg-[#F6F4EF] border border-[rgba(24,49,43,0.16)] font-serif text-xs sm:text-[13px] leading-relaxed text-[#1D2421] space-y-2.5">
              <div className="text-center font-bold uppercase tracking-wide border-b border-[#1D2421]/20 pb-2">
                T.C. ANKARA 12. ASLİYE HUKUK MAHKEMESİ — TENSİP ZAPTI
              </div>
              <p>
                <strong>ESAS NO:</strong> 2026/418 Esas
              </p>
              <p>
                <strong>DAVACI:</strong>{' '}
                <RedactSpan masked={maskNames} text="AHMET YILMAZ" tag="TARAF_ISMI" /> (T.C. Kimlik No:{' '}
                <RedactSpan masked={maskTckn} text="12345678950" tag="TCKN" />)
              </p>
              <p>
                <strong>ADRES:</strong>{' '}
                <RedactSpan masked={maskAddress} text="Çankaya Mah. Atatürk Bulvarı No: 48/6 Ankara" tag="ADRES" />
              </p>
              <p>
                <strong>VEKİLİ:</strong> Av.{' '}
                <RedactSpan masked={maskNames} text="SELİN ARSLAN" tag="TARAF_ISMI" />
              </p>
              <p className="pt-1">
                Dava dilekçesinde belirtilen{' '}
                <RedactSpan masked={maskIban} text="TR33 0006 1005 1978 6457 8413 26" tag="IBAN" /> numaralı hesaba
                ilişkin banka dekontlarının celbine, taraf teşkili sağlanmak üzere tensiben karar verildi.
              </p>
              <div className="pt-2 border-t border-[#1D2421]/20 flex items-center justify-between text-[11px] font-sans text-[#18312B] font-bold">
                <span className="flex items-center gap-1.5">
                  <Stamp className="w-3.5 h-3.5" />
                  <span>Masaüstü Sürümünde PyMuPDF ile İkili (Binary) Glif & Piksel Kazıma Uygulanır</span>
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <a
                href="/downloads/Paralegal_Setup.exe"
                download="Paralegal_Setup.exe"
                className="btn-primary-court flex-1 py-3 px-4 font-bold text-xs flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4 text-[#C4623D]" />
                <span>Gerçek Evraklar İçin Masaüstü Sürümünü İndir (.exe)</span>
              </a>
              <button
                type="button"
                onClick={onClose}
                className="btn-chancery py-3 px-5 font-bold text-xs text-[#1D2421] bg-white hover:bg-[#EEEBE3]"
              >
                Kapat
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
