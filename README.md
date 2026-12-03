# BARA AI — GitHub + Vercel

BARA AI adalah web chat AI dengan UI Hand-Drawn, memakai Noxbai API (`deepseek-v4-pro`).

## Deploy ke Vercel

1. Upload seluruh isi folder project ini ke repository GitHub.
2. Buka https://vercel.com lalu pilih **Add New → Project**.
3. Import repository GitHub `bara-ai`.
4. Framework Preset: **Other**. Root Directory: `./`.
5. Buka **Environment Variables**, tambahkan:
   - Name: `NOXBAI_API_KEY`
   - Value: API key Noxbai milikmu (`sk-...`)
   - Environment: Production, Preview, Development
6. Klik **Deploy**.

Tidak perlu memasukkan API key ke file frontend, GitHub, atau `vercel.json`. `.gitignore` sudah mengabaikan `.env`.

## Jalankan lokal (opsional)

```bash
npm install
cp .env.example .env
```

Isi `NOXBAI_API_KEY` di `.env`, lalu:

```bash
npm start
```

Buka `http://localhost:3000`.

## Fitur

- Hand-Drawn responsive interface
- Chat AI melalui Noxbai `deepseek-v4-pro`
- System prompt dan temperature yang dapat diatur
- Riwayat percakapan tersimpan di browser (`localStorage`)
- Export dan import backup JSON
- Copy jawaban dan regenerate
- Tampilan blok kode dengan label bahasa, horizontal scroll, dan tombol Salin Kode

## Catatan keamanan

API key hanya disimpan sebagai Environment Variable di Vercel atau `.env` lokal. Jangan commit `.env`. Untuk deployment publik, pertimbangkan autentikasi, rate limiting, dan pembatasan biaya API. Riwayat chat saat ini disimpan di browser pengguna, bukan database cloud.