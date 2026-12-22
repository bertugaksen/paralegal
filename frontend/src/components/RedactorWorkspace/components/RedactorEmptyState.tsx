import React from 'react';
import { motion } from 'motion/react';
import { Upload, FolderOpen } from 'lucide-react';
import { isWebMode } from '../../../services/environment';

interface RedactorEmptyStateProps {
  isDragging: boolean;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent) => void;
  onSelectFile: () => void;
}

export const RedactorEmptyState: React.FC<RedactorEmptyStateProps> = ({
  isDragging,
  onDragOver,
  onDragLeave,
  onDrop,
  onSelectFile,
}) => {
  return (
    <div
      className="flex-1 flex items-center justify-center p-8"
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        className={`max-w-2xl w-full brutal-card p-12 text-center bg-[#FFFFFF] cursor-pointer transition-all border-2 border-dashed ${
          isDragging
            ? 'border-[#18312B] bg-[#18312B]/5 ring-4 ring-[#18312B]/20'
            : 'border-[#1D2421] hover:border-[#18312B]'
        }`}
        onClick={onSelectFile}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
      >
        <div
          className={`w-20 h-20 border-2 flex items-center justify-center mx-auto mb-6 brutal-shadow-sm transition-colors ${
            isDragging
              ? 'bg-[#18312B] text-white border-[#18312B]'
              : 'bg-[#F6F4EF] border-[#1D2421] text-[#1D2421]'
          }`}
        >
          <Upload className="w-10 h-10" />
        </div>

        <h3 className="text-2xl font-black text-[#1D2421] mb-2">
          {isDragging ? 'PDF Belgesini Buraya Bırakın' : 'Anonimleştirilecek PDF Belgesini Seçin'}
        </h3>
        <p className="text-sm text-[#555B56] max-w-md mx-auto mb-6 font-medium">
          Dava dilekçesi, delil listesi veya mahkeme kararını seçin. Dosyayı buraya sürükleyip bırakabilir veya tıklayabilirsiniz.
        </p>

        <button className="brutal-btn py-3.5 px-8 bg-[#1D2421] text-white font-bold text-sm inline-flex items-center gap-2 hover:bg-[#18312B] transition-colors">
          <FolderOpen className="w-4 h-4" />
          <span>Bilgisayarımdan Dosya Seç</span>
        </button>

        {isWebMode() && (
          <div className="mt-4 p-3 bg-[#EEEBE3] border-l-4 border-[#18312B] text-left text-xs text-[#555B56] font-medium flex items-center justify-between">
            <div>
              <p className="font-bold text-[#1D2421] mb-0.5">Masaüstü Sürümü Gereklidir</p>
              <span>Adli anonimleştirme ve TCKN kazıma motoru yerel Windows masaüstü sürümünde çalışır.</span>
            </div>
            <a
              href="/downloads/Paralegal_Setup.exe"
              download="Paralegal_Setup.exe"
              onClick={(e) => e.stopPropagation()}
              className="btn-primary-court px-3 py-1.5 text-xs font-bold shrink-0 ml-3"
            >
              İndir (.exe)
            </a>
          </div>
        )}
      </motion.div>
    </div>
  );
};
