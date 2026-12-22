import React from 'react';
import { Filter, Check, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { FilterSettings, PDFMeta } from '../../../types';

interface SidebarSettingsTabProps {
  pdfMeta: PDFMeta | null;
  filters: FilterSettings;
  isScanning: boolean;
  redactionColor: 'black' | 'white';
  setRedactionColor: (color: 'black' | 'white') => void;
  redactionOverlay: 'none' | 'redacted' | 'category';
  setRedactionOverlay: (overlay: 'none' | 'redacted' | 'category') => void;
  whitelist: string[];
  onToggleFilter: (key: keyof FilterSettings) => void;
  onSelectAllFilters: () => void;
  onDeselectAllFilters: () => void;
  onRescan: () => void;
  onSwitchToDataTab: () => void;
  onRemoveFromWhitelist: (word: string) => void;
}

export const SidebarSettingsTab: React.FC<SidebarSettingsTabProps> = ({
  pdfMeta,
  filters,
  isScanning,
  redactionColor,
  setRedactionColor,
  redactionOverlay,
  setRedactionOverlay,
  whitelist,
  onToggleFilter,
  onSelectAllFilters,
  onDeselectAllFilters,
  onRescan,
  onSwitchToDataTab,
  onRemoveFromWhitelist,
}) => {
  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-5 bg-[#FFFFFF]">
      {/* KVKK Filtreleri Grubu */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-black uppercase text-[#1D2421] flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-[#18312B]" />
            <span>KVKK Algılama Filtreleri</span>
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={onSelectAllFilters}
              className="text-[10px] font-black text-[#18312B] hover:underline cursor-pointer"
            >
              Tümünü Seç
            </button>
            <span className="text-xs text-[#555B56]">|</span>
            <button
              onClick={onDeselectAllFilters}
              className="text-[10px] font-black text-[#555B56] hover:text-[#1D2421] hover:underline cursor-pointer"
            >
              Temizle
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              ['tckn', 'TCKN'],
              ['vkn', 'Vergi No (VKN)'],
              ['names', 'Kişi İsimleri'],
              ['companies', 'Şirket Unvanları'],
              ['dockets', 'Dosya No / Esas'],
              ['address', 'Adres Bilgileri'],
              ['identity', 'Kimlik / Aile'],
              ['iban', 'IBAN'],
              ['phone', 'Telefon'],
              ['plate', 'Plaka'],
              ['property', 'Tapu / Taşınmaz'],
              ['email', 'E-Posta'],
            ] as const
          ).map(([key, label]) => {
            const isActive = filters[key];
            return (
              <button
                key={key}
                onClick={() => onToggleFilter(key)}
                className={`brutal-btn text-xs py-2 px-2.5 font-bold flex items-center justify-between transition-all cursor-pointer ${
                  isActive
                    ? 'brutal-btn-primary'
                    : 'bg-[#F6F4EF] text-[#1D2421] hover:bg-[#EEEBE3]'
                }`}
              >
                <span>{label}</span>
                {isActive ? (
                  <Check className="w-3.5 h-3.5 text-white" />
                ) : (
                  <div className="w-3 h-3 border border-[#1D2421]/40" />
                )}
              </button>
            );
          })}
        </div>

        <button
          onClick={() => {
            if (pdfMeta) {
              onRescan();
              onSwitchToDataTab();
            }
          }}
          disabled={isScanning}
          className="w-full mt-2.5 brutal-btn py-2 bg-[#1D2421] text-white text-xs font-black flex items-center justify-center gap-2 hover:bg-[#18312B] transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
          <span>{isScanning ? 'Taranıyor...' : 'Filtrelerle Yeniden Tara'}</span>
        </button>
      </div>

      {/* Sansür Görünüm Ayarları */}
      <div className="pt-4 border-t border-[rgba(24,49,43,0.12)]">
        <span className="block text-xs font-black uppercase text-[#1D2421] mb-2.5">
          Sansür Görünüm Ayarları
        </span>
        <div className="flex gap-2 mb-2">
          <button
            onClick={() => setRedactionColor('black')}
            className={`brutal-btn flex-1 py-2 px-2 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
              redactionColor === 'black' ? 'brutal-btn-primary' : 'bg-white text-[#1D2421]'
            }`}
          >
            <div className="w-3.5 h-3.5 bg-[#1D2421] border border-white" />
            <span>Siyah Kutu</span>
          </button>
          <button
            onClick={() => setRedactionColor('white')}
            className={`brutal-btn flex-1 py-2 px-2 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
              redactionColor === 'white' ? 'brutal-btn-primary' : 'bg-white text-[#1D2421]'
            }`}
          >
            <div className="w-3.5 h-3.5 bg-white border border-[#1D2421]" />
            <span>Beyaz Kutu</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5 mb-3">
          <button
            onClick={() => setRedactionOverlay('none')}
            className={`brutal-btn py-1.5 px-2 text-[11px] font-bold cursor-pointer ${
              redactionOverlay === 'none' ? 'brutal-btn-primary' : 'bg-white text-[#1D2421]'
            }`}
          >
            Düz Dolgu
          </button>
          <button
            onClick={() => setRedactionOverlay('redacted')}
            className={`brutal-btn py-1.5 px-2 text-[11px] font-bold cursor-pointer ${
              redactionOverlay === 'redacted' ? 'brutal-btn-primary' : 'bg-white text-[#1D2421]'
            }`}
          >
            [SANSÜRLENDİ]
          </button>
          <button
            onClick={() => setRedactionOverlay('category')}
            className={`brutal-btn py-1.5 px-2 text-[11px] font-bold cursor-pointer ${
              redactionOverlay === 'category' ? 'brutal-btn-primary' : 'bg-white text-[#1D2421]'
            }`}
            title="Her alanın üzerine kendi kategorisini yazar: [TCKN], [IBAN], [TARAF İSMİ]..."
          >
            [KATEGORİ]
          </button>
        </div>

        {/* Canlı Görünüm Önizlemesi */}
        <div className="p-2.5 bg-[#F6F4EF] border border-[rgba(24,49,43,0.16)] flex items-center justify-between">
          <span className="text-[11px] font-bold text-[#555B56]">Görünüm Önizleme:</span>
          <div
            className={`px-3 py-1 text-[10px] font-black uppercase border ${
              redactionColor === 'black'
                ? 'bg-[#1D2421] text-white border-[#1D2421]'
                : 'bg-white text-[#1D2421] border-[#1D2421]'
            }`}
          >
            {redactionOverlay === 'redacted'
              ? '[SANSÜRLENDİ]'
              : redactionOverlay === 'category'
                ? '[TCKN]'
                : '█████████'}
          </div>
        </div>
      </div>

      {/* Whitelist / Muafiyetler Yönetimi */}
      <div className="pt-4 border-t border-[rgba(24,49,43,0.12)]">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-black uppercase text-[#1D2421] flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#18312B]" />
            <span>Muaf Tutulanlar (Beyaz Liste)</span>
          </span>
          <span className="text-[11px] font-bold text-[#555B56]">{whitelist.length} Kelime</span>
        </div>

        {whitelist.length === 0 ? (
          <p className="text-xs text-[#555B56] bg-[#F6F4EF] p-3 border-2 border-dashed border-[#1D2421]/30 leading-relaxed">
            Henüz muaf tutulan kelime yok. Veri listesindeki kalkan simgesine basarak büro unvanı veya vekil ismini tüm belgede sansürden muaf tutabilirsiniz.
          </p>
        ) : (
          <div className="space-y-1.5">
            {whitelist.map((word) => (
              <div
                key={word}
                className="flex items-center justify-between p-2 bg-[#F6F4EF] border border-[rgba(24,49,43,0.16)] text-xs font-bold text-[#1D2421]"
              >
                <span className="truncate pr-2 font-mono">{word}</span>
                <button
                  onClick={() => onRemoveFromWhitelist(word)}
                  className="p-1 hover:text-white hover:bg-[#1D2421] text-[#555B56] transition-colors cursor-pointer"
                  title="Muafiyeti kaldır ve yeniden tara"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
