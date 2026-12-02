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
        className="inline-block bg-[#121316] text-[#121316] px-1 mx-0.5 select-none border border-[#121316]"
        title={`KVKK Kalıcı Kazıma: ${tag}`}
      >
        {text}
      </span>
    ) : (
      <span className="inline-block bg-amber-100 text-[#121316] px-1 mx-0.5 border border-amber-500 font-semibold">
        {text}
      </span>
    );

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 bg-[#16171A]/60 backdrop-blur-xs flex items-center justify-center p-4"
        onClick={onClose}
      >
        <motion.div
          role="dialog"
          aria-modal="true"
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 10 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-2xl bg-[#FFFFFF] border-2 border-[#16171A] brutal-shadow overflow-hidden flex flex-col max-h-[90vh]"
        >
          <div className="bg-[#0E254A] text-white px-5 py-3.5 flex items-center justify-between border-b-2 border-[#16171A]">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-[#D4AF37]" />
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
            <div className="flex flex-wrap items-center gap-2 p-2.5 bg-[#F4EFEA] border border-[#16171A]">
              <span className="text-[11px] font-black uppercase text-[#121316] mr-1">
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
                  className={`px-2.5 py-1 text-[11px] font-bold border border-[#16171A] flex items-center gap-1 cursor-pointer transition-colors ${
                    item.active ? 'bg-[#121316] text-white' : 'bg-white text-[#121316]'
                  }`}
                >
                  {item.active ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>

            {/* Simüle Edilmiş Adli Evrak */}
            <div className="p-5 bg-[#FBFBFA] border-2 border-[#16171A] font-serif text-xs sm:text-[13px] leading-relaxed text-[#121316] space-y-2.5">
              <div className="text-center font-bold uppercase tracking-wide border-b border-[#16171A]/20 pb-2">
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
              <div className="pt-2 border-t border-[#16171A]/20 flex items-center justify-between text-[11px] font-sans text-[#0E254A] font-bold">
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
                <Download className="w-4 h-4 text-[#D4AF37]" />
                <span>Gerçek Evraklar İçin Masaüstü Sürümünü İndir (.exe)</span>
              </a>
              <button
                type="button"
                onClick={onClose}
                className="btn-chancery py-3 px-5 font-bold text-xs text-[#16171A] bg-white hover:bg-[#F3EFEA]"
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
