import React, { useState, useEffect } from 'react';
import { Scissors, ChevronLeft, ChevronRight, ZoomIn, X, Loader2 } from 'lucide-react';
import { api } from '../../../api';

interface PageThumbProps {
  sourcePath: string;
  pageNumber: number; // 1-indexed
  label: string;
  onZoom: (page: number) => void;
}

const PageThumb: React.FC<PageThumbProps> = ({ sourcePath, pageNumber, label, onZoom }) => {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);
  const url = api.getPageImageUrl(sourcePath, Math.max(0, pageNumber - 1), 85);

  useEffect(() => {
    setLoaded(false);
    setErrored(false);
  }, [url]);

  return (
    <button
      type="button"
      onClick={() => onZoom(pageNumber)}
      className="group relative flex-1 min-w-0 bg-white border border-[rgba(24,49,43,0.16)] p-1.5 text-left hover:border-[#18312B] transition-colors"
      title={`Sayfa ${pageNumber} büyüt`}
    >
      <div className="flex items-center justify-between gap-1 mb-1 px-0.5">
        <span className="text-[10px] font-bold text-[#555B56] truncate">{label}</span>
        <span className="text-[10px] font-mono font-black text-[#1D2421] shrink-0">s. {pageNumber}</span>
      </div>

      <div className="relative w-full h-36 sm:h-40 bg-[#F6F4EF] border border-[#1D2421]/20 flex items-center justify-center overflow-hidden">
        {!loaded && !errored && (
          <Loader2 className="w-4 h-4 animate-spin text-[#555B56]" />
        )}
        {errored ? (
          <span className="text-[10px] text-[#555B56] font-medium px-2 text-center">
            Önizleme yüklenemedi
          </span>
        ) : (
          <img
            src={url}
            alt={`Sayfa ${pageNumber}`}
            loading="lazy"
            onLoad={() => setLoaded(true)}
            onError={() => setErrored(true)}
            className={`max-h-full max-w-full object-contain transition-opacity ${
              loaded ? 'opacity-100' : 'opacity-0 absolute'
            }`}
          />
        )}
        <div className="absolute bottom-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity bg-[#1D2421]/80 text-white p-1">
          <ZoomIn className="w-3 h-3" />
        </div>
      </div>
    </button>
  );
};

interface SplitBoundaryPreviewProps {
  sourcePath: string;
  leftLabel: string;
  leftEndPage: number; // 1-indexed
  rightLabel: string;
  rightStartPage: number; // 1-indexed
  totalPages: number;
  canShiftLeft?: boolean;
  canShiftRight?: boolean;
  onShift?: (delta: -1 | 1) => void;
  onZoomPage: (page: number) => void;
}

export const SplitBoundaryPreview: React.FC<SplitBoundaryPreviewProps> = ({
  sourcePath,
  leftLabel,
  leftEndPage,
  rightLabel,
  rightStartPage,
  canShiftLeft = false,
  canShiftRight = false,
  onShift,
  onZoomPage,
}) => {
  return (
    <div className="my-2 px-2 py-2.5 bg-[#FFFFFF] border-2 border-dashed border-[#18312B]/60 flex items-center gap-2 sm:gap-3">
      <PageThumb
        sourcePath={sourcePath}
        pageNumber={leftEndPage}
        label={`${leftLabel} Son`}
        onZoom={onZoomPage}
      />

      <div className="flex flex-col items-center justify-center gap-1.5 shrink-0 px-0.5">
        <div className="w-7 h-7 rounded-full bg-amber-100 border-2 border-amber-600 text-amber-800 flex items-center justify-center">
          <Scissors className="w-3.5 h-3.5" />
        </div>
        <span className="text-[9px] font-black uppercase tracking-wider text-amber-800">
          Bölme
        </span>
        {onShift && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={!canShiftLeft}
              onClick={() => onShift(-1)}
              className="p-1 border border-[#1D2421] bg-[#F6F4EF] hover:bg-[#1D2421] hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              title="Kesme noktasını 1 sayfa geri al"
              aria-label="Kesme noktasını 1 sayfa geri al"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={!canShiftRight}
              onClick={() => onShift(1)}
              className="p-1 border border-[#1D2421] bg-[#F6F4EF] hover:bg-[#1D2421] hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              title="Kesme noktasını 1 sayfa ileri al"
              aria-label="Kesme noktasını 1 sayfa ileri al"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      <PageThumb
        sourcePath={sourcePath}
        pageNumber={rightStartPage}
        label={`${rightLabel} İlk`}
        onZoom={onZoomPage}
      />
    </div>
  );
};

interface PageZoomModalProps {
  sourcePath: string;
  pageNumber: number | null; // 1-indexed
  totalPages: number;
  onChangePage: (page: number) => void;
  onClose: () => void;
}

export const PageZoomModal: React.FC<PageZoomModalProps> = ({
  sourcePath,
  pageNumber,
  totalPages,
  onChangePage,
  onClose,
}) => {
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setLoaded(false);
  }, [pageNumber]);

  if (pageNumber === null) return null;

  const url = api.getPageImageUrl(sourcePath, Math.max(0, pageNumber - 1), 150);

  return (
    <div
      className="fixed inset-0 z-70 bg-[#1D2421]/85 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] bg-[#FFFFFF] border border-[rgba(24,49,43,0.16)] brutal-shadow flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-2.5 border-b border-[rgba(24,49,43,0.12)] bg-[#F6F4EF] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pageNumber <= 1}
              onClick={() => onChangePage(pageNumber - 1)}
              className="p-1 border border-[#1D2421] bg-white hover:bg-[#1D2421] hover:text-white disabled:opacity-30"
              aria-label="Önceki sayfa"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono font-black text-[#1D2421]">
              Sayfa {pageNumber} / {totalPages}
            </span>
            <button
              type="button"
              disabled={pageNumber >= totalPages}
              onClick={() => onChangePage(pageNumber + 1)}
              className="p-1 border border-[#1D2421] bg-white hover:bg-[#1D2421] hover:text-white disabled:opacity-30"
              aria-label="Sonraki sayfa"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 border border-[#1D2421] bg-white hover:bg-[#1D2421] hover:text-white"
            aria-label="Kapat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-auto bg-[#ECE8DF] p-4 flex items-center justify-center min-h-[320px]">
          {!loaded && <Loader2 className="w-6 h-6 animate-spin text-[#1D2421]" />}
          <img
            src={url}
            alt={`Sayfa ${pageNumber}`}
            onLoad={() => setLoaded(true)}
            className={`max-w-full max-h-[76vh] object-contain border border-[#1D2421] bg-white ${
              loaded ? 'opacity-100' : 'opacity-0 absolute'
            }`}
          />
        </div>
      </div>
    </div>
  );
};
