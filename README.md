# Mercusuar Terakhir — Make the best survival game

[![Mercusuar Terakhir](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/ibrahimalghifari2325-wq/survival-game-entry/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/ibrahimalghifari2325-wq/survival-game-entry/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

**Mercusuar Terakhir** — Darma, penjaga mercusuar, bertahan hidup 5 hari 5 malam
sendirian di Pulau Karang, sebuah pulau karang kecil di Indonesia. Siang hari ia
mengumpulkan kayu apung, kelapa, ikan dan batu, membangun pondok dan api unggun,
dan menjaga lampu mercusuar tetap menyala. Malam hari, babi hutan mengintai
perkemahan untuk mencuri makanan, dan ombak badai menghantam pantai rendah.

## Cara bermain

- **WASD / panah** — bergerak
- **E (tahan)** — mengumpulkan kayu, kelapa, ikan, batu, tali di dekatnya
- **Q** — buka menu bangun (api unggun, pondok, perbaiki lampu, buat obor)
- **F** — makan kelapa / ikan
- **Spasi** — kibaskan obor untuk mengusir babi hutan
- **P** — jeda

Bertahanlah 5 hari. Lapar terkuras lebih cepat di malam hari; kalau lampu padam,
malam lebih gelap dan babi hutan lebih berani. Pondok mengurangi rasa lapar di
malam hari. Ombak badai hanya aman di atas batu tinggi dekat mercusuar.

## Menjalankan game

```sh
node serve.ts
# buka http://localhost:8080
```

Game statis murni (vanilla JS + canvas, tanpa library): semua gambar digambar
dengan kode dan semua suara disintesis dengan WebAudio. Tidak ada permintaan
jaringan.

## Struktur kode

- `game/src/config.js` — semua angka penyeimbang game
- `game/src/random.js` — angka acak berbibit (seeded) untuk adegan deterministik
- `game/src/input.js` — keyboard dan mouse
- `game/src/world.js` — keadaan dunia, siklus siang/malam, rasa lapar, lampu
- `game/src/player.js` — gerak, mengumpulkan, makan, obor
- `game/src/craft.js` — resep bangun dan perbaikan
- `game/src/threat.js` — babi hutan dan ombak badai
- `game/src/render.js` — semua gambar: langit, laut, pulau, sinar mercusuar, HUD
- `game/src/audio.js` — suara WebAudio (ombak, camar, angin, babi, api)
- `game/src/shots.js` — empat adegan screenshot deterministik
- `game/src/main.js` — boot, loop utama, layar judul/jeda/menang/kalah
