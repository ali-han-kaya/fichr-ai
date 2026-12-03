# Fichr AI — Fikirden Aksiyona

Fikir yakalama ve olgunlaştırma uygulaması. Bir fikri kaydeder, puanlar, kaynak
taraması yapar, eylem planına çevirir ve dışa aktarır. Arayüz Türkçe.

> Bu README'deki her teknik bilgi depodan **ölçülerek** yazıldı (dosya yolları ve
> sürümler `package.json`, `prisma/schema.prisma`, `src/` üzerinden doğrulandı).

## Fikir yaşam döngüsü

`SPARK` → `RESEARCHED` → `ANALYZED` → `READY`

Aşama `Idea.stage` alanında **metin** olarak tutulur (`schema.prisma:2`).

## Ne yapar

| Adım | Ne olur | Veri |
|---|---|---|
| Yakalama | Başlık, açıklama, kategori, etiket | `Idea` |
| Analiz | Puan + yenilik / uygulanabilirlik / pazar / risk + güçlü-zayıf yön + öneri | `Analysis` |
| Araştırma | Sorgu, özet ve kaynak listesi (başlık, URL, alıntı, alan adı, tarih) | `ResearchRun` + `Source` |
| Plan | Fikri eylem planına çevirir | `Plan` |
| Dışa aktarma | Dosya olarak çıkarır | `src/app/api/ideas/[id]/export/route.ts` |
| İstatistik | Toplam sayılar | `src/app/api/stats/route.ts` |

## Teknoloji

Ölçülen sürümler (`package.json`):

| Paket | Sürüm |
|---|---|
| Next.js | `^16.1.1` |
| React | `^19.0.0` |
| TypeScript | `^5` |
| Tailwind CSS | `^4` (`@tailwindcss/postcss`) |
| Prisma / `@prisma/client` | `^6.11.1` |
| Zod | `^4.0.2` |
| framer-motion | `^12.23.2` |
| next-themes | `^0.4.6` |

Veritabanı: **SQLite** (Prisma `provider = "sqlite"`).

## API rotaları

```
GET/POST      /api/ideas
GET/PATCH/DELETE /api/ideas/[id]
POST          /api/ideas/[id]/analyze
POST          /api/ideas/[id]/research
POST          /api/ideas/[id]/plan
GET           /api/ideas/[id]/export
GET           /api/stats
```

## Kurulum

```bash
bun install            # veya: npm install
cp .env.example .env   # yoksa: DATABASE_URL="file:./dev.db" yaz
bunx prisma generate
bunx prisma db push
bun run dev            # http://localhost:3000
```

`.env` **depoda izlenmiyor** (`.gitignore` korumalı). Yalnız `DATABASE_URL` beklenir.

## Betikler

| Betik | Ne yapar |
|---|---|
| `dev` | `next dev -p 3000`, çıktı `dev.log`'a |
| `build` | `next build` + standalone için statik/public kopyası |
| `start` | `bun .next/standalone/server.js` |
| `lint` | `eslint .` |
| `db:push` / `db:generate` / `db:migrate` / `db:reset` | Prisma komutları |

## Dizinler

```
src/app          sayfalar + API rotaları
src/components/fichr   arayüz bileşenleri (17 dosya)
src/hooks        veri kancaları
src/lib          yardımcılar
prisma           şema
examples         örnekler (websocket)
tests            kabuk testleri (3 betik)
```

## Lisans

MIT — bkz. `LICENSE`.

## Durum

Çalışma günlüğü `worklog.md` dosyasında. Depoda izlenmeyen değişiklikler
bulunabilir; yayın öncesi `git status` ile bakılmalı.
