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
        boxShadow: '6px 6px 0px #0E254A',
      }}
      className="relative list-none"
    >
      <div className="p-3.5 border-2 border-[#121316] bg-[#FFFFFF] flex items-center justify-between brutal-shadow-sm hover:border-[#1E3A8A] transition-colors select-none">
        {/* Sol: Tutamak, Sıra No, İkon ve Bilgiler */}
        <div className="flex items-center gap-3 min-w-0 flex-1 pr-4">
          <div
            onPointerDown={(e) => {
              e.preventDefault();
              dragControls.start(e);
            }}
            className="cursor-grab active:cursor-grabbing text-[#575A65] hover:text-[#0E254A] p-1.5 -ml-1 transition-colors shrink-0 touch-none"
            title="Sıralamayı değiştirmek için tutamaktan sürükleyin"
          >
            <GripVertical className="w-4 h-4" />
          </div>

          <div className="w-7 h-7 bg-[#121316] text-white flex items-center justify-center text-xs font-black shrink-0 font-mono">
            {index + 1}
          </div>

          <div className="w-10 h-10 bg-[#F4EFEA] border border-[#121316] flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5 text-[#1E3A8A]" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 mb-0.5 flex-wrap">
              <span className="px-1.5 py-0.2 bg-[#121316] text-white border border-[#121316] text-[10px] font-black font-mono">
                PDF
              </span>

              {info && (
                <>
                  <span className="text-[10px] font-bold px-1.5 py-0.2 bg-[#F4EFEA] border border-[#121316] text-[#121316]">
                    {info.page_count} Sayfa
                  </span>
                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 bg-[#F4EFEA] border border-[#121316] text-[#121316]">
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

            <p className="text-xs font-bold text-[#121316] truncate" title={filePath}>
              {fileName}
            </p>
            <p className="text-[10px] text-[#575A65] truncate font-mono" title={filePath}>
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
                  ? 'bg-[#0E254A] text-white'
                  : 'bg-[#F4EFEA] text-[#121316] hover:bg-[#121316] hover:text-white'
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
            className="brutal-btn p-1.5 bg-[#F4EFEA] text-[#121316] hover:bg-[#121316] hover:text-white text-xs disabled:opacity-30 disabled:hover:bg-[#F4EFEA] disabled:hover:text-[#121316]"
            title="Yukarı Taşı"
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onMoveDown}
            disabled={index === totalCount - 1}
            className="brutal-btn p-1.5 bg-[#F4EFEA] text-[#121316] hover:bg-[#121316] hover:text-white text-xs disabled:opacity-30 disabled:hover:bg-[#F4EFEA] disabled:hover:text-[#121316]"
            title="Aşağı Taşı"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onRemove}
            className="brutal-btn p-1.5 bg-[#F4EFEA] text-red-600 hover:bg-red-600 hover:text-white text-xs"
            title="Listeden Kaldır"
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>
      </div>

      {isExpanded && (info?.page_count || 0) > 0 && (
        <div className="mt-1 mb-2 p-3 bg-[#FBFBFA] border-2 border-[#121316] brutal-shadow-sm">
          <div className="text-[11px] font-bold text-[#575A65] mb-2">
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
                  className={`p-2 border border-[#121316] flex flex-col gap-1.5 text-[11px] ${
                    isExcluded ? 'bg-red-50 opacity-60' : 'bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span className={isExcluded ? 'line-through' : ''}>S.{pageNum}</span>
                    {rot > 0 && <span className="text-[10px] text-[#0E254A]">{rot}°</span>}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={isExcluded}
                      onClick={() => onRotatePage(pageNum)}
                      className="flex-1 py-0.5 border border-[#121316] bg-[#F4EFEA] hover:bg-[#121316] hover:text-white flex items-center justify-center disabled:opacity-40 cursor-pointer"
                      title="90° Döndür"
                    >
                      <RotateCw className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleExcludePage(pageNum)}
                      className={`px-1.5 py-0.5 border border-[#121316] text-[10px] font-bold cursor-pointer ${
                        isExcluded ? 'bg-[#0E254A] text-white' : 'bg-[#F4EFEA] hover:bg-red-600 hover:text-white'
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
