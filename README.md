# Paralegal

Paralegal, avukatların UYAP üzerinden indirdikleri belgeleri kendi bilgisayarlarında UYAP uyumlu PDF'e dönüştürmeleri ve KVKK kapsamında anonimleştirmeleri için geliştirilmiş yerel bir masaüstü uygulamasıdır.

Tüm işlemler internet bağlantısı olmadan, doğrudan kullanıcının bilgisayarında yapılır. Belgeler herhangi bir sunucuya yüklenmez, üçüncü taraflarla paylaşılmaz ve kullanım verisi toplanmaz.

## Ne Yapar?

### KVKK Anonimleştirme
Dilekçe, karar, tensip zaptı ve benzeri belgelerdeki kişisel verileri tespit eder ve PDF üzerinden kalıcı olarak siler.

- **Otomatik tespit:** Taraf adları ve soyadları, vekil bilgileri, dilekçe sonundaki imzalar, şirket/kurum unvanları, dosya numaraları (esas, karar, D.İş vb.), TCKN, IBAN, telefon numaraları ve araç plakaları.
- **Manuel arama ve sansür:** Arama kutusuna yazılan herhangi bir isim, kurum veya kelimeyi belgenin tüm sayfalarında bulup tek tıkla kapatma.
- **Kalıcı silme:** Seçilen alanların sadece üzerini boyamaz; altındaki metin, karakter ve piksel verisini PDF dosyasından PyMuPDF ile kalıcı olarak kaldırır.

### Belge, Tablo ve E-Posta Dönüştürme
Farklı formatlardaki dava ve delil belgelerini UYAP'a yüklenebilir A4 PDF haline getirir.

- **Desteklenen formatlar:** E-posta (`.msg`, `.eml`, `.pst`, `.ost`, `.mbox`, `.oft`), Word (`.docx`, `.doc`), Excel (`.xlsx`, `.xls`) ve görseller (`.tiff`, `.tif`, `.jpg`, `.jpeg`, `.png`, `.bmp`, `.webp`).
- **Tablo düzeni:** Geniş Excel tablolarını sayfa genişliğine sığdırır, 6 ve üzeri sütunlu tablolarda sayfayı otomatik yatay (landscape) yapar ve başlık satırlarını her sayfada tekrarlar.
- **Çok sayfalı taramalar ve birleştirme:** Çok sayfalı TIFF dosyalarını tek PDF'e çevirir; birden fazla görsel ve tabloyu ayrı ayrı kaydedebilir veya tek bir dosyada birleştirebilir.

## Nasıl Çalışır?

1. **Çalıştırma:** Uygulama `Paralegal.bat` veya `python run_paralegal.py` ile yerel olarak başlatılır.
2. **Yerel işleme:** Yüklenen dosyalar ağa çıkmadan bilgisayar içindeki Python/PyMuPDF altyapısıyla taranır ve dönüştürülür.
3. **Çıktı:** İşlem tamamlandığında yeni PDF dosyası kullanıcının belirttiği konuma kaydedilir; orijinal dosya bozulmaz.

## Testler

Birim ve güvenlik testlerini çalıştırmak için:

```powershell
python -m pytest tests -v
```
