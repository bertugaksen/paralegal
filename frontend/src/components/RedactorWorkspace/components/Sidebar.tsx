import React, { useState, useMemo, useEffect } from 'react';
import {
  FileText,
  Sliders,
  Search,
  CheckCheck,
  XCircle,
  ShieldOff,
  Trash2,
  Check,
  Filter,
  RefreshCw,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  PanelRightClose
} from 'lucide-react';
import { FilterSettings, RedactionItem, PDFMeta } from '../../../types';
import { CATEGORY_NAMES, getCategoryLabel } from '../hooks/useRedactorState';
import { SidebarSettingsTab } from './SidebarSettingsTab';

interface SidebarProps {
  sidebarTab: 'data' | 'settings';
  setSidebarTab: (tab: 'data' | 'settings') => void;
  dataScope: 'current_page' | 'all_pages';
  setDataScope: (scope: 'current_page' | 'all_pages') => void;
  currentPage: number;
  pdfMeta: PDFMeta | null;
  redactions: RedactionItem[];
  whitelist: string[];
  filters: FilterSettings;
  setFilters: React.Dispatch<React.SetStateAction<FilterSettings>>;
  redactionColor: 'black' | 'white';
  setRedactionColor: (c: 'black' | 'white') => void;
  redactionOverlay: 'none' | 'redacted' | 'category';
  setRedactionOverlay: (o: 'none' | 'redacted' | 'category') => void;
  isScanning: boolean;
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  isSearching: boolean;
  onSearch: (e: React.FormEvent) => void;
  onApproveAll: () => void;
  onUnapproveAll: () => void;
  onSelectAllFilters: () => void;
  onDeselectAllFilters: () => void;
  onToggleFilter: (key: keyof FilterSettings) => void;
  onRescan: () => void;
  onToggleRedactionApproval: (id: string) => void;
  onRemoveRedaction: (id: string, e: React.MouseEvent) => void;
  onAddToWhitelist: (value: string, e: React.MouseEvent) => void;
  onRemoveFromWhitelist: (value: string) => void;
  onScrollToPage: (pageIdx: number) => void;
  hoveredRedactionId?: string | null;
  setHoveredRedactionId?: (id: string | null) => void;
  selectedRedactionId?: string | null;
  setSelectedRedactionId?: (id: string | null) => void;
  saveStatus?: string | null;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  onApproveCategory?: (category: string) => void;
  onUnapproveCategory?: (category: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  sidebarTab,
  setSidebarTab,
  dataScope,
  setDataScope,
  currentPage,
  pdfMeta,
  redactions,
  whitelist,
  filters,
  redactionColor,
  setRedactionColor,
  redactionOverlay,
  setRedactionOverlay,
  isScanning,
  searchTerm,
  setSearchTerm,
  isSearching,
  onSearch,
  onApproveAll,
  onUnapproveAll,
  onSelectAllFilters,
  onDeselectAllFilters,
  onToggleFilter,
  onRescan,
  onToggleRedactionApproval,
  onRemoveRedaction,
  onAddToWhitelist,
  onRemoveFromWhitelist,
  onScrollToPage,
  hoveredRedactionId,
  setHoveredRedactionId,
  selectedRedactionId,
  setSelectedRedactionId,
  saveStatus,
  isCollapsed = false,
  onToggleCollapse,
  onApproveCategory,
  onUnapproveCategory,
}) => {
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<'ALL' | string>('ALL');
  const [viewMode, setViewMode] = useState<'cards' | 'grid'>('cards');

  const currentPageRedactions = redactions.filter((r) => r.page_number === currentPage);
  const scopeRedactions = dataScope === 'current_page' ? currentPageRedactions : redactions;

  // Dinamik Kategori İstatistikleri (Yalnızca en az 1 adet bulunan kategoriler)
  const categoryStats = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of scopeRedactions) {
      const cat = r.category || 'MANUEL';
      counts[cat] = (counts[cat] || 0) + 1;
    }
    const sortedCategories = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
    return { counts, sortedCategories, total: scopeRedactions.length };
  }, [scopeRedactions]);

  // Kapsam değiştiğinde veya liste güncellendiğinde, seçili kategori scope içinde yoksa 'ALL' durumuna dön
  useEffect(() => {
    if (selectedCategoryFilter !== 'ALL' && !categoryStats.counts[selectedCategoryFilter]) {
      setSelectedCategoryFilter('ALL');
    }
  }, [categoryStats.counts, selectedCategoryFilter]);

  // Liste filtrelemesi: hem dataScope hem de selectedCategoryFilter kontrolünden geçer
  const displayedRedactions = useMemo(() => {
    if (selectedCategoryFilter === 'ALL') {
      return scopeRedactions;
    }
    return scopeRedactions.filter((r) => (r.category || 'MANUEL') === selectedCategoryFilter);
  }, [scopeRedactions, selectedCategoryFilter]);

  const handleApproveCategory = (category: string) => {
    if (onApproveCategory) {
      onApproveCategory(category);
    } else {
      displayedRedactions.forEach((item) => {
        if (!item.approved) onToggleRedactionApproval(item.id);
      });
    }
  };

  const handleUnapproveCategory = (category: string) => {
    if (onUnapproveCategory) {
      onUnapproveCategory(category);
    } else {
      displayedRedactions.forEach((item) => {
        if (item.approved) onToggleRedactionApproval(item.id);
      });
    }
  };

  // Katlanmış / Daraltılmış Mod (Küçük Ekranlar & Geniş PDF Görünümü)
  if (isCollapsed) {
    const totalApproved = redactions.filter((r) => r.approved).length;
    return (
      <aside className="w-12 border-l border-[rgba(24,49,43,0.12)] bg-[#FFFFFF] flex flex-col items-center py-3 shrink-0 z-10 select-none justify-between transition-all duration-200">
        <div className="flex flex-col items-center w-full gap-2">
          {/* Genişletme Oku */}
          <button
            onClick={onToggleCollapse}
            className="w-8 h-8 brutal-btn bg-[#F6F4EF] hover:bg-[#18312B] hover:text-white flex items-center justify-center transition-colors cursor-pointer border border-[#1D2421]"
            title="Kenar Çubuğunu Genişlet"
            aria-label="Kenar Çubuğunu Genişlet"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="w-6 h-[1.5px] bg-[#1D2421]/20 my-1" />

          {/* Veri Listesi Sekme Butonu */}
          <button
            onClick={() => {
              setSidebarTab('data');
              if (onToggleCollapse) onToggleCollapse();
            }}
            className={`w-8 h-8 flex items-center justify-center border border-[rgba(24,49,43,0.16)] transition-colors relative cursor-pointer ${
              sidebarTab === 'data'
                ? 'bg-[#18312B] text-white shadow-sm'
                : 'bg-[#FFFFFF] text-[#1D2421] hover:bg-[#F6F4EF]'
            }`}
            title={`Veri Listesi (${currentPageRedactions.length} bu sayfada / ${redactions.length} toplam)`}
          >
            <FileText className="w-4 h-4" />
            {totalApproved > 0 && (
              <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-emerald-500 text-white text-[8px] font-mono font-bold rounded-full flex items-center justify-center">
                {totalApproved > 99 ? '99+' : totalApproved}
              </span>
            )}
          </button>

          {/* Filtreler & Ayarlar Butonu */}
          <button
            onClick={() => {
              setSidebarTab('settings');
              if (onToggleCollapse) onToggleCollapse();
            }}
            className={`w-8 h-8 flex items-center justify-center border border-[rgba(24,49,43,0.16)] transition-colors cursor-pointer ${
              sidebarTab === 'settings'
                ? 'bg-[#18312B] text-white shadow-sm'
                : 'bg-[#FFFFFF] text-[#1D2421] hover:bg-[#F6F4EF]'
            }`}
            title="Filtreler & Ayarlar (Genişlet)"
          >
            <Sliders className="w-4 h-4" />
          </button>
        </div>

        {/* Dikey Sekme Etiketi */}
        <div className="my-auto py-4 select-none pointer-events-none">
          <span
            className="text-[10px] font-mono font-black uppercase text-[#555B56] tracking-widest whitespace-nowrap block"
            style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
          >
            {sidebarTab === 'data' ? 'VERİLER' : 'AYARLAR'}
          </span>
        </div>

        {/* Alt Toplam Sansür Rozeti */}
        <div className="flex flex-col items-center">
          <button
            onClick={onToggleCollapse}
            className="w-7 h-7 bg-[#1D2421] text-white text-[10px] font-mono font-bold flex items-center justify-center cursor-pointer hover:bg-[#18312B] transition-colors border border-white/20 brutal-shadow-sm"
            title={`${totalApproved} Onaylı Sansür (Genişletmek için tıkla)`}
          >
            {totalApproved}
          </button>
        </div>
      </aside>
    );
  }

  return (
    <aside className="w-96 border-l border-[rgba(24,49,43,0.12)] bg-[#FFFFFF] flex flex-col shrink-0 z-10 select-none relative transition-all duration-200">
      {/* Sol Kenardaki Katlama / Daraltma Düğmesi (Left Edge Floating Handle) */}
      {onToggleCollapse && (
        <button
          onClick={onToggleCollapse}
          className="absolute -left-3.5 top-3 z-30 w-7 h-7 bg-[#FFFFFF] hover:bg-[#18312B] hover:text-white border border-[rgba(24,49,43,0.16)] text-[#1D2421] rounded-full brutal-shadow-sm flex items-center justify-center transition-all cursor-pointer shadow-md"
          title="Kenar Çubuğunu Daralt"
          aria-label="Kenar Çubuğunu Daralt"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      )}
      {/* Üst Sekme Seçici */}
      <div className="flex border-b border-[rgba(24,49,43,0.12)] bg-[#FFFFFF] shrink-0">
        <button
          onClick={() => setSidebarTab('data')}
          className={`flex-1 py-3 px-3 text-xs font-black flex items-center justify-center gap-2 border-r border-[rgba(24,49,43,0.12)] transition-all cursor-pointer ${
            sidebarTab === 'data'
              ? 'bg-[#F6F4EF] text-[#1D2421] border-b-4 border-b-[#18312B]'
              : 'bg-[#FFFFFF] text-[#555B56] hover:bg-[#F6F4EF]/50 hover:text-[#1D2421]'
          }`}
        >
          <FileText className="w-4 h-4 text-[#18312B]" />
          <span>Bu Sayfadaki Veriler</span>
          <span
            className={`text-[10px] font-black px-1.5 py-0.5 rounded-full transition-colors ${
              sidebarTab === 'data'
                ? 'bg-[#18312B] text-white'
                : 'bg-[#1D2421]/10 text-[#1D2421]'
            }`}
          >
            {currentPageRedactions.length}
          </span>
        </button>

        <button
          onClick={() => setSidebarTab('settings')}
          className={`flex-1 py-3 px-3 text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer ${
            sidebarTab === 'settings'
              ? 'bg-[#F6F4EF] text-[#1D2421] border-b-4 border-b-[#18312B]'
              : 'bg-[#FFFFFF] text-[#555B56] hover:bg-[#F6F4EF]/50 hover:text-[#1D2421]'
          }`}
        >
          <Sliders className="w-4 h-4 text-[#1D2421]" />
          <span>Filtreler & Ayarlar</span>
          <span className="text-[10px] font-bold px-1.5 py-0.5 bg-[#1D2421]/10 text-[#1D2421] rounded-full">
            {Object.values(filters).filter(Boolean).length}/12
          </span>
        </button>

        {/* Sekme Barı İçi Daraltma Butonu */}
        {onToggleCollapse && (
          <button
            onClick={onToggleCollapse}
            className="px-3 border-l border-[rgba(24,49,43,0.12)] hover:bg-[#F6F4EF] hover:text-[#18312B] text-[#555B56] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            title="Kenar Çubuğunu Daralt"
            aria-label="Kenar Çubuğunu Daralt"
          >
            <PanelRightClose className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* TAB 1: VERİ LİSTESİ */}
      {sidebarTab === 'data' && (
        <div className="flex-1 flex flex-col min-h-0 bg-white">
          {/* Kompakt Arama Barı */}
          <div className="p-3 border-b border-[rgba(24,49,43,0.12)] bg-[#F6F4EF] shrink-0">
            <form onSubmit={onSearch} className="flex gap-1.5">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-[#555B56]" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Kişi, unvan veya kelime ara..."
                  className="w-full pl-8 pr-2.5 py-1.5 bg-white border border-[rgba(24,49,43,0.16)] text-xs font-bold text-[#1D2421] focus:outline-none placeholder:text-[#555B56]"
                />
              </div>
              <button
                type="submit"
                disabled={isSearching || !searchTerm.trim()}
                className="brutal-btn px-3 py-1.5 bg-[#1D2421] text-white text-xs font-black shrink-0 hover:bg-[#18312B] disabled:opacity-50 cursor-pointer"
              >
                {isSearching ? '...' : 'Bul & Kapat'}
              </button>
            </form>
          </div>

          {/* Toplu Eylemler ve Muafiyet Rozeti Barı */}
          <div className="p-2 border-b border-[rgba(24,49,43,0.12)] bg-[#FFFFFF] flex items-center justify-between gap-2 shrink-0">
            <button
              onClick={onApproveAll}
              className="brutal-btn flex-1 py-1.5 px-2 bg-[#F6F4EF] hover:bg-[#1D2421] hover:text-white text-[11px] font-black flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              title="Tüm belgedeki varlıkları tek tıkla sansürlemeye dahil et"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Tümünü Sansürle</span>
            </button>
            <button
              onClick={onUnapproveAll}
              className="brutal-btn flex-1 py-1.5 px-2 bg-[#F6F4EF] hover:bg-[#1D2421] hover:text-white text-[11px] font-black flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              title="Tüm belgedeki onayları kaldır"
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>Tümünü Kaldır</span>
            </button>
            {whitelist.length > 0 && (
              <button
                onClick={() => setSidebarTab('settings')}
                className="text-[10px] font-black px-2 py-1.5 bg-[#F6F4EF] border border-[rgba(24,49,43,0.16)] text-[#18312B] cursor-pointer hover:bg-[#18312B] hover:text-white transition-colors shrink-0"
                title="Muaf tutulan kelimeleri görüntülemek ve düzenlemek için tıklayın"
              >
                {whitelist.length} Muaf
              </button>
            )}
          </div>

          {/* Kapsam (Scope) Seçici */}
          <div className="px-3 py-1.5 border-b border-[#1D2421] bg-[#F6F4EF] flex items-center justify-between text-xs font-bold shrink-0">
            <span className="text-[10px] font-black uppercase text-[#1D2421]">
              KAPSAM:
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setDataScope('current_page')}
                className={`px-2 py-0.5 text-[10px] font-black border transition-colors cursor-pointer ${
                  dataScope === 'current_page'
                    ? 'bg-[#1D2421] text-white border-[#1D2421]'
                    : 'bg-[#FFFFFF] text-[#555B56] border-[#1D2421]/30 hover:text-[#1D2421]'
                }`}
                title="Yalnızca şu an görüntülenen sayfadaki verileri listele"
              >
                Sayfa {currentPage + 1} ({currentPageRedactions.length})
              </button>
              <button
                onClick={() => setDataScope('all_pages')}
                className={`px-2 py-0.5 text-[10px] font-black border transition-colors cursor-pointer ${
                  dataScope === 'all_pages'
                    ? 'bg-[#1D2421] text-white border-[#1D2421]'
                    : 'bg-[#FFFFFF] text-[#555B56] border-[#1D2421]/30 hover:text-[#1D2421]'
                }`}
                title="Belgenin tamamındaki verileri listele"
              >
                Tüm Belge ({redactions.length})
              </button>
            </div>
          </div>

          {/* Yatay Kaydırılabilir Neo-Brutalist Kategori Çip Barı */}
          <div className="px-3 py-2 border-b border-[rgba(24,49,43,0.12)] bg-[#FFFFFF] flex items-center gap-1.5 overflow-x-auto shrink-0 select-none scrollbar-thin">
            {/* [Tümü (X)] Çipi */}
            <button
              type="button"
              onClick={() => setSelectedCategoryFilter('ALL')}
              className={`group px-2.5 py-1 text-[11px] border border-[rgba(24,49,43,0.16)] flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                selectedCategoryFilter === 'ALL'
                  ? 'bg-[#18312B] text-white font-black brutal-shadow-sm'
                  : 'bg-[#F6F4EF] text-[#1D2421] font-bold hover:bg-[#1D2421] hover:text-white'
              }`}
              title={`Tüm kategorileri göster (${categoryStats.total} varlık)`}
            >
              <span>Tümü</span>
              <span
                className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-full transition-colors ${
                  selectedCategoryFilter === 'ALL'
                    ? 'bg-white/20 text-white'
                    : 'bg-[#1D2421]/10 text-[#1D2421] group-hover:bg-white/20 group-hover:text-white'
                }`}
              >
                {categoryStats.total}
              </span>
            </button>

            {/* Dinamik Kategori Çipleri (Yalnızca en az 1 adet bulunan kategoriler) */}
            {categoryStats.sortedCategories.map((catKey) => {
              const isSelected = selectedCategoryFilter === catKey;
              const count = categoryStats.counts[catKey];
              const label = getCategoryLabel(catKey);

              return (
                <button
                  key={catKey}
                  type="button"
                  onClick={() => setSelectedCategoryFilter(isSelected ? 'ALL' : catKey)}
                  className={`group px-2.5 py-1 text-[11px] border border-[rgba(24,49,43,0.16)] flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                    isSelected
                      ? 'bg-[#18312B] text-white font-black brutal-shadow-sm'
                      : 'bg-[#F6F4EF] text-[#1D2421] font-bold hover:bg-[#1D2421] hover:text-white'
                  }`}
                  title={`${label} (${count}) - Filtrelemek için tıklayın`}
                >
                  <span>{label}</span>
                  <span
                    className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-full transition-colors ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-[#1D2421]/10 text-[#1D2421] group-hover:bg-white/20 group-hover:text-white'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Kategori Filtresi Seçiliyken: Kategoriye Özel Toplu Onayla & Kaldır Kolaylığı */}
          {selectedCategoryFilter !== 'ALL' && (
            <div className="px-3 py-1.5 bg-[#F6F4EF] border-b border-[rgba(24,49,43,0.12)] flex items-center justify-between gap-2 shrink-0 animate-in fade-in duration-150">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[10px] font-black uppercase text-[#18312B] truncate">
                  {getCategoryLabel(selectedCategoryFilter)}
                </span>
                <span className="text-[10px] font-mono font-bold text-[#555B56]">
                  ({displayedRedactions.length} Varlık)
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleApproveCategory(selectedCategoryFilter)}
                  className="brutal-btn px-2 py-1 bg-[#18312B] text-white hover:bg-[#11241F] text-[10px] font-black flex items-center gap-1 transition-colors cursor-pointer"
                  title={`Seçili ${getCategoryLabel(selectedCategoryFilter)} varlıklarını topluca onayla`}
                >
                  <CheckCheck className="w-3 h-3" />
                  <span>Kategori Onayla</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleUnapproveCategory(selectedCategoryFilter)}
                  className="brutal-btn px-2 py-1 bg-[#FFFFFF] text-[#1D2421] hover:bg-[#1D2421] hover:text-white text-[10px] font-black flex items-center gap-1 transition-colors cursor-pointer"
                  title={`Seçili ${getCategoryLabel(selectedCategoryFilter)} varlıklarının onayını kaldır`}
                >
                  <XCircle className="w-3 h-3" />
                  <span>Kaldır</span>
                </button>
              </div>
            </div>
          )}

          {/* Görünüm Modu Seçici (Sakin Kartlar vs. Forensic Audit Grid) */}
          <div className="px-3 py-1 bg-[#F6F4EF] border-b border-[rgba(24,49,43,0.1)] flex items-center justify-between text-[10px] shrink-0">
            <span className="font-bold text-[#555B56]">GÖRÜNÜM:</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`px-2 py-0.5 font-bold transition-all ${
                  viewMode === 'cards'
                    ? 'bg-[#1D2421] text-white'
                    : 'bg-white text-[#555B56] border border-[rgba(24,49,43,0.15)] hover:text-[#1D2421]'
                }`}
              >
                Kartlar
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`px-2 py-0.5 font-bold transition-all ${
                  viewMode === 'grid'
                    ? 'bg-[#18312B] text-white'
                    : 'bg-white text-[#555B56] border border-[rgba(24,49,43,0.15)] hover:text-[#1D2421]'
                }`}
                title="Yüksek Yoğunluklu Adli Veri Matrisi (35-40 satır)"
              >
                Denetim Matrisi
              </button>
            </div>
          </div>

          {/* Dikey Veri Akışı (Kartlar veya Yüksek Yoğunluklu Audit Grid) */}
          {viewMode === 'grid' ? (
            <div className="flex-1 overflow-y-auto flex flex-col">
              <div className="sticky top-0 bg-[#EEEBE3] border-b border-[rgba(24,49,43,0.12)] text-[10px] font-mono font-bold text-[#555B56] grid grid-cols-12 px-2.5 py-1.5 select-none z-10 shrink-0">
                <span className="col-span-1">#</span>
                <span className="col-span-2">SF</span>
                <span className="col-span-3">TÜR</span>
                <span className="col-span-4">DEĞER</span>
                <span className="col-span-2 text-right">ONAY</span>
              </div>
              <div className="flex-1 divide-y divide-[rgba(24,49,43,0.06)]">
                {displayedRedactions.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#555B56]">Veri bulunamadı.</div>
                ) : (
                  displayedRedactions.map((item, idx) => (
                    <div
                      key={item.id}
                      onMouseEnter={() => setHoveredRedactionId?.(item.id)}
                      onMouseLeave={() => setHoveredRedactionId?.(null)}
                      onClick={() => {
                        setSelectedRedactionId?.(item.id);
                        onToggleRedactionApproval(item.id);
                        if (dataScope === 'all_pages') {
                          onScrollToPage(item.page_number);
                        }
                      }}
                      className={`grid grid-cols-12 px-2.5 py-1.5 items-center font-mono text-[11px] cursor-pointer hover:bg-[#EEEBE3] transition-colors select-none ${
                        item.approved ? 'bg-white text-[#1D2421]' : 'bg-[#F6F4EF]/60 text-[#555B56] opacity-60'
                      } ${hoveredRedactionId === item.id || selectedRedactionId === item.id ? 'bg-[#18312B]/10 font-bold ring-1 ring-[#18312B]' : ''}`}
                    >
                      <span className="col-span-1 text-[10px] text-[#555B56]">{idx + 1}</span>
                      <span className="col-span-2 text-[10px] font-bold text-[#18312B]">S.{item.page_number + 1}</span>
                      <span className="col-span-3 text-[10px] truncate text-[#1D2421] font-bold">{item.category}</span>
                      <span className="col-span-4 truncate text-[11px] text-[#1D2421]" title={item.value}>{item.value || '(Alan)'}</span>
                      <div className="col-span-2 flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleRedactionApproval(item.id);
                          }}
                          className={`w-4 h-4 rounded-xs border text-[10px] flex items-center justify-center font-bold ${
                            item.approved ? 'bg-[#18312B] border-[#18312B] text-white shadow-xs' : 'border-[#1D2421] bg-white'
                          }`}
                        >
                          {item.approved ? '✓' : ''}
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {displayedRedactions.length === 0 ? (
              <div className="text-center py-16 px-4 text-xs text-[#555B56] font-medium flex flex-col items-center">
                <div className="w-12 h-12 bg-[#F6F4EF] border border-[rgba(24,49,43,0.16)] flex items-center justify-center mb-3">
                  <FileText className="w-6 h-6 text-[#1D2421]" />
                </div>
                <p className="font-bold text-[#1D2421] mb-1">
                  {selectedCategoryFilter !== 'ALL'
                    ? `"${getCategoryLabel(selectedCategoryFilter)}" kategorisinde veri bulunamadı.`
                    : dataScope === 'current_page'
                    ? `Sayfa ${currentPage + 1}'de tespit edilen veri bulunmuyor.`
                    : 'Belgede tespit edilen hassas veri bulunmuyor.'}
                </p>
                {selectedCategoryFilter !== 'ALL' ? (
                  <button
                    type="button"
                    onClick={() => setSelectedCategoryFilter('ALL')}
                    className="mt-2 text-[11px] font-bold text-[#18312B] hover:underline cursor-pointer"
                  >
                    Tüm Kategorileri Göster
                  </button>
                ) : (
                  <p className="text-[11px] text-[#555B56] max-w-xs">
                    Yukarıdaki <strong>"Bant Çek"</strong> butonuna basıp fareyle sürükleyerek istediğiniz alanı serbestçe kapatabilirsiniz.
                  </p>
                )}
              </div>
            ) : (
              displayedRedactions.map((item) => {
                const catName = getCategoryLabel(item.category || 'MANUEL');

                return (
                  <div
                    key={item.id}
                    onMouseEnter={() => setHoveredRedactionId?.(item.id)}
                    onMouseLeave={() => setHoveredRedactionId?.(null)}
                    onClick={() => {
                      setSelectedRedactionId?.(item.id);
                      onToggleRedactionApproval(item.id);
                      if (dataScope === 'all_pages') {
                        onScrollToPage(item.page_number);
                      }
                    }}
                    className={`p-2.5 border transition-all cursor-pointer flex items-center justify-between rounded-none ${
                      item.approved
                        ? 'border-neutral-300 bg-white hover:border-[#1D2421] hover:shadow-[2px_2px_0px_#1D2421]'
                        : 'border-dashed border-neutral-300 bg-[#F6F4EF]/40 opacity-60 hover:opacity-100 hover:border-[#1D2421]/70'
                    } ${
                      hoveredRedactionId === item.id || selectedRedactionId === item.id
                        ? 'ring-2 ring-[#18312B] border-[#18312B]!'
                        : ''
                    }`}
                  >
                    <div className="min-w-0 flex-1 pr-2">
                      <div className="flex items-center gap-1.5 mb-1">
                        {dataScope === 'all_pages' && (
                          <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 bg-[#1D2421] text-[#F6F4EF]">
                            S.{item.page_number + 1}
                          </span>
                        )}
                        <span className="text-[10px] font-bold px-1.5 py-0.5 bg-[#F6F4EF] text-[#1D2421] border border-neutral-200">
                          {catName}
                        </span>
                        <span className="text-[10px] text-[#555B56] font-medium">
                          %{Math.round(item.confidence * 100)} Güven
                        </span>
                      </div>
                      <p className="text-xs font-bold text-[#1D2421] truncate" title={item.value}>
                        {item.value || '(Manuel Alan Seçimi)'}
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      {/* Beyaz Listeye Ekle (Muaf Tut) */}
                      {item.value && (
                        <button
                          type="button"
                          onClick={(e) => onAddToWhitelist(item.value, e)}
                          className="p-1 hover:text-[#18312B] text-[#555B56] hover:bg-[#F6F4EF] rounded transition-colors cursor-pointer"
                          title="Bu kelimeyi tüm belgede muaf tut (Beyaz Liste)"
                        >
                          <ShieldOff className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {/* Sil */}
                      <button
                        type="button"
                        onClick={(e) => onRemoveRedaction(item.id, e)}
                        className="p-1 hover:text-rose-600 text-[#555B56] hover:bg-[#F6F4EF] rounded transition-colors cursor-pointer"
                        title="Bu alandaki sansürü sil"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>

                      {/* Onay İmi */}
                      <div
                        className={`w-5 h-5 flex items-center justify-center border transition-all ${
                          item.approved
                            ? 'bg-[#18312B] border-[#18312B] text-white shadow-xs'
                            : 'border-neutral-300 bg-white hover:border-[#1D2421]'
                        }`}
                      >
                        {item.approved && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
          )}
        </div>
      )}

      {/* TAB 2: FİLTRELER & AYARLAR */}
      {sidebarTab === 'settings' && (
        <SidebarSettingsTab
          pdfMeta={pdfMeta}
          filters={filters}
          isScanning={isScanning}
          redactionColor={redactionColor}
          setRedactionColor={setRedactionColor}
          redactionOverlay={redactionOverlay}
          setRedactionOverlay={setRedactionOverlay}
          whitelist={whitelist}
          onToggleFilter={onToggleFilter}
          onSelectAllFilters={onSelectAllFilters}
          onDeselectAllFilters={onDeselectAllFilters}
          onRescan={onRescan}
          onSwitchToDataTab={() => setSidebarTab('data')}
          onRemoveFromWhitelist={onRemoveFromWhitelist}
        />
      )}
    </aside>
  );
};
