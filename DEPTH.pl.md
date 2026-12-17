# Od spaceru do sceny z głębią

[English](DEPTH.md) · [Powrót do odtwarzacza](README.pl.md)

Ta eksperymentalna opcja szacuje głębię z krótkiego nagrania na komputerze z kartą NVIDIA i CUDA. Do dema ani szybkiego podglądu nie potrzebujesz żadnej z tych instalacji.

## Przygotowanie

Wybierz 5–10 sekund ciągłego spaceru wzdłuż ulicy z wyraźnymi detalami. Skieruj kamerę przed siebie, utrzymuj poziomy horyzont i unikaj zoomu. Program domyślnie wybiera 12 widoków. Na kolejnych ujęciach muszą się powtarzać te same obiekty.

Przygotuj Python 3.12, Git i zgodny sterownik NVIDIA. Poniższe polecenia tworzą osobne środowisko w Linuksie z CUDA 12.8. Przy pierwszym uruchomieniu komputer pobierze oprogramowanie i [wagi DA3-BASE](https://huggingface.co/depth-anything/DA3-BASE). Zapewnij kilka GB wolnego miejsca. Film pozostaje na dysku, nie potrzebujesz klucza API.

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -U pip
python -m pip install torch==2.8.0 torchvision==0.23.0 xformers==0.0.32.post2
python -m pip install addict "git+https://github.com/ByteDance-Seed/Depth-Anything-3.git@3d835ec1a5802d64a8b8b15f817a1ab54809bfe4"
python -m pip check
python reconstruct.py input.mp4 walk.street
```

Otwórz **Endless-Street.html → Controls → Open video or .street scene** i wskaż **walk.street**. W panelu pojawi się **LOCAL SCENE** i liczba odcinków. Przy kolejnym uruchomieniu użyj nowej nazwy. Program usuwa tymczasowe klatki po zakończeniu pracy. Chroń plik sceny, jeśli zawiera szczegóły pozwalające rozpoznać ludzi lub miejsca.

## Skąd bierze się głębia?

1. OpenCV wybiera klatki w równych odstępach. DA3 przetwarza je razem z parametrem rozdzielczości 504. Z wyniku bierzemy kolory, głębię, parametry obiektywu i położenia kamer.
2. Skrypt umieszcza piksele w przestrzeni, przelicza ich pozycje względem pierwszej kamery i ustawia kierunek marszu wzdłuż dodatniej osi Z. Jednym przelicznikiem dla całej trasy ustawiamy medianę głębi na osiem jednostek sceny. To umowna skala, bez pomiarów w metrach.
3. Zostają punkty o lokalnej głębi od 0,3 do 12 jednostek wewnątrz prostego korytarza. Od Z = 2 tniemy go na odcinki długości czterech jednostek. Odrzucamy odcinki z mniej niż 5000 punktów. Z pozostałych wybieramy do 140 000 punktów na odcinek. Potrzebne są co najmniej dwa odcinki.
4. Przeglądarka losuje kolejność i czasem odbija fragment w lustrze. Szyldy mogą się powtarzać. Scena nie zachowuje migotania świateł z oryginału.

Ta wersja używa jednej partii zdjęć i pozycji kamer z modelu. Film badawczy łączył wiele partii przez śledzenie szczegółów obrazu, więc wyniki będą się różnić. Gdy zabraknie pamięci, dopisz `--views 6`. Jeśli kamera za mało się przesuwa, wybierz dłuższy spacer. Przy dziurach i skrętach wybierz krótszy, prosty fragment. Jeśli dekoder odmawia współpracy, spróbuj MP4 z H.264.

## Format pliku i testy

Na początku są cztery znaki ASCII `EST1`, następnie długość nagłówka w bajtach jako uint32 little-endian, nagłówek JSON w UTF-8 i rekordy punktów. Pola nagłówka to `length: 4`, `stride: 16` i `slabs`. Każdy odcinek zawiera `z`, `start` (indeks punktu), `count` i `axis: [0,0]`. Jeden punkt zajmuje 16 bajtów. Trzy liczby float32 little-endian opisują położenie (X w prawo, Y w dół, Z do przodu), trzy bajty zawierają kolor RGB, a ostatni bajt służy do wyrównania. Odtwarzacz przyjmuje od 2 do 64 odcinków w pliku do 64 MiB.

Testy na procesorze uruchom w osobnym czystym środowisku poleceniami `python -m pip install -r requirements.txt` i `python -m unittest -v`. Sprawdzają symulowane pozycje kamer, skalę, błędne dane i format zapisu. Nie pobierają modelu ani nie testują jego predykcji. Dla innych konfiguracji GPU sprawdź [instrukcję projektu DA3](https://github.com/ByteDance-Seed/Depth-Anything-3).
