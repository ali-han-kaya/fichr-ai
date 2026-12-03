# Fichr AI — Fikirden Aksiyona

Fikir yakalama ve olgunlaştırma uygulaması. Bir fikri kaydeder, puanlar, kaynak
taraması yapar, eylem planına çevirir ve dışa aktarır. Arayüz Türkçe.

> Bu README'deki her teknik bilgi depodan **ölçülerek** yazıldı (dosya yolları ve
> sürümler `package.json`, `prisma/schema.prisma`, `src/` üzerinden doğrulandı).

## Fikir yaşam döngüsü

`SPARK` → `RESEARCHED` → `ANALYZED` → `READY`

Aşama `Idea.stage` alanında **metin** olarak tutulur (`schema.prisma:19`).

## Ne yapar

| Adım | Ne olur | Veri |
|---|---|---|
| Yakalama | Başlık, açıklama, kategori, etiket | `Idea` |
| Analiz | Puan + yenilik / uygulanabilirlik / pazar / risk + güçlü-zayıf yön + öneri | `Analysis` |
| Araştırma | Sorgu, özet ve kaynak listesi (başlık, URL, alıntı, alan adı, tarih) | `ResearchRun` + `Source` |
| Plan | Fikri eylem planına çevirir | `Plan` |
| Dışa aktarma | JSON `{ markdown, filename }` döndürür; arayüz `.md` dosyası indirir | `src/app/api/ideas/[id]/export/route.ts` |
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
cp .env.example .env   # DATABASE_URL="file:../db/custom.db"
bun x prisma generate
bun x prisma db push
bun run dev            # http://localhost:3000
```

`.env` **depoda izlenmiyor** (`.gitignore` korumalı). Veritabanı için yalnız
`DATABASE_URL` beklenir.

Yakalama, listeleme, dışa aktarma ve istatistik bu adımlarla çalışır. **Analiz,
araştırma ve plan akışları ek olarak bir AI kimliği ister** — bkz.
[AI kimliği](#ai-kimliği-z-ai-web-dev-sdk).

## AI kimliği (`z-ai-web-dev-sdk`)

Analiz, araştırma ve plan adımları `z-ai-web-dev-sdk` (`package.json`, `^0.0.18`)
üzerinden çalışır. Kimlik tanımlı değilse bu üç akış **502** döner; uygulamanın
geri kalanı (yakalama, listeleme, dışa aktarma, istatistik) çalışmaya devam eder.

| Akış | Rota | SDK çağrısı | Kimlik yoksa |
|---|---|---|---|
| Analiz | `src/app/api/ideas/[id]/analyze/route.ts` | `chat.completions.create` (`src/lib/llm.ts`) | 3 deneme sonrası `502` `{"error":"Analiz sağlanamadı, lütfen tekrar dene"}` |
| Araştırma | `src/app/api/ideas/[id]/research/route.ts` | `functions.invoke('web_search')` | `502` `{"error":"Araştırma sağlanamadı, lütfen tekrar dene"}` |
| Plan | `src/app/api/ideas/[id]/plan/route.ts` | `chat.completions.create` (`src/lib/llm.ts`) | `502` `{"error":"Plan sağlanamadı, lütfen tekrar dene"}` |

Üç rota da **kova başına** dakikada **8** istekle sınırlıdır
(`src/lib/rate-limit.ts`; `key`: `analyze` / `research` / `plan`). Kova anahtarı
istemcinin `x-forwarded-for` başlığındaki **ilk** adrestir; başlık yoksa tüm
istemciler tek `local` kovasını paylaşır. Sayaçlar süreç belleğindedir:
yeniden başlatma ya da ikinci bir örnek kovaları sıfırdan başlatır.

### `.z-ai-config`

SDK kimliği bir JSON dosyasından okunur. Arama sırası
(`z-ai-web-dev-sdk@0.0.18`, `dist/index.js`):

1. `./.z-ai-config` (proje kökü)
2. `~/.z-ai-config`
3. `/etc/.z-ai-config`

```json
{
  "baseUrl": "https://<servis-adresi>/v1",
  "apiKey": "<anahtar>",
  "chatId": "<isteğe bağlı>",
  "userId": "<isteğe bağlı>"
}
```

- `baseUrl` **`/v1` ile bitmeli**; SDK istekleri `Authorization: Bearer <apiKey>`
  başlığıyla atar.
- Dosya yoksa ya da `baseUrl`/`apiKey` boşsa SDK şu hatayı fırlatır:
  `Configuration file not found or invalid. Please create .z-ai-config in your project, home directory, or /etc.`
- `.z-ai-config` **depoda izlenmiyor** (`.gitignore`). Anahtarı commit'lemeyin;
  kişisel makinede `~/.z-ai-config` kullanmak proje kökünü temiz tutar.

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
tests            kabuk testleri (3 betik)
```

## Doğrulama

```bash
bun x prisma generate   # ön koşul: Prisma istemcisi (tsc + next build)
npx tsc --noEmit        # 0 hata
bun run build           # next build + standalone kopyası
```

`next.config.ts` içinde `typescript.ignoreBuildErrors` **tanımlı değil**;
`next build` tip kontrolünü de çalıştırır (log: `Running TypeScript ...`).
Alan geri eklenirse build yalnız derler ve tip hataları görünmez.

## Lisans

MIT — bkz. `LICENSE`.
