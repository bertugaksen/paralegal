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
            ? 'border-[#1E3A8A] bg-[#1E3A8A]/5 ring-4 ring-[#1E3A8A]/20'
            : 'border-[#121316] hover:border-[#1E3A8A]'
        }`}
        onClick={onSelectFile}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
      >
        <div
          className={`w-20 h-20 border-2 flex items-center justify-center mx-auto mb-6 brutal-shadow-sm transition-colors ${
            isDragging
              ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
              : 'bg-[#F4EFEA] border-[#121316] text-[#121316]'
          }`}
        >
          <Upload className="w-10 h-10" />
        </div>

        <h3 className="text-2xl font-black text-[#121316] mb-2">
          {isDragging ? 'PDF Belgesini Buraya Bırakın' : 'Anonimleştirilecek PDF Belgesini Seçin'}
        </h3>
        <p className="text-sm text-[#575A65] max-w-md mx-auto mb-6 font-medium">
          Dava dilekçesi, delil listesi veya mahkeme kararını seçin. Dosyayı buraya sürükleyip bırakabilir veya tıklayabilirsiniz.
        </p>

        <button className="brutal-btn py-3.5 px-8 bg-[#121316] text-white font-bold text-sm inline-flex items-center gap-2 hover:bg-[#1E3A8A] transition-colors">
          <FolderOpen className="w-4 h-4" />
          <span>Bilgisayarımdan Dosya Seç</span>
        </button>

        {isWebMode() && (
          <div className="mt-4 p-3 bg-[#F3EFEA] border-l-4 border-[#0E254A] text-left text-xs text-[#5A5D66] font-medium flex items-center justify-between">
            <div>
              <p className="font-bold text-[#16171A] mb-0.5">Masaüstü Sürümü Gereklidir</p>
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
