# Requirements: Paralegal

**Defined:** 2026-12-02
**Core Value:** Hassas hukuki evraklar hiçbir koşulda buluta yüklenmez; tüm adli işlemler %100 yerel, kalıcı ve UYAP uyumlu çalışır.

## v1.1 Requirements

Mevcut Paralegal ürününü spagetti koddan arındırıp adli düzeyde kusursuzlaştırmak için tanımlanan faz gereksinimleri.

### Güvenlik, Kararlılık & Türkçe Çekirdek

- [ ] **SEC-01**: `server.py` ve `run_paralegal.py` her başlatmada rastgele bir oturum token'ı üretmeli, `Access-Control-Allow-Origin` yalnızca `127.0.0.1:{port}` (ve dev modunda `localhost:3000`) ile sınırlandırılmalıdır.
- [ ] **SEC-02**: `msg_converter.py` e-posta HTML gövdelerini işlemeden önce tüm harici `http://`, `https://` ve `file://` kaynak URI'lerini temizlemelidir (sıfır ağ sızıntısı).
- [ ] **SEC-03**: `server.py` `DIST_DIR` eksik olduğunda repo kökünü sunmamalı (`503` dönmeli) ve `_read_json()` gövde boyutunu doğrulayıp sınırlandırmalıdır.
- [ ] **ARCH-01**: `find_libreoffice()`, `format_size()` ve dönen yerel dosya loglayıcı (`%LOCALAPPDATA%/Paralegal/logs`) `core/utils.py` altında merkezileştirilmeli; sessiz `except Exception: pass` blokları anlamlı log/uyarı üretmelidir.
- [ ] **ARCH-02**: `run_paralegal.py` tekil süreç kilidi (`Mutex`/`QSharedMemory`) ile çift tıklamada ikinci pencere açılmasını önlemeli; `dialog_utils.py` platform kontrolü (`sys.platform == "win32"`) ve güvenli thread marshaling sağlamalıdır.
- [ ] **CONV-01**: ReportLab yedek katmanlarında (`word_converter.py`, `excel_converter.py`, `msg_converter.py`) Unicode TrueType font (`DejaVuSans` / sistem fontu) kaydedilerek `ğ, ş, ı, İ, ö, ç, ü` karakterleri eksiksiz basılmalıdır.

### Frontend Modülerleştirme & Tip Güvenliği

- [ ] **ARCH-03**: `frontend/tsconfig.json` içinde `"strict": true` etkinleştirilmeli, tüm `any` kullanımları tiplenmeli ve `frontend/package.json` içine `"typecheck": "tsc --noEmit"` eklenmelidir.
- [ ] **ARCH-04**: `RedactorWorkspace/index.tsx` (1801 satır) ve `Sidebar.tsx` (819 satır) özel hook'lara (`usePdfCanvas`, `useWorkspaceShortcuts`) ve sekme alt bileşenlerine ayrılmalıdır.
- [ ] **ARCH-05**: `ConverterWorkspace/index.tsx` (1031 satır) ve `MergerWorkspace/index.tsx` (863 satır) sürükle-bırak/dosya yönetimi hook'larına ayrılmalı; `environment.ts` içindeki `isBackendAvailable()` kalıcı hata önbelleği düzeltilmelidir.

### Backend Parçalama & Performans

- [ ] **ARCH-06**: `core/msg_converter.py` (1114 satır) ayrıştırıcı (`email_parser`) ve PDF oluşturucu (`email_renderer`) modüllerine; `core/kvkk_detector.py` (1120 satır) ise aşamalı alt modüllere bölünmelidir.
- [ ] **ARCH-07**: `core/routes.py` içindeki mükerrer route'lar ve satır içi importlar temizlenmelidir.
- [ ] **PERF-01**: `RedactorWorkspace` sayfa görüntüleri için backend LRU önbelleği ve `ImageConverter` çok sayfalı görseller için düşük bellekli PyMuPDF akışı uygulanmalıdır.
- [ ] **PERF-02**: LibreOffice çağrıları eşzamanlı çakışmaları önlemek için benzersiz `-env:UserInstallation` geçici profili kullanmalıdır.

### Adli Ürün Yetenekleri (Masaüstü + Web)

- [ ] **PDF-01**: PDF Birleştirici'ye hem Masaüstü (`core/pdf_merger.py`) hem Web (`clientPdfEngine.ts`) için opsiyonel **Bates Adli Sayfa Numaralandırma (`Sayfa X / Y` ve `EK-N`)** eklenmelidir.
- [ ] **PDF-02**: PDF Birleştirici'ye hem Masaüstü hem Web için seçmeli **Otomatik Dava Dosyası Evrak Fihristi Kapağı** (belge adı, başlangıç sayfası, sayfa adedi tablosu) eklenmelidir.
- [ ] **OCR-01**: Taranmış (metin katmansız) PDF'ler için Windows yerleşik `Windows.Media.Ocr` API'si üzerinden %100 yerel Türkçe OCR entegrasyonu eklenmelidir.
- [ ] **UI-01**: `RedactorWorkspace` yan panelinde kategori bazlı toplu onay/kaldır ve beyaz kutu / şablon metinli sansürleme seçeneği sunulmalıdır.

### Web Vitrin, İnteraktif Demo & Dağıtım

- [ ] **WEB-01**: `LandingHub.tsx` kartlarına şeffaf mimari rozetleri (`[Web'de Aktif]`, `[Masaüstü Özel]`), kurumsal Chancery footer ve `index.html` OpenGraph meta etiketleri eklenmelidir.
- [ ] **WEB-02**: Web sürümüne masaüstü indirmeden önce KVKK taramasını ve adli mühür sertifikasını deneyimleten **Örnek Tensip Zaptı İnteraktif Demosu** eklenmelidir.
- [ ] **WEB-03**: İndirme butonları ve `DesktopUpsellModal` yanına 3 adımlı **Windows SmartScreen Güven Rehberi** eklenmelidir.

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| SEC-01 | Phase 1 | Pending |
| SEC-02 | Phase 1 | Pending |
| SEC-03 | Phase 1 | Pending |
| ARCH-01 | Phase 1 | Pending |
| ARCH-02 | Phase 1 | Pending |
| CONV-01 | Phase 1 | Pending |
| ARCH-03 | Phase 2 | Pending |
| ARCH-04 | Phase 2 | Pending |
| ARCH-05 | Phase 2 | Pending |
| ARCH-06 | Phase 3 | Pending |
| ARCH-07 | Phase 3 | Pending |
| PERF-01 | Phase 3 | Pending |
| PERF-02 | Phase 3 | Pending |
| PDF-01 | Phase 4 | Pending |
| PDF-02 | Phase 4 | Pending |
| OCR-01 | Phase 4 | Pending |
| UI-01 | Phase 4 | Pending |
| WEB-01 | Phase 5 | Pending |
| WEB-02 | Phase 5 | Pending |
| WEB-03 | Phase 5 | Pending |

**Coverage:**
- v1.1 requirements: 20 total
- Mapped to phases: 20
- Unmapped: 0

---
*Requirements defined: 2026-12-02*
*Last updated: 2026-12-02 after /gsd-new-project initialization*
