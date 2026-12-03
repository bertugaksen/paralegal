# Roadmap: Paralegal

## Milestones

- ✅ **v1.1 — Mimari Temizlik & Adli Ekosistem** (Shipped `2026-12-03` — [Archive](milestones/v1.1-ROADMAP.md) | [Requirements](milestones/v1.1-REQUIREMENTS.md) | [Release v1.1.0](https://github.com/bertugaksen/paralegal/releases/tag/v1.1.0))
- 🚧 **v1.2 — Derin Modülerleştirme & İleri Adli Ergonomi** (In Progress)

## Phases (v1.2)

- [ ] **Phase 6: Derin Backend & Frontend Modülerleştirme** - `msg_converter`, `kvkk_detector`, `RedactorWorkspace` ve `Sidebar` dosyalarını 450 satır altı temiz modüllere ayırmak
- [ ] **Phase 7: Redactor İleri Adli Ergonomi** - Kategori bazlı toplu onay/kaldır, Beyaz Kutu temiz kazıma ve şablon metinli sansürleme
- [ ] **Phase 8: Sayfa Yönetimi & Büyük Dosya Performansı** - PDF Birleştirici'de tekil sayfa döndürme/ayıklama ve asenkron KVKK tarama ilerleme takibi

## Phase Details

### Phase 6: Derin Backend & Frontend Modülerleştirme
**Goal**: Monolitik Python ve React dosyalarını tek sorumluluklu, kolay test edilebilir alt modüllere ayırmak.
**Depends on**: v1.1
**Requirements**: ARCH-06, ARCH-08
**Success Criteria** (what must be TRUE):
  1. `core/msg_converter.py` ve `core/kvkk_detector.py` alt modüllere ayrılır; tüm mevcut `pytest` testleri değişmeden geçer.
  2. `RedactorWorkspace/index.tsx` ve `Sidebar.tsx` alt bileşenlere/hook'lara ayrılır; `tsc --strict` 0 hata ve `npm test` yeşil geçer.

### Phase 7: Redactor İleri Adli Ergonomi
**Goal**: Avukatların toplu sansür kararlarını hızlandırmak ve kurumlara/mahkemelere özel temiz kazıma formatları sunmak.
**Depends on**: Phase 6
**Requirements**: UI-01, UI-02
**Success Criteria** (what must be TRUE):
  1. Yan panelde kategori başlığı üzerinden tüm eşleşmeleri tek tıkla onaylama/kaldırma çalışır.
  2. Beyaz Kutu ve `[TCKN]`/`[IBAN]` şablon metinli sansürleme kalıcı olarak PDF'e uygulanır.

### Phase 8: Sayfa Yönetimi & Büyük Dosya Performansı
**Goal**: Birleştirme öncesi sayfa düzeyinde düzenleme ve 100+ sayfalık dosyalarda donmayan tarama deneyimi sağlamak.
**Depends on**: Phase 6
**Requirements**: PDF-03, PERF-03
**Success Criteria** (what must be TRUE):
  1. Hem Masaüstü hem Web PDF Birleştirici'de tekil sayfalar 90° döndürülebilir veya çıkarılabilir.
  2. Büyük PDF taramalarında ilerleme yüzdesi görünür ve kullanıcı işlemi iptal edebilir.

## Progress

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 6. Derin Backend & Frontend Modülerleştirme | 0/0 | Not started | - |
| 7. Redactor İleri Adli Ergonomi | 0/0 | Not started | - |
| 8. Sayfa Yönetimi & Büyük Dosya Performansı | 0/0 | Not started | - |
