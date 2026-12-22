export type WorkspaceMode = 'hub' | 'redactor' | 'converter' | 'merger' | 'splitter';

export interface RedactionItem {
  id: string;
  category: string;
  value: string;
  page_number: number;
  rect: [number, number, number, number]; // [x0, y0, x1, y1]
  confidence: number;
  approved: boolean;
}

export interface PageMeta {
  page: number;
  width: number;
  height: number;
}

export interface PDFMeta {
  path: string;
  filename: string;
  total_pages: number;
  pages: PageMeta[];
  is_scanned?: boolean;
  has_text_layer?: boolean;
  total_chars?: number;
}

export interface FilterSettings {
  names: boolean;
  companies: boolean;
  dockets: boolean;
  tckn: boolean;
  vkn: boolean;
  iban: boolean;
  phone: boolean;
  plate: boolean;
  email: boolean;
  address: boolean;
  identity: boolean;
  property: boolean;
}

export interface ExcelAnalysis {
  row_count?: number;
  col_count?: number;
  [key: string]: any;
}

export interface FileSizeInfo {
  path: string;
  size_bytes: number;
  size_formatted: string;
}

export interface PDFInfo {
  path: string;
  filename: string;
  page_count: number;
  size_bytes: number;
  size_formatted: string;
  is_encrypted?: boolean;
  has_toc?: boolean;
  title?: string;
}

export interface SplitGroup {
  label: string;
  start_page: number;
  end_page: number;
  page_count?: number;
  estimated_bytes?: number;
  estimated_formatted?: string;
  documents?: string[];
  oversized?: boolean;
}

export interface SplitPlan {
  groups: SplitGroup[];
  documents?: Array<{
    index: number;
    title: string;
    start_page: number;
    end_page: number;
    page_count: number;
    estimated_bytes: number;
    estimated_formatted: string;
    oversized: boolean;
  }>;
  has_oversized_document?: boolean;
  uyap_limit_bytes?: number;
}

export interface SplitPartResult {
  index: number;
  label: string;
  output_path: string;
  filename: string;
  start_page: number;
  end_page: number;
  page_count: number;
  size_bytes: number;
  size_formatted: string;
  under_uyap_limit: boolean;
  compression_tier?: string;
}

export interface SplitPreviewResponse {
  path: string;
  filename: string;
  total_pages: number;
  size_bytes: number;
  size_formatted: string;
  uyap_limit_bytes: number;
  under_uyap_limit: boolean;
  suggested_groups: SplitGroup[];
}

export interface SplitExecuteResponse {
  success: boolean;
  source_path: string;
  output_dir: string;
  part_count: number;
  parts: SplitPartResult[];
  all_under_uyap_limit: boolean;
  uyap_limit_bytes: number;
}
