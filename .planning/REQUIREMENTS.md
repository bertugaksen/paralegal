# Requirements: Paralegal v1.2

**Defined:** 2026-12-03
**Core Value:** Hassas hukuki evraklar hiçbir koşulda buluta yüklenmez; tüm adli işlemler %100 yerel, kalıcı ve UYAP uyumlu çalışır.

## v1.2 Requirements

### Derin Modül Parçalama

- [ ] **ARCH-06**: `core/msg_converter.py` (ayrıştırıcı + PDF oluşturucu) ve `core/kvkk_detector.py` (desen/regex + metin tarama aşamaları) geriye dönük uyumlu facade korunarak alt modüllere bölünmelidir.
- [ ] **ARCH-08**: `RedactorWorkspace/index.tsx` ve `Sidebar.tsx` özel hook'lara (`usePdfCanvas`) ve sekme alt bileşenlerine ayrılarak her dosya 450 satırın altına indirilmelidir.

### Redactor İleri Adli Ergonomi

- [ ] **UI-01**: `RedactorWorkspace` yan panelinde kategori bazlı toplu onay/kaldır (ör. tüm TCKN'leri onayla / tüm şirketleri kaldır) kontrolü sunulmalıdır.
- [ ] **UI-02**: `RedactorWorkspace` ve `PDFRedactor` içinde **Beyaz Kutu (Temiz Kazıma)** rengi ve `[TCKN]`, `[DAVACI ADI]`, `[IBAN]` şablon metinli sansürleme seçeneği eklenmelidir.

### Sayfa Yönetimi & Büyük Dosya Performansı

- [ ] **PDF-03**: PDF Birleştirici'de (`MergerWorkspace`, `PDFMerger`, `clientPdfEngine.ts`) dosya içi tekil sayfa önizleme, 90° döndürme ve istenmeyen sayfaları ayıklama desteği sunulmalıdır.
- [ ] **PERF-03**: 100+ sayfalık büyük dava dosyalarında KVKK taraması asenkron ilerleme bildirimi ve `AbortController` iptal desteği ile çalışmalıdır.

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| ARCH-06 | Phase 6 | Pending |
| ARCH-08 | Phase 6 | Pending |
| UI-01 | Phase 7 | Pending |
| UI-02 | Phase 7 | Pending |
| PDF-03 | Phase 8 | Pending |
| PERF-03 | Phase 8 | Pending |

**Coverage:**
- v1.2 requirements: 6 total
- Mapped to phases: 6
- Unmapped: 0

---
*Requirements defined: 2026-12-03*
*Last updated: 2026-12-03 after /gsd-new-milestone*
