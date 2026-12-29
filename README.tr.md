# Harpoon

[English](README.md) · Türkçe

Tarayıcıda açılan, bir ile dört kişi arasında aynı ekranda oynanan 3D araba yarışı. Adı İngilizcede zıpkın demek.

<p align="center"><a href="https://erenoghuz.github.io/harpoon/"><img src="docs/play.png" width="240" alt="Harpoon'u tarayıcında oyna"></a><br>Klavye ya da oyun kolu gerekiyor.</p>

<p align="center"><img src="docs/oyun.webp" width="800" alt="Kanyon haritasında iki kişilik yarış: önde arabalar birbirine giriyor, sonra mavi araba uçurumun üstünden atlıyor, kırmızı araba düşüyor"></p>

Bir arkadaşımla iki kişilik bir araba yarışı oynamak istedik ama internette kolayca açıp oynayabileceğimiz bir oyun bulamadık. Ben de bunu yaptım.

İki tur atıyorsunuz, ilk bitiren kazanıyor. Yolda rakibine zıpkın atıp onu geri çekebilir, soru işaretli kutulardan silah alabilir ya da birini uçuruma itebilirsin. Arabalar göçüyor, parça döküyor, sonunda da dağılıyor. Dağılan araba az sonra piste geri dönüyor.

Zıpkın yersen hemen frene bas, ip kopuyor. İki kişi aynı anda birbirine zıpkın atarsa iş halat çekmeye dönüyor, gaza daha hızlı basan kazanıyor.

![Sahil haritasında dört kişilik bölünmüş ekran](docs/dort-kisi.jpg)

Üç harita var: gece vakti bir şehir, bir sahil yolu ve uçurumlarından atladığın bir kanyon. Her birinin ayrı müziği, kısa yolları ve bir yan yolu var. Turuncu ok, önü çalışma barikatıyla kapalı kısa yolu gösteriyor. Barikatı kırıp geçebilirsin ama seni yavaşlatıyor.

![Üç harita: Sekiz Kavşak, Sahil Yolu ve Kanyon Atlayışı](docs/haritalar.jpg)

Botları açıp kapatabiliyorsun. Tek başına ve botsuz oynarsan kendi en iyi yarışının hayaletiyle yarışıyorsun.

## İndir

İnternetsiz oynamak için [son sürümden](../../releases/latest) `harpoon.html` dosyasını indir ve çift tıkla, tarayıcında açılıyor. Kurulum yok.

Windows 11'de Microsoft Edge ile denendi. 3D (WebGL) destekleyen diğer güncel tarayıcılarda da çalışması gerekir ama onlarda denenmedi.

Oyun Türkçe ve İngilizce. Tarayıcın Türkçeyse Türkçe, değilse İngilizce açılıyor. Menünün sağ üstündeki **TR** ve **EN** ile istediğin zaman değiştirebiliyorsun.

## Kontroller

Herkes kontrolünü menüden kendi seçiyor. Oyun kolu kullanacaksan kolu tak, bir düğmesine bas, sonra oyuncu adının altından **Oyun kolu 1**'i seç.

| | WASD | Yön tuşları | Oyun kolu |
|---|---|---|---|
| Sürmek | W A S D | ▲ ◀ ▼ ▶ | Sol çubuk, gaz için A ya da sağ tetik, fren için B ya da sol tetik |
| Silahı kullanmak | E | K | X |
| Silahı arkaya kullanmak | Q | J | LB |
| Zıpkın atmak | Boşluk | L | Y |

Boşluk ya da Enter yarışı başlatıyor, Esc menüye dönüyor, R baştan başlatıyor. M sesi, N müziği kapatıyor.

Birkaç ipucu:

- Gaza iki kez basıp tutarsan motor zorlanıyor ve daha hızlı gidiyorsun. Fazla ısınırsa stop ediyor.
- Virajda frene basarsan araba kayıyor. Uzun kayarsan sonunda turbo geliyor.
- Geri sayım bitmeden hemen önce gaza basarsan roket gibi kalkıyorsun.

![Dört arabanın ve özelliklerinin göründüğü menü](docs/menu.jpg)

Dört arabanın toplam puanı aynı, yalnızca dağılımı farklı. Leo 26 en hızlısı ama en çabuk o dağılıyor, virajı en iyi alan Ponto, en dayanıklısı Kilo V6, Siesta ise hepsinin ortası.

## Bilmekte fayda var

**Rekorların**, hayaletlerin, kontrol ve dil seçimin tarayıcında duruyor. Tarayıcı verilerini temizlersen onlar da siliniyor. Oyun hiçbir yere bir şey göndermiyor.

**Kendi müziğin:** `harpoon.html` dosyasının yanına `muzik.mp3` adında bir dosya koyarsan oyun kendi müziği yerine onu çalıyor.

**Arabalar** ve adları uydurma. Oyunun hiçbir araba markasıyla bağlantısı yok.

## Oyunu değiştirmek

Oyunun kodu [src](src) klasöründe, konularına göre dosyalara ayrılmış: arabalar `modeller.js`, haritalar `haritalar.js`, sürüş `fizik.js`, menünün görünüşü `stil.css` dosyasında. Arabalar, haritalar, sesler ve müzikler kodla üretiliyor. Koddaki açıklamalar Türkçe.

[harpoon.html](harpoon.html) bu dosyaların birleşmiş hali, onu elle değiştirme. `src` içindeki dosyayı bir metin düzenleyicide değiştir, proje klasöründe şunu çalıştır, sonra sayfayı yenile:

```
node derle.mjs
```

Bunun için [Node.js](https://nodejs.org) gerekiyor, başka bir şey kurmuyorsun.

`node test/test.mjs` oyunu Chrome'da birkaç dakika kendi kendine oynatıyor ve eskisi gibi çalışıp çalışmadığına bakıyor. Oynanışı bilerek değiştirdiysen testin hata vermesi normal.

## Nasıl yapıldı

Fikir ve kararlar benim. Kodu ve bu sayfayı Anthropic'in yapay zekâsı Claude ile birlikte hazırladım. Deneyip kontrol eden de benim.

## Lisans

[MIT](LICENSE). İstediğin gibi kullan, değiştir, paylaş. Yalnızca lisans metnini yanında tut. Oyunun içinde yine MIT lisanslı [three.js](https://threejs.org) var, onun lisans notu `harpoon.html` dosyasında duruyor.
