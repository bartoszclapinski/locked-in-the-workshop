# fonts

The fonts of the TV and the phones, as in `docs/design/`. Vite serves this folder at `/fonts/`, and the build copies it with the licenses.

| File            | Made from                               | Weights    | License           |
| --------------- | --------------------------------------- | ---------- | ----------------- |
| `fredoka.woff2` | `Fredoka[wdth,wght].ttf`, version 2.001 | 600 to 700 | `OFL-Fredoka.txt` |
| `rubik.woff2`   | `Rubik[wght].ttf`, version 2.300        | 400 to 600 | `OFL-Rubik.txt`   |

Both have the SIL Open Font License 1.1. A license has to stay next to its font, also in the built game.

## What is changed

`make_fonts.py` makes both files from the originals:

- Only the Latin letters of Europe, the separate marks, the digits and the signs of texts stay. Hebrew, Cyrillic and Arabic go away.
- Only the weights of the table stay, and Fredoka has its normal width.
- **Fredoka gets ready letters Ą Ć Ę Ń Ś Ź Ż ą ć ę ń ś ź ż.** The original has only the letter and the mark, which every browser would have to put
  together by itself. The script puts them together at the place the font itself gives to the mark.

## Making them again

The game never needs this. It takes Python 3.12 and a virtual environment outside the repository (`<temp>` is any folder):

```bash
python -m venv <temp>/venv
<temp>/venv/Scripts/python -m pip install fonttools==4.63.0 brotli==1.2.1
<temp>/venv/Scripts/python -I assets/fonts/make_fonts.py <temp>/originals assets/fonts
```

`<temp>/originals` has the two originals under their own names, from the repository [google/fonts](https://github.com/google/fonts):

| Original                 | Commit                                     | Folder        |
| ------------------------ | ------------------------------------------ | ------------- |
| `Fredoka[wdth,wght].ttf` | `9fafeffb0e3eb30a65af162335a04498692279f8` | `ofl/fredoka` |
| `Rubik[wght].ttf`        | `e09ebe46ba39be6077deb3fe9a866fce278bb9f8` | `ofl/rubik`   |

The script gives the same bytes every time. Another SHA-256 means another original or another version of a tool:

| SHA-256                                                            | File                     |
| ------------------------------------------------------------------ | ------------------------ |
| `2ba02e68b152868aef9ba28e24b3648c7d457fe6f25c761f2c2c53fb61a73fc8` | `Fredoka[wdth,wght].ttf` |
| `1b3a7437ba2af80e465e773ed60c5036d1ba6ace492d89046dbcf18fb31e4e88` | `Rubik[wght].ttf`        |
| `7d53e45fc15d98c83952818c45afb044d059e9d21b0f6443b9303bfb1e8faedf` | `fredoka.woff2`          |
| `7f51f90bb3ba41e4f39e242448dedcb80418aff94cd7575ab57039f17abf5127` | `rubik.woff2`            |
