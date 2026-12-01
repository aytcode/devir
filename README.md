# Devir

Proje klasörünü gözden geçirip alıcıya gönderilecek dosyaları düzenleyen, cihazda çalışan teslim masası.

[Canlı çalışma alanını aç](https://aytcode.github.io/devir/)

![Devir teslim hazırlığı](preview.png)

## Teslim hazırlığı

Bir proje klasörü seç. Geçici ve yedek dosyalar, yerel bağımlılıklar ve bilinen özel yapılandırma dosyaları başlangıçta paket dışında tutulur. Her dosya için bu seçimi değiştirebilirsin.

**İncele** filtresi örnek metinleri, şablon sayfa başlıklarını, tamamlanmamış notları ve bazı genel tanıtım cümlelerini gösterir. HTML dosyalarında açıkça yazılmış yerel dosya bağlantıları paket yollarıyla karşılaştırılır. Dinamik rotalar ve JavaScript ile üretilen bağlantılar taranmaz. Bunlar editöryal kontrol kurallarıdır; çalıştırma veya tasarım denetimi yapılmaz.

Paket yolunu değiştir veya desteklenen UTF-8 metin dosyalarının (en fazla 256 KiB) içeriğini düzenle. Dosya adını değiştirdiğinde ilgili bağlantıları gözden geçir. Aynı hedefle çakışan dosyalar düzeltilene kadar ZIP oluşturulmaz. Oturumdaki düzenlemeler indirdiğin ZIP'e uygulanır; sayfayı yenilemeden önce indir. Pakette proje dosyaları ve alıcıya yazdığın kullanım notunu içeren TESLIM.md yer alır.

## Sürüm karşılaştırması

Üst menüden **Teslim farkları** alanına geç.



1. Önceki ve yeni teslim için klasör seç. İlk teslimde önceki kaynak olarak **Boş klasörle karşılaştır** seçeneğini kullanabilirsin.
2. Durum filtreleri ve dosya aramasıyla kayıtları incele. Arama eski ve yeni konumları kapsar. Küçük metin dosyalarında satır farklarını gör, not ekle ve incelendi olarak işaretle.
3. Kaynak menüsünden envanteri sakla. Bu JSON dosyası göreli yolları, boyutları ve SHA-256 parmak izlerini içerir. Eski klasör elinde olmasa bile sonraki teslimle karşılaştırabilirsin.
4. **Paket hazırla** ile notlu HTML raporu veya ZIP indir. ZIP içinde yeni/değişmiş dosyalar, taşıma ve kaldırmaları da içeren işlem listesi ve rapor yer alır. Kaynak dosyaların gerektiği durumlarda yeni teslimin gerçek klasörünü seç.

## Eşleştirme

Önce aynı göreli yoldaki kayıtlar karşılaştırılır. Kalan kayıtlarda aynı boyut ve parmak izine sahip bir eski dosya ile bir yeni dosya varsa uygulama taşıma olarak gösterir. Birden çok olası eşleşme ayrı ekleme/kaldırma kayıtları olarak kalır. Hem adı hem içeriği değişen dosyalar da ayrı kayıtlar oluşturur. Boş alt dizinler dosya envanterine girmez.

İçerik parmak izleri dosya akışından hesaplanır. 64 KiB'a kadar desteklenen metin dosyaları için satır karşılaştırması yapılır. ZIP tarayıcı belleğinde hazırlanır; alabileceğin paket boyutu cihazın belleğine bağlıdır. Dosya içerikleri cihazda işlenir, inceleme işaretleri ve notlar yerel tarayıcı deposunda tutulur.

## Yerelde çalıştır

Klasörde `python -m http.server 8000` çalıştır ve `http://localhost:8000` adresini aç. Üçüncü taraf kitaplıklar repo içinde bulunur.

- [hash-wasm](https://github.com/Daninet/hash-wasm) · [Lisans](hash-LICENSE.txt)
- [jsdiff](https://github.com/kpdecker/jsdiff) · [Lisans](diff-LICENSE.txt)
- [fflate](https://github.com/101arrowz/fflate) · [Lisans](fflate-LICENSE.txt)

Başlıklarda kullanılan Work Sans repo içinde sunulur. [Yazı tipi lisansı](fonts/OFL.txt)
