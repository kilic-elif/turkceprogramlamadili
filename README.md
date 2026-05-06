ELF Dili - Türkçe Sözdizimli Programlama Dili
ELF Dili, karmaşık programlama mantığını ana dilimizin doğallığıyla birleştirmeyi hedefleyen, C++ ile geliştirilmiş yüksek performanslı bir programlama dilidir. Yazılım dünyasına girişi kolaylaştırmak ve yerli bir geliştirme ekosistemi oluşturmak amacıyla tasarlanmıştır.

✨ Özellikler
Tamamen Türkçe Sözdizimi: eğer, yazdır, döngü gibi anahtar kelimelerle doğal kod yazımı.

Hızlı ve Verimli: C++ tabanlı Lexer ve Parser mimarisi sayesinde yüksek performans.

REPL Terminali: Kodları satır satır deneyebileceğiniz etkileşimli terminal desteği.

Hata Ayıklama: Gelişmiş hata mesajları ile hızlı hata tespiti.

🛠️ Teknik Mimari
Proje, modern derleyici tasarım prensiplerine uygun olarak inşa edilmiştir:

Sözcük Analizi (Lexical Analysis): Kaynak kodun jetonlara (tokens) ayrılması.

Ayrıştırma (Parsing): Soyut Sözdizimi Ağacı (AST) oluşturulması.

Yürütme (Execution): Oluşturulan ağacın yorumlanarak sonuç üretilmesi.

💻 Örnek Kod Kullanımı
Dilin temel sözdizimi aşağıdaki gibidir:

C++
// Değişken tanımlama ve mantıksal kontrol
sayı x = 10;

eğer (x > 5) {
    yazdır("Sayı 5'ten büyüktür!");
} değilse {
    yazdır("Sayı 5'ten küçüktür.");
}
🚀 Kurulum
Projeyi yerel makinenizde çalıştırmak için:

Depoyu klonlayın:

Bash
git clone https://github.com/kullaniciadi/proje-isni.git
Proje dizinine gidin:

Bash
cd proje-ismi
C++ derleyicinizle derleyin:

Bash
g++ main.cpp -o dilim
REPL'i başlatın:

Bash
./dilim
📋 Yol Haritası
[x] Temel Lexer ve Parser motoru.

[x] Değişkenler ve aritmetik işlemler.

[ ] Fonksiyon tanımlama desteği.

[ ] VS Code eklentisi (Syntax Highlighting).

🤝 Katkıda Bulunma
Geliştirme sürecine katkıda bulunmak isterseniz lütfen bir "Issue" açın veya "Pull Request" gönderin. Her türlü fikir ve geliştirme önerisine açığız!
