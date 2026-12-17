# Endless Street

[English](README.md) · [Rekonstrukcja głębi](DEPTH.pl.md)

Idziesz ulicą z kolorowych punktów. Przed tobą sklepy wyłaniają się z pyłu, za plecami rozpadają się na drobiny. W drugim oknie widać z góry, jak z kilku odcinków powstaje spacer bez końca.

[![Po lewej spacer, po prawej powstawanie i zanikanie tej samej ulicy z góry](split.jpg)](https://github.com/hretheum/endless-street/raw/refs/heads/main/street-split.mp4)

[▶ Zobacz eksperyment z dwóch kamer · 20 s · 1080p](https://github.com/hretheum/endless-street/raw/refs/heads/main/street-split.mp4)

Demo rysuje własne witryny. Film i kadr pozostają poza licencjami kodu i poradników. Nagranie źródłowe — [Efrem Efre · Pexels](https://www.pexels.com/video/silent-night-walk-through-illuminated-city-36462240/).

## Pierwszy spacer

1. Na GitHubie wybierz **Code → Download ZIP** i rozpakuj archiwum. Możesz też pobrać sam [Endless-Street.html](Endless-Street.html) przyciskiem **Download raw file**.
2. Kliknij dwukrotnie **Endless-Street.html**. Użyj aktualnej przeglądarki komputerowej z WebGL 2 i akceleracją graficzną. Spacer ruszy od razu, nawet bez internetu. Nie potrzebujesz konta, serwera, instalatora ani klucza API.
3. W prawym dolnym rogu rozwiń **Controls**. Kliknij **Pause**, wyłącz **Overhead view** i wybierz **Resume**. Ustaw **Route seed** na 73, żeby zmienić kolejność sklepów.

Wszystkie dziewięć odcinków demonstracyjnych powstaje w kodzie. Paczka nie zawiera źródłowego nagrania spaceru, wag modeli ani danych do kalibracji. Odtwarzacz działa lokalnie, bez połączeń z siecią i bez analityki.

## Własny film

**Szybki podgląd.** Wybierz **Controls → Open video or .street scene** i wskaż film z dysku. Na początek sprawdzi się krótkie poziome nagranie MP4 ze spokojnego spaceru z kamerą skierowaną przed siebie. Po odczytaniu dziewięciu klatek pojawi się **VIDEO PROJECTION**. Boki kadru trafiają na ściany, dół na chodnik. Możesz ocenić ruch i kolory. Ulica pozostaje prosta, a głębię wyznacza kształt tej prostej sceny.

**Głębia z filmu.** Jeśli chcesz odtworzyć odległości między obiektami, przejdź do [instrukcji DA3](DEPTH.pl.md). Ta opcja wymaga komputera z CUDA. Gotowy plik `.street` otwórz tym samym przyciskiem. Model szacuje głębię. Ruchome obiekty, zakręty i cięcia montażowe mogą zostawić dziury.

**Save scene** zapisuje położenia i kolory punktów. Plik nie zawiera dźwięku, nazwy filmu ani samego wideo, ale może ujawniać osoby i miejsca z nagrania. Chroń go tak jak oryginał. Otworzysz go ponownie z panelu. Ustawienia są niezależne od sceny. **Demo** przywraca przykładową ulicę, a **Reset** przywraca domyślne parametry i początek trasy bez zmiany sceny.

| Kontrolka | Działanie |
|---|---|
| Speed | Przy 1,5 jednostki sceny na sekundę dojście do powstającego sklepu zajmuje około 18 sekund. |
| Dust density, Grain size, Dust colour | Gęstość pyłu, rozmiar i kolor drobin. Zmniejsz gęstość, żeby uzyskać delikatną mgłę. |
| Route seed | Liczba całkowita od 0 do 999999. Ta sama liczba i scena dają tę samą trasę. |
| Overhead view | Druga kamera. Na szerokim ekranie widoki są obok siebie, na wąskim jeden pod drugim. |
| Show labels | Wyłącz podpisy, licznik i znacznik kamery przed nagraniem. |

Do adresu pliku możesz dopisać `?seed=73&speed=1.2&density=0.04&size=1.5&color=76eedb&single&clean`. Usuń `single`, żeby przywrócić drugi widok, lub `clean`, żeby przywrócić podpisy. Po wczytaniu nowej sceny spacer rozpoczyna się od początku.

## Nagranie klipu

**Record 20 s · MP4** nagrywa 20 sekund bieżącego spaceru w 1920 × 1080, H.264, bez dźwięku. Zostaw kartę na wierzchu i poczekaj na zapis. Przeglądarka próbuje utrzymać 30 kl./s. Na wolniejszym sprzęcie może pomijać klatki. Jeśli przeglądarka nie obsługuje kodeka albo potrzebujesz dokładnie 600 klatek, skorzystaj z poniższego eksportu.

## Budowanie i eksport z kodu

Do uruchomienia dema wystarczy gotowy HTML. Jeśli chcesz zmienić kod, zainstaluj Node.js w wersji 22 lub nowszej. W folderze projektu wykonaj kolejno

```sh
npm ci
npm run build
npm test
```

Do testu w przeglądarce i eksportu klatka po klatce potrzebujesz też FFmpeg z libx264 dostępnego w PATH. Następnie wykonaj

```sh
npx playwright install chromium
npm run smoke
npm run export -- walk.mp4
npm run export -- custom.mp4 walk.street "seed=73&single&clean"
```

Drugi eksport zakłada, że masz zapisany plik `walk.street`. Wybieraj nowe nazwy plików wynikowych. Program zapisuje 600 tymczasowych klatek JPEG i usuwa je po kodowaniu. Przygotuj kilka GB wolnego miejsca. Zmienna `STREET_BROWSER` pozwala wskazać plik wykonywalny zgodnej przeglądarki Chromium. Jeśli nie odczytuje filmu, użyj zapisanej sceny.

## Jak działa ulica

- [sources.mjs](sources.mjs) pobiera kolory z przykładu lub filmu. [scene.mjs](scene.mjs) pakuje i sprawdza odcinki.
- [street.ts](street.ts) utrzymuje w scenie tylko najbliższe odcinki. Liczba startowa steruje losowaniem kolejnych fragmentów i ich odbić. Shader przesuwa drobiny z wirującej chmury na docelowe miejsca. Za kamerą w widoku z góry widać odwrotny ruch.
- [player.html](player.html) to szablon interfejsu. [build.mjs](build.mjs) łączy kod i licencję Three.js w jeden plik. Po zmianie źródeł ponownie wykonaj build.
- [reconstruct.py](reconstruct.py) wykorzystuje położenia kamer z DA3 i jedną wspólną skalę. Działa niezależnie od wcześniejszych prób z SHARP.

## Kiedy coś nie działa

Przy pustym ekranie sprawdź, czy otwierasz **Endless-Street.html** z dysku. Podgląd na GitHubie i szablon nie uruchamiają spaceru. Sprawdź WebGL 2 i akcelerację graficzną. Jeśli obraz się zacina, wyłącz drugą kamerę lub zmniejsz okno. Przy błędzie odczytu wideo spróbuj MP4 z H.264. Jeśli scena się nie otwiera, zapisz ją ponownie. Limit wynosi 64 MiB. Oryginały nagrań przechowuj osobno.

Inspiracja — [Splat & Pointcloud Philippa Henkela](https://www.instagram.com/p/Dg7m4HCo9g4/). W pliku HTML znajdziesz licencję MIT biblioteki Three.js. Dodatkowe narzędzia i wagi modeli mają własne warunki użycia. Korzystaj z nagrań, do których masz odpowiednie prawa.

## Licencje

Kod projektu i przykłady udostępniamy na licencji [MIT](LICENSE), a poradniki na [CC BY 4.0](LICENSE-DOCS.md). Sprawdź też [warunki korzystania z Three.js i narzędzi opcjonalnych](THIRD-PARTY.md).
