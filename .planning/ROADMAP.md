# Roadmap: Paralegal v1.1 — Mimari Temizlik & Adli Ekosistem

## Overview

Bu yol haritası, mevcut Paralegal uygulamasını (`v1.0.0`) spagetti koddan ve gizli güvenlik/kararlılık açıklarından arındırarak; hem **Windows Masaüstü (`PySide6`)** hem de **Web (`Vercel`)** platformlarında temiz mimarili, test edilebilir ve tam donanımlı bir adli hukuk istasyonuna dönüştürür.

## Phases

- [x] **Phase 1: Backend Güvenlik, Loglama & Türkçe Çekirdek** - Yerel HTTP sunucu kilidi, e-posta HTML temizliği, paylaşılan yardımcılar (`core/utils.py`), tekil süreç kilidi ve ReportLab Türkçe font düzeltmesi
- [x] **Phase 2: Frontend Modülerleştirme & TypeScript Strictness** - `strict: true` geçişi; `RedactorWorkspace`, `ConverterWorkspace`, `MergerWorkspace` ve `Sidebar` parçalanması
- [x] **Phase 3: Backend Modül Parçalama & Performans** - `msg_converter` & `kvkk_detector` modüler ayrıştırması, route temizliği, LRU sayfa önbelleği ve LibreOffice profil izolasyonu
- [x] **Phase 4: Adli Ürün Yetenekleri (Bates, Fihrist & Yerel OCR)** - Web + Masaüstü Bates sayfa numaralandırma, otomatik dava fihristi kapağı, Windows yerel OCR ve kategori toplu sansürleme
- [x] **Phase 5: Web Vitrin, İnteraktif Demo & SmartScreen Rehberi** - Modül rozetleri, kurumsal footer, OpenGraph SEO, örnek tensip zaptı interaktif demosu ve SmartScreen kurulum rehberi

## Phase Details

### Phase 1: Backend Güvenlik, Loglama & Türkçe Çekirdek
**Goal**: Yerel sunucuyu ve dönüştürücü çekirdeğini güvenlik açıklarından, sessiz hatalardan ve Türkçe karakter bozulmalarından arındırmak.
**Depends on**: Nothing (first phase)
**Requirements**: SEC-01, SEC-02, SEC-03, ARCH-01, ARCH-02, CONV-01
**Success Criteria** (what must be TRUE):
  1. Yerel sunucu rastgele oturum token'ı olmadan yetkisiz kökenlerden gelen `/api/*` isteklerini reddeder (`CORS` yalnızca kendi portu + dev portu).
  2. `.msg`/`.eml` HTML gövdelerindeki harici `http://`/`https://`/`file://` linkleri dönüştürme öncesi temizlenir.
  3. `core/utils.py` tüm `find_libreoffice()`, `format_size()` ve dönen dosya loglayıcı çağrılarını tek noktada toplar; sessiz `except: pass` kalmaz.
  4. ReportLab yedek motorunda Türkçe karakterler (`ğ, ş, ı, İ, ö, ç, ü`) kutucuk olmadan düzgün basılır.
  5. Uygulama ikonuna çift tıklandığında ikinci pencere açılmaz, mevcut pencere öne gelir.

### Phase 2: Frontend Modülerleştirme & TypeScript Strictness
**Goal**: Devasa React workspace dosyalarını temiz hook ve alt bileşenlere ayırıp derleme zamanı tip güvenliğini sağlamak.
**Depends on**: Phase 1
**Requirements**: ARCH-03, ARCH-04, ARCH-05
**Success Criteria** (what must be TRUE):
  1. `npx tsc --noEmit` `"strict": true` ile 0 hata verir; `npm run typecheck` ve `npm test` yeşil geçer.
  2. `RedactorWorkspace`, `ConverterWorkspace`, `MergerWorkspace` ve `Sidebar` sorumluluklarına göre ayrılmış, 400 satır altı okunabilir modüllerden oluşur.
  3. `isBackendAvailable()` başarısız sağlık yoklamasını sonsuza kadar önbelleğe almaz.

### Phase 3: Backend Modül Parçalama & Performans
**Goal**: 1100+ satırlık Python motorlarını modülerleştirmek, sayfa gezinme hızını önbellekle artırmak ve eşzamanlı dönüştürme kilitlenmelerini önlemek.
**Depends on**: Phase 1
**Requirements**: ARCH-06, ARCH-07, PERF-01, PERF-02
**Success Criteria** (what must be TRUE):
  1. `msg_converter` (ayrıştırıcı + oluşturucu) ve `kvkk_detector` temiz sorumluluk sınırlarına ayrılmış, tüm 319+ `pytest` testi geçer.
  2. `RedactorWorkspace` sayfa görüntüleri LRU önbelleğinden anlık döner; `ImageConverter` çok sayfalı görselleri belleği şişirmeden PyMuPDF ile yazar.
  3. Eşzamanlı LibreOffice dönüştürmeleri birbirinin profil kilidine takılmaz.

### Phase 4: Adli Ürün Yetenekleri (Bates, Fihrist & Yerel OCR)
**Goal**: Avukatların günlük dava dosyası hazırlığında ihtiyaç duyduğu temel adli özellikleri hem Masaüstü hem Web'e kazandırmak.
**Depends on**: Phase 2, Phase 3
**Requirements**: PDF-01, PDF-02, OCR-01, UI-01
**Success Criteria** (what must be TRUE):
  1. Hem Masaüstü hem Web PDF Birleştirici'de `Sayfa X / Y` (Bates) numaralandırma ve otomatik **Dava Evrak Fihristi** kapağı üretilir.
  2. Taranmış PDF yüklendiğinde kullanıcı tek tıkla %100 yerel Windows OCR çalıştırıp metin katmanı kazandırabilir.
  3. Redactor yan panelinde kategori bazlı toplu onay/kaldır ve beyaz kutu sansür stili çalışır.

### Phase 5: Web Vitrin, İnteraktif Demo & SmartScreen Rehberi
**Goal**: `paralegal-nu.vercel.app` ziyaretçilerine uygulamanın yerel gücünü kanıtlayan şeffaf ve ikna edici bir deneyim sunmak.
**Depends on**: Phase 2, Phase 4
**Requirements**: WEB-01, WEB-02, WEB-03
**Success Criteria** (what must be TRUE):
  1. Ana sayfa kartları `[Web'de Aktif]` / `[Masaüstü Özel]` rozetleriyle netleşir, footer ve OpenGraph etiketleri tamamlanır.
  2. Kullanıcı masaüstünü indirmeden tarayıcıda örnek bir Tensip Zaptı üzerinde KVKK anonimleştirme ve adli mühür demosunu inceleyebilir.
  3. İndirme akışında 3 adımlı Windows SmartScreen rehberi yer alır.

## Progress

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Backend Güvenlik, Loglama & Türkçe Çekirdek | 0/0 | Not started | - |
| 2. Frontend Modülerleştirme & TypeScript Strictness | 0/0 | Not started | - |
| 3. Backend Modül Parçalama & Performans | 0/0 | Not started | - |
| 4. Adli Ürün Yetenekleri (Bates, Fihrist & Yerel OCR) | 0/0 | Not started | - |
| 5. Web Vitrin, İnteraktif Demo & SmartScreen Rehberi | 0/0 | Not started | - |
