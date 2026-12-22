import React from 'react';
import { Reorder, useDragControls } from 'motion/react';
import {
  GripVertical,
  FileText,
  SlidersHorizontal,
  ChevronUp,
  ChevronDown,
  Trash2,
  RotateCw,
} from 'lucide-react';
import { PDFInfo } from '../../../types';

interface PageConfig {
  excludedPages: number[];
  rotations: Record<number, number>;
}

interface ReorderablePdfCardProps {
  filePath: string;
  index: number;
  totalCount: number;
  info?: PDFInfo;
  isExpanded: boolean;
  pageConfig?: PageConfig;
  onToggleExpand: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
  onRotatePage: (pageNum: number) => void;
  onToggleExcludePage: (pageNum: number) => void;
}

export const ReorderablePdfCard: React.FC<ReorderablePdfCardProps> = ({
  filePath,
  index,
  totalCount,
  info,
  isExpanded,
  pageConfig,
  onToggleExpand,
  onMoveUp,
  onMoveDown,
  onRemove,
  onRotatePage,
  onToggleExcludePage,
}) => {
  const dragControls = useDragControls();
  const fileName = filePath.split(/[/\\]/).pop() || filePath;
  const cfg = pageConfig || { excludedPages: [], rotations: {} };

  return (
    <Reorder.Item
      value={filePath}
      dragListener={false}
      dragControls={dragControls}
      layout="position"
      transition={{ duration: 0.18, ease: 'easeOut' }}
      whileDrag={{
        scale: 1.015,
        zIndex: 30,
        boxShadow: '6px 6px 0px #18312B',
      }}
      className="relative list-none"
    >
      <div className="p-3.5 border border-[rgba(24,49,43,0.16)] bg-[#FFFFFF] flex items-center justify-between brutal-shadow-sm hover:border-[#18312B] transition-colors select-none">
        {/* Sol: Tutamak, Sıra No, İkon ve Bilgiler */}
        <div className="flex items-center gap-3 min-w-0 flex-1 pr-4">
          <div
            onPointerDown={(e) => {
              e.preventDefault();
              dragControls.start(e);
            }}
            className="cursor-grab active:cursor-grabbing text-[#555B56] hover:text-[#18312B] p-1.5 -ml-1 transition-colors shrink-0 touch-none"
            title="Sıralamayı değiştirmek için tutamaktan sürükleyin"
          >
            <GripVertical className="w-4 h-4" />
          </div>

          <div className="w-7 h-7 bg-[#1D2421] text-white flex items-center justify-center text-xs font-black shrink-0 font-mono">
            {index + 1}
          </div>

          <div className="w-10 h-10 bg-[#F6F4EF] border border-[#1D2421] flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5 text-[#18312B]" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 mb-0.5 flex-wrap">
              <span className="px-1.5 py-0.2 bg-[#1D2421] text-white border border-[#1D2421] text-[10px] font-black font-mono">
                PDF
              </span>

              {info && (
                <>
                  <span className="text-[10px] font-bold px-1.5 py-0.2 bg-[#F6F4EF] border border-[#1D2421] text-[#1D2421]">
                    {info.page_count} Sayfa
                  </span>
                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 bg-[#F6F4EF] border border-[#1D2421] text-[#1D2421]">
                    {info.size_formatted}
                  </span>
                </>
              )}

              {info?.is_encrypted && (
                <span className="text-[10px] font-bold px-1.5 py-0.2 bg-red-100 text-red-700 border border-red-300">
                  Şifreli Belge
                </span>
              )}
            </div>

            <p className="text-xs font-bold text-[#1D2421] truncate" title={filePath}>
              {fileName}
            </p>
            <p className="text-[10px] text-[#555B56] truncate font-mono" title={filePath}>
              {filePath}
            </p>
          </div>
        </div>

        {/* Sağ: Eylemler (Sayfalar, Yukarı, Aşağı, Kaldır) */}
        <div className="flex items-center gap-1 shrink-0">
          {(info?.page_count || 0) > 0 && (
            <button
              type="button"
              onClick={onToggleExpand}
              className={`brutal-btn px-2 py-1.5 text-[11px] font-bold flex items-center gap-1 ${
                isExpanded
                  ? 'bg-[#18312B] text-white'
                  : 'bg-[#F6F4EF] text-[#1D2421] hover:bg-[#1D2421] hover:text-white'
              }`}
              title="Tekil sayfaları 90° döndür veya çıkar"
            >
              <SlidersHorizontal className="w-3 h-3" />
              <span>Sayfalar</span>
            </button>
          )}
          <button
            type="button"
            onClick={onMoveUp}
            disabled={index === 0}
            className="brutal-btn p-1.5 bg-[#F6F4EF] text-[#1D2421] hover:bg-[#1D2421] hover:text-white text-xs disabled:opacity-30 disabled:hover:bg-[#F6F4EF] disabled:hover:text-[#1D2421]"
            title="Yukarı Taşı"
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onMoveDown}
            disabled={index === totalCount - 1}
            className="brutal-btn p-1.5 bg-[#F6F4EF] text-[#1D2421] hover:bg-[#1D2421] hover:text-white text-xs disabled:opacity-30 disabled:hover:bg-[#F6F4EF] disabled:hover:text-[#1D2421]"
            title="Aşağı Taşı"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onRemove}
            className="brutal-btn p-1.5 bg-[#F6F4EF] text-red-600 hover:bg-red-600 hover:text-white text-xs"
            title="Listeden Kaldır"
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>
      </div>

      {isExpanded && (info?.page_count || 0) > 0 && (
        <div className="mt-1 mb-2 p-3 bg-[#F6F4EF] border border-[rgba(24,49,43,0.16)] brutal-shadow-sm">
          <div className="text-[11px] font-bold text-[#555B56] mb-2">
            Tekil Sayfa Yönetimi ({fileName}) — Döndür veya birleştirmeden çıkar:
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2 max-h-64 overflow-y-auto pr-1">
            {Array.from({ length: info!.page_count }, (_, pIdx) => {
              const pageNum = pIdx + 1;
              const isExcluded = cfg.excludedPages.includes(pageNum);
              const rot = cfg.rotations[pageNum] || 0;
              return (
                <div
                  key={pageNum}
                  className={`p-2 border border-[#1D2421] flex flex-col gap-1.5 text-[11px] ${
                    isExcluded ? 'bg-red-50 opacity-60' : 'bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span className={isExcluded ? 'line-through' : ''}>S.{pageNum}</span>
                    {rot > 0 && <span className="text-[10px] text-[#18312B]">{rot}°</span>}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={isExcluded}
                      onClick={() => onRotatePage(pageNum)}
                      className="flex-1 py-0.5 border border-[#1D2421] bg-[#F6F4EF] hover:bg-[#1D2421] hover:text-white flex items-center justify-center disabled:opacity-40 cursor-pointer"
                      title="90° Döndür"
                    >
                      <RotateCw className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleExcludePage(pageNum)}
                      className={`px-1.5 py-0.5 border border-[#1D2421] text-[10px] font-bold cursor-pointer ${
                        isExcluded ? 'bg-[#18312B] text-white' : 'bg-[#F6F4EF] hover:bg-red-600 hover:text-white'
                      }`}
                    >
                      {isExcluded ? 'Ekle' : 'Çıkar'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Reorder.Item>
  );
};
