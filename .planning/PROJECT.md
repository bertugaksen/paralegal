# Paralegal

## What This Is

Paralegal, Türk hukuk pratiği (UYAP, HMK, CMK ve KVKK) için geliştirilmiş çift modlu (Windows Masaüstü + Statik Web) yerel belge işleme ve adli anonimleştirme platformudur. Masaüstü sürümü PySide6 `QWebEngineView` içinde yerel Python çekirdeğini çalıştırarak KVKK varlık tespiti, kalıcı ikili sansürleme, Office/E-posta dönüştürme ve PDF birleştirme sunar; Web sürümü (`paralegal-nu.vercel.app`) ise tarayıcı belleğinde %100 çevrimdışı PDF birleştirme ve görsel dönüştürme sağlar.

## Core Value

Hassas hukuki evraklar hiçbir koşulda buluta veya harici sunuculara yüklenmez; tüm adli işlemler %100 yerel, kalıcı (geri döndürülemez) ve UYAP standartlarına tam uyumlu olarak gerçekleştirilir.

## Requirements

### Validated

- ✓ **KVKK Otomatik Tespit & Kalıcı Sansürleme** — PyMuPDF ile glif/piksel kazıma, NVI ad-soyad sözlüğü, TCKN/VKN/IBAN/adres/dosya no tespiti ve adli imha beratı (`core/kvkk_detector.py`, `core/redactor.py`)
- ✓ **UYAP Belge & E-Posta Dönüştürücü** — Word (`.docx`/`.doc`), Excel (`.xlsx`/`.xls`), görseller (`.tiff`/`.jpg`/`.png`/`.bmp`/`.webp`) ve Outlook/e-posta (`.msg`/`.eml`/`.pst`/`.ost`/`.mbox`) formatlarını 10 MB korumalı PDF'e dönüştürme (`core/converter.py`, `core/word_converter.py`, `core/excel_converter.py`, `core/msg_converter.py`)
- ✓ **PDF Birleştirici (Masaüstü & Web)** — Masaüstünde PyMuPDF + yer imi fihristi, web'de `pdf-lib` ile %100 tarayıcı içi birleştirme ve görselden PDF üretimi (`core/pdf_merger.py`, `frontend/src/services/clientPdfEngine.ts`)
- ✓ **Hibrit Web / Masaüstü Yönlendirme & Kurulum** — Ortam tespiti, `DesktopUpsellModal`, Inno Setup Windows kurucusu ve GitHub Releases v1.0.0 dağıtımı (`frontend/src/services/environment.ts`, `frontend/vercel.json`, `Paralegal_Setup.iss`)

### Active

- [ ] **Mimari & Spagetti Kod Temizliği (Öncelik 1):** Monolitik frontend bileşenlerini (`RedactorWorkspace`, `ConverterWorkspace`, `MergerWorkspace`, `Sidebar`) ve dev backend modüllerini (`kvkk_detector`, `msg_converter`) parçalamak; paylaşılan yardımcıları (`core/utils.py`) merkezileştirmek; TypeScript `strict: true` açmak
- [ ] **Güvenlik, Loglama & Kararlılık (Öncelik 1):** Yerel HTTP sunucusunu oturum token'ı ve sıkı CORS ile kilitlemek, e-posta HTML dış kaynaklarını temizlemek, dönen yerel loglama eklemek, tekil süreç kilidi (`Mutex`) ve ReportLab Türkçe Unicode font desteği eklemek
- [ ] **Performans & Bellek İyileştirmeleri (Öncelik 2):** PDF sayfa rasterizasyonu için LRU önbelleği, çok sayfalı görsellerde akışlı PDF yazımı ve LibreOffice profil izolasyonu sağlamak
- [ ] **Adli Ürün Yetenekleri (Öncelik 3):** PDF Birleştirici'ye **Bates Adli Sayfa Numaralandırması (`Sayfa X / Y`)** ve **Otomatik Dava Evrak Fihristi Kapağı** eklemek; taranmış PDF'ler için **%100 Yerel Windows OCR** entegre etmek
- [ ] **Web Vitrin & İnteraktif Demo (Öncelik 4):** Şeffaf modül rozetleri, Windows SmartScreen kurulum rehberi, kurumsal footer ve tarayıcı içi **Örnek Tensip Zaptı İnteraktif Demosu** sunmak

