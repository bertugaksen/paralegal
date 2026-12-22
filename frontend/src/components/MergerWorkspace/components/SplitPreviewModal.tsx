import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Scissors,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Plus,
  Trash2,
  Loader2,
  X,
} from 'lucide-react';
import { api } from '../../../api';
import { SplitGroup, SplitPlan, SplitExecuteResponse } from '../../../types';
import { SplitBoundaryPreview, PageZoomModal } from './SplitBoundaryPreview';

interface SplitPreviewModalProps {
  isOpen: boolean;
  sourcePath: string;
  totalPages: number;
  sourceSizeFormatted: string;
  uyapLimitFormatted?: string;
  initialPlan: SplitPlan | null;
  onClose: () => void;
  onErrorToast: (title: string, description: string) => void;
  onSuccessToast: (title: string, description: string) => void;
}

export const SplitPreviewModal: React.FC<SplitPreviewModalProps> = ({
  isOpen,
  sourcePath,
  totalPages,
  sourceSizeFormatted,
  uyapLimitFormatted = '9.8 MB',
  initialPlan,
  onClose,
  onErrorToast,
  onSuccessToast,
}) => {
  const [groups, setGroups] = useState<SplitGroup[]>([]);
  const [isSplitting, setIsSplitting] = useState(false);
  const [splitResult, setSplitResult] = useState<SplitExecuteResponse | null>(null);
  const [zoomPage, setZoomPage] = useState<number | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSplitResult(null);
      if (initialPlan && initialPlan.groups.length > 0) {
        setGroups(initialPlan.groups.map((g) => ({ ...g })));
      } else {
        const mid = Math.max(1, Math.floor(totalPages / 2));
        setGroups([
          { label: 'Parça 1', start_page: 1, end_page: mid },
          {
            label: 'Parça 2',
            start_page: Math.min(totalPages, mid + 1),
            end_page: totalPages,
          },
        ]);
      }
    }
  }, [isOpen, initialPlan, totalPages]);

  const updateGroupRange = (idx: number, field: 'start_page' | 'end_page', value: number) => {
    const safeVal = Math.max(1, Math.min(totalPages, Number.isFinite(value) ? value : 1));
    setGroups((prev) =>
      prev.map((g, i) => (i === idx ? { ...g, [field]: safeVal, page_count: undefined, estimated_formatted: undefined } : g))
    );
  };

  const shiftBoundary = (leftIdx: number, delta: -1 | 1) => {
    setGroups((prev) => {
      const left = prev[leftIdx];
      const right = prev[leftIdx + 1];
      if (!left || !right) return prev;
      const newLeftEnd = left.end_page + delta;
      const newRightStart = right.start_page + delta;
      if (newLeftEnd < left.start_page || newRightStart > right.end_page) return prev;
      return prev.map((g, i) => {
        if (i === leftIdx) {
          return { ...g, end_page: newLeftEnd, page_count: newLeftEnd - g.start_page + 1, estimated_formatted: undefined };
        }
        if (i === leftIdx + 1) {
          return { ...g, start_page: newRightStart, page_count: g.end_page - newRightStart + 1, estimated_formatted: undefined };
        }
        return g;
      });
    });
  };

  const addGroup = () => {
    const lastEnd = groups.length > 0 ? groups[groups.length - 1].end_page : 0;
    const nextStart = Math.min(totalPages, lastEnd + 1);
    setGroups((prev) => [
      ...prev,
      { label: `Parça ${prev.length + 1}`, start_page: nextStart, end_page: totalPages },
    ]);
  };

  const removeGroup = (idx: number) => {
    if (groups.length <= 1) return;
    setGroups((prev) =>
      prev
        .filter((_, i) => i !== idx)
        .map((g, i) => ({ ...g, label: `Parça ${i + 1}` }))
    );
  };

  const handleSplit = async () => {
    setIsSplitting(true);
    try {
      const res = await api.splitPdf({
        source_path: sourcePath,
        groups: groups.map((g, i) => ({
          label: g.label || `Parça ${i + 1}`,
          start_page: g.start_page,
          end_page: g.end_page,
        })),
      });
      setSplitResult(res);
      onSuccessToast(
        'PDF Başarıyla Bölündü',
        `${res.part_count} parça oluşturuldu${res.all_under_uyap_limit ? ' (tümü UYAP uyumlu).' : ' (bazı parçalar sınırı aşıyor).'}`
      );
    } catch (e: any) {
      onErrorToast('Bölme Hatası', e?.message || 'PDF bölünürken bir hata oluştu.');
    } finally {
      setIsSplitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-60 bg-[#1D2421]/70 backdrop-blur-xs flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            className="w-full max-w-3xl bg-[#FFFFFF] border border-[rgba(24,49,43,0.16)] brutal-shadow p-6 sm:p-7 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-4 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 bg-amber-100 border-2 border-amber-600 text-amber-800 flex items-center justify-center shrink-0">
                  <Scissors className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-[#1D2421] tracking-tight">
                    Belge Sınırlarından Böl (UYAP Onayı)
                  </h3>
                  <p className="text-xs text-[#555B56] font-medium">
                    Çıktı {sourceSizeFormatted} (sınır: {uyapLimitFormatted}). Hiçbir belge ortasından bölünmeden gruplandı; onaylayıp ayırın.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 border border-[#1D2421] text-[#1D2421] hover:bg-[#1D2421] hover:text-white transition-colors"
                aria-label="Kapat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {initialPlan?.has_oversized_document && !splitResult && (
              <div className="mb-4 p-3 bg-amber-50 border-2 border-amber-600 text-amber-900 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  En az bir tekil belge tek başına {uyapLimitFormatted} sınırını aşıyor. Bu belge için önerilen alt sayfa aralıklarını aşağıda kontrol edip gerekirse düzenleyin.
                </span>
              </div>
            )}

            {!splitResult ? (
              <>
                <div className="space-y-1 mb-5">
                  {groups.map((grp, idx) => (
                    <React.Fragment key={idx}>
                      <div
                        className={`p-3 border-2 ${
                          grp.oversized ? 'border-red-600 bg-red-50' : 'border-[#1D2421] bg-[#F6F4EF]'
                        } flex flex-col sm:flex-row sm:items-start justify-between gap-3`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-black text-[#1D2421]">{grp.label}</span>
                            {grp.estimated_formatted && (
                              <span
                                className={`text-[10px] font-mono font-bold px-1.5 py-0.5 border ${
                                  grp.oversized
                                    ? 'bg-red-100 border-red-600 text-red-800'
                                    : 'bg-emerald-100 border-emerald-600 text-emerald-800'
                                }`}
                              >
                                ~{grp.estimated_formatted}
                              </span>
                            )}
                            <span className="text-[10px] font-mono text-[#555B56]">
                              ({Math.max(1, grp.end_page - grp.start_page + 1)} sayfa)
                            </span>
                          </div>
                          {grp.documents && grp.documents.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mt-2">
                              {grp.documents.map((docTitle, dIdx) => {
                                const matchedDoc = initialPlan?.documents?.find((d) => d.title === docTitle);
                                return (
                                  <button
                                    key={dIdx}
                                    type="button"
                                    onClick={() => setZoomPage(matchedDoc ? matchedDoc.start_page : grp.start_page)}
                                    className="text-[10px] font-medium px-2 py-0.5 bg-white border border-[#1D2421]/30 text-[#1D2421] hover:border-[#18312B] hover:text-[#18312B] transition-colors text-left"
                                    title={matchedDoc ? `Sayfa ${matchedDoc.start_page} önizle` : 'İlk sayfayı önizle'}
                                  >
                                    {docTitle}
                                    {matchedDoc ? ` (s.${matchedDoc.start_page}-${matchedDoc.end_page})` : ''}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <label className="text-[10px] font-bold text-[#555B56]">
                            Başlangıç
                            <input
                              type="number"
                              min={1}
                              max={totalPages}
                              value={grp.start_page}
                              onChange={(e) => updateGroupRange(idx, 'start_page', parseInt(e.target.value, 10))}
                              className="ml-1 w-14 px-1.5 py-1 bg-white border border-[#1D2421] text-xs font-mono font-bold text-[#1D2421]"
                            />
                          </label>
                          <span className="text-xs font-bold text-[#555B56]">-</span>
                          <label className="text-[10px] font-bold text-[#555B56]">
                            Bitiş
                            <input
                              type="number"
                              min={1}
                              max={totalPages}
                              value={grp.end_page}
                              onChange={(e) => updateGroupRange(idx, 'end_page', parseInt(e.target.value, 10))}
                              className="ml-1 w-14 px-1.5 py-1 bg-white border border-[#1D2421] text-xs font-mono font-bold text-[#1D2421]"
                            />
                          </label>
                          {groups.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeGroup(idx)}
                              className="p-1.5 border border-[#1D2421] bg-white text-red-700 hover:bg-red-600 hover:text-white transition-colors"
                              title="Parçayı kaldır"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {idx < groups.length - 1 && sourcePath && (
                        <SplitBoundaryPreview
                          sourcePath={sourcePath}
                          leftLabel={grp.label}
                          leftEndPage={grp.end_page}
                          rightLabel={groups[idx + 1].label}
                          rightStartPage={groups[idx + 1].start_page}
                          totalPages={totalPages}
                          canShiftLeft={grp.end_page > grp.start_page}
                          canShiftRight={groups[idx + 1].start_page < groups[idx + 1].end_page}
                          onShift={(delta) => shiftBoundary(idx, delta)}
                          onZoomPage={(p) => setZoomPage(p)}
                        />
                      )}
                    </React.Fragment>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#1D2421]/15">
                  <button
                    type="button"
                    onClick={addGroup}
                    className="brutal-btn px-3 py-2 bg-[#F6F4EF] text-[#1D2421] text-xs font-bold flex items-center gap-1.5 hover:bg-[#1D2421] hover:text-white"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Parça Ekle</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="brutal-btn px-4 py-2 bg-[#F6F4EF] text-[#555B56] text-xs font-bold hover:bg-[#1D2421] hover:text-white"
                    >
                      Vazgeç
                    </button>
                    <button
                      type="button"
                      onClick={handleSplit}
                      disabled={isSplitting}
                      className="brutal-btn px-4 py-2 bg-[#18312B] text-white text-xs font-bold flex items-center gap-1.5 hover:bg-[#1D2421] disabled:opacity-60"
                    >
                      {isSplitting ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Bölünüyor...</span>
                        </>
                      ) : (
                        <>
                          <Scissors className="w-3.5 h-3.5" />
                          <span>Onayla ve Böl ({groups.length} Parça)</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div>
                <div className="space-y-2 mb-5">
                  {splitResult.parts.map((part) => (
                    <div
                      key={part.index}
                      className="p-3 bg-[#F6F4EF] border border-[#1D2421] flex items-center justify-between gap-3 text-xs font-mono"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[#1D2421] truncate">{part.filename}</div>
                        <div className="text-[11px] text-[#555B56]">
                          Sayfa {part.start_page}-{part.end_page} ({part.page_count} sayfa)
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-bold text-[#1D2421]">{part.size_formatted}</span>
                        {part.under_uyap_limit ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-emerald-100 border border-emerald-600 text-emerald-800 text-[10px] font-bold">
                            <CheckCircle2 className="w-3 h-3" /> UYAP OK
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-red-100 border border-red-600 text-red-800 text-[10px] font-bold">
                            <AlertTriangle className="w-3 h-3" /> Sınır Üstü
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await api.openDirectory(splitResult.output_dir);
                      } catch {
                        onErrorToast('Klasör Açılamadı', 'Çıktı klasörü açılamadı.');
                      }
                    }}
                    className="brutal-btn px-4 py-2 bg-[#1D2421] text-white text-xs font-bold flex items-center gap-1.5 hover:bg-[#18312B]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Klasörde Göster</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="brutal-btn px-4 py-2 bg-[#F6F4EF] text-[#1D2421] text-xs font-bold hover:bg-[#1D2421] hover:text-white"
                  >
                    Kapat
                  </button>
                </div>
              </div>
            )}
          </motion.div>
          <PageZoomModal
            sourcePath={sourcePath}
            pageNumber={zoomPage}
            totalPages={totalPages}
            onChangePage={setZoomPage}
            onClose={() => setZoomPage(null)}
          />
        </div>
      )}
    </AnimatePresence>
  );
};
