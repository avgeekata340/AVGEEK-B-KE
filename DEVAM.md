# Kaldığımız yer

## Hazır
- `js/engine.js`: WebGL2 motoru (gölge, yansıma, ışık, malzemeler)
- `js/bike.js`: 20 bisiklet türü, ölçülerden üretilen model
- `js/rider.js` + `js/bodydata.js`: sürücü, tam yüz kask, gözlük, eldiven, dizlik, düşme fiziği

## Yapılacak
- Bisiklet ve parça detayları, 200+ bisiklet, 200+ parça
- Şehir, merdivenler, yan yana 3 park, hacimli bulutlar, gece-gündüz
- Sürüş, hareketler, kaza, coin kazanma
- Hangar arayüzü, tuş atama, telefon joystick'i, hesap bağlantısı

## Kararlar
- Tasarım: siyah hangar ekranı (HANGAR, KARŞILAŞTIR, 3B İNCELE, SÜRÜŞE GEÇ)
- Sokakta insan yok, gece 02:00 gibi boş. Hava yavaş yavaş kararır. Bulutlar 3B, resim değil.
- Tek karakter var (beyaz forma, siyah kol, kırmızı-beyaz kask). Her zaman tam ekipmanlı, yüzü görünmez. Karakter ekranında kask, forma, gözlük, eldiven seçilir.
- 1 TL = 1 Avgeek Coin, başlangıç 30.000. Gerçek parayla yüklenemez, her yerde yazar. Marka adı yok.
- Hesap ve coin sistemini avgeek.com.tr/Game tarafında Gemini ekler, oyun ona uyar. Hesap açmak şart. Her değişiklik anında kaydedilir.
- Joystick aşağı + fren = durma/stoppie, joystick kendine = ön kaldırma. Bilgisayarda WASD ve yön tuşları, hepsi değiştirilebilir.
- Kaza: bisiklet zarar görmez, hangarda yeniden doğulur. Kask ve eldiven varsa drop parası yine gelir.
- Kullanıcı modellerin Blender ile yapılmasını istiyor.

## Kullanıcının grafik listesi (hepsi olacak)
PBR (boya, karbon, lastik), normal map asfalt, 23.000 ağaç instancing, hacimli bulut, gölge haritası, küresel aydınlatma (GI),
yağmur, ekran uzayı yansıma (SSR), lastikten kalkan su parçacıkları, bloom. Birinci ve üçüncü şahıs bakış, hızlanınca ayakta pedal.