### Out of Scope

- **Bulut Tabanlı / Sunucu Taraflı Belge İşleme:** KVKK Madde 12 ve avukatlık sır saklama yükümlülüğü gereği hiçbir müvekkil evrakı uzak sunucuya gönderilmez.
- **Harici LLM / Bulut AI API Entegrasyonu:** Tüm varlık tespiti ve OCR işlemleri internet bağlantısı gerektirmeyen yerel motorlarla yürütülür.

## Context

- Mevcut kod tabanı 319 Python `pytest` ve 36 Node frontend birim testine sahiptir (`d82af90` itibarıyla yeşil).
- `.planning/codebase/CONCERNS.md` denetiminde 1801 satırlık frontend workspace bileşenleri, 1100+ satırlık backend dosyaları, sessiz `except Exception: pass` blokları, CORS `*` açığı ve ReportLab Türkçe glif bozulması gibi somut borçlar belgelenmiştir.
- Kullanıcı tercihi: **1-A** (Önce mimari temizlik & güvenlik, ardından yeni adli özellikler), **2-A** (Masaüstü ve Web eşit öncelikli), **3-Hepsi** (Bates, Fihrist, Yerel OCR, Spagetti temizliği, Güvenlik, Web Demo).

## Constraints

- **Güvenlik**: %100 yerel ve çevrimdışı (air-gapped) çalışma garantisi bozulamaz.
- **Tasarım**: Chancery / Neo-Brutalist estetik (`#F4EFEA` / `#FBFBFA` / `#0E254A` / `#121316`) ve sıfır emoji kuralı korunur.
- **Uyumluluk**: PyInstaller (`Paralegal.spec`), Inno Setup (`Paralegal_Setup.iss`) ve Vercel statik SPA (`frontend/vercel.json`) hatasız derlenmeye devam etmelidir.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Önce mimari temizlik & güvenlik, sonra yeni özellikler | Yeni özellikleri (Bates, Fihrist, OCR) 1800 satırlık monolitlere eklemek teknik borcu katlar | — Pending |
| Masaüstü ve Web eşit öncelikte | Bates/Fihrist hem `PDFMerger` hem `clientPdfEngine.ts` içinde paralel sunulacak | — Pending |
| `strict: true` ve modüler hook/servis mimarisi | Derleme anında tip güvenliği ve gerçek test edilebilirlik sağlar | — Pending |

## Current State (v1.1.0 Shipped — 2026-12-03)

- **Yayınlanan Sürüm:** [Paralegal v1.1.0](https://github.com/bertugaksen/paralegal/releases/tag/v1.1.0) (Windows Kurucu `181.2 MB` + Canlı Web `paralegal-nu.vercel.app`)
- **Test Güvencesi:** `324` Python `pytest`, `37` Node frontend testi, `tsc --strict` 0 hata, Playwright E2E doğrulaması.

## Next Milestone Goals (v1.2)

- `core/msg_converter.py` ve `core/kvkk_detector.py` dosyalarının alt modüllere bölünmesi (`ARCH-06`)
- `RedactorWorkspace/index.tsx` ve `Sidebar.tsx` ileri modülerleştirme (`ARCH-08`)
- `RedactorWorkspace` kategori bazlı toplu onay/kaldır, beyaz kutu ve şablon sansür stili (`UI-01`, `UI-02`)
- PDF Birleştirici'de tekil sayfa döndürme/ayıklama + büyük dosyalar için ilerleme takipli KVKK tarama (`PDF-03`, `PERF-03`)

---
*Last updated: 2026-12-03 after v1.1 milestone completion*
