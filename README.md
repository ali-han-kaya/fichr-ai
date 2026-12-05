# Fichr AI — Fikirden Aksiyona

Fikir yakalama ve olgunlaştırma uygulaması. Bir fikri kaydeder, puanlar, kaynak
taraması yapar, eylem planına çevirir ve dışa aktarır. Arayüz Türkçe.

![Fichr AI — Fikirden Aksiyona](public/fichr-hero.png)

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

## Gereksinimler

- **Node.js >= 20.9** — Next.js 16 için alt sınır.
- **bun 1.x veya npm 10+** — bun: `bun install --frozen-lockfile`;
  npm: `npm install` (`bun.lock` kullanılmaz). `start` betiği bun çağırır;
  npm-only için [Sorun giderme](#sorun-giderme).
- **Prisma Client** — `bun x prisma generate` (npm: `npx prisma generate`)
  tsc ve build öncesi zorunlu.
- **SQLite** — ek veritabanı servisi gerekmez; veri `db/custom.db` dosyasında
  tutulur.
- **İsteğe bağlı:** analiz, araştırma ve plan için `.z-ai-config` (bkz.
  [AI kimliği](#ai-kimliği-z-ai-web-dev-sdk)).

## Kurulum

Node.js 20.9+ ve bun 1.x (veya npm 10+) ile:

```bash
bun install --frozen-lockfile
cp .env.example .env   # DATABASE_URL: .env.example
bun x prisma generate
bun x prisma db push
bun run dev            # http://localhost:3000
```

npm ile aynı adımlar: `npm install` · `npx prisma generate` ·
`npx prisma db push` · `npm run dev`.

`.env` **depoda izlenmiyor** (`.gitignore` korumalı); tek beklenen değişken
`DATABASE_URL`, örneği `.env.example` içinde.

Yakalama, listeleme, dışa aktarma ve istatistik bu adımlarla çalışır. **Analiz,
araştırma ve plan akışları ek olarak bir AI kimliği ister** — bkz.
[AI kimliği](#ai-kimliği-z-ai-web-dev-sdk).

## Kullanım

Uçtan uca akış (varsayılan adres <http://localhost:3000>):

1. `bun run dev` (npm: `npm run dev`) ile sunucuyu başlatın.
2. **Yeni Fikir Yakala** formunu doldurun: başlık (en az 3 karakter), açıklama
   (en az 10 karakter), kategori ve etiketler. Kaydedilen fikir `SPARK`
   aşamasında listeye düşer.
3. Listeden fikri seçin. **AI Analiz → Analizi Başlat** puanları ve önerileri
   üretir; **Araştırma → Canlı Araştırma Başlat** kaynakları toplar;
   **Aksiyon Planı** 30/60/90 günlük planı oluşturur. Bu üç adım AI kimliği
   ister; kimlik yoksa uygulamanın geri kalanı çalışır.
4. **Föy İndir (.md)** ile markdown dosyasını indirin; **PDF olarak Kaydet**
   yazdırma penceresini açar.
5. **Toplam Fikir**, **Aksiyona Hazır** ve **Ortalama Skor** kartları güncel
   durumu gösterir.

Fikri API'den oluşturmak için tek curl örneği:

```bash
curl -sS -X POST http://localhost:3000/api/ideas \
  -H 'Content-Type: application/json' \
  -d '{
    "title": "Kahve aboneliği",
    "description": "Yerel kavuruculardan aylık kahve aboneliği fikri.",
    "category": "Ürün",
    "tags": "abonelik, kahve"
  }'
```

Yanıt `201` ve (kısaltılmış)
`{"idea":{"id":"...","title":"...","stage":"SPARK","analysis":null,"plan":null,"research":[]}}`
olur. `title` 3–120, `description` 10–4000 karakter; `category` (en fazla 60)
ve `tags` (en fazla 300) isteğe bağlıdır. Eksik ya da kısa alan `400` ve Türkçe
hata mesajı döner.

## Güvenlik

> Bu uygulama **kimlik doğrulaması olmayan** bir demo'dur.

- **Hesap, oturum ve rol yoktur.** API'de `Authorization` kontrolü yapılmaz.
- **Fikirler herkese açıktır.** Aynı sunucuyu kullanan herkes tüm fikirleri
  listeler; herkes fikir oluşturabilir, düzenleyebilir ve silebilir
  (`DELETE /api/ideas/[id]`).
- **Origin/CSRF kontrolü yoktur.** API uçları tarayıcı dışından doğrudan
  çağrılabilir; yabancı bir sayfadan gelen istekler ayrıca doğrulanmaz.
- **Kişisel veya gizli veri girmeyin.** Uygulamayı herkese açık bir demo olarak
  kullanın.
- **AI anahtarınızı paylaşmayın.** Anahtar tanımlıysa analiz/araştırma/plan
  uçları sizin adınıza çalışır.
- **Veritabanı** tek SQLite dosyasıdır (`db/custom.db`) ve repoda izlenmez.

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
tests            platform runtime testleri (3 betik; uygulama testi değil)
deploy/          Vercel'e çıkacak sürüm (aşağıya bakın)
```

`tests/` yalnız `.zscripts` Python/SQLite runtime betiklerini sınar; uygulama veya API testi değildir.

`.zscripts/`, `Caddyfile` ve `mini-services/` yalnız barındırma/platform içindir; yerel kurulumda gerekmez.

## `deploy/` — Vercel sürümü

Bu depoda **iki çalışma biçimi** var. Karışmasın diye ikisi de burada, tek yerde:

| | kök dizin (bu README) | `deploy/` |
|---|---|---|
| Amaç | yerel geliştirme | Vercel production |
| Veritabanı | SQLite (`prisma/schema.prisma` → `sqlite`) | PostgreSQL + Neon pooled (`deploy/prisma/schema.prisma`) |
| Paket yöneticisi | bun (`bun.lock`) | npm (`package-lock.json`) |
| Çalıştırma | `bun run dev` | Vercel kendi derler |

**Neden ayrı?** Vercel'in sunucusuz ortamında SQLite dosyası yaşamaz; kalıcı disk yoktur.
Bu yüzden Vercel sürümü PostgreSQL ister. Aynı kod, farklı veri katmanı.

**Vercel'de yapılacak tek ayar:** projeyi bu depoya bağlarken
**Root Directory = `deploy`** seçin. Vercel gerisini `deploy/vercel.json` ve
`deploy/package.json` üzerinden yürütür.

Adım adım anlatım: [`deploy/README.md`](deploy/README.md).

`deploy/` klasörü kendi `src/`, `public/` ve `prisma/` kopyasını taşır — Vercel
tek başına derleyebilsin diye. Kök dizindeki değişiklikler `deploy/`'a
**otomatik geçmez**; bir düzeltmeyi iki yerde de yapmanız gerekir.

## Doğrulama

Node.js 20.9+ ve bun/npm ortamında:

```bash
bun x prisma generate   # ön koşul: Prisma istemcisi (tsc + next build)
npx tsc --noEmit        # 0 hata
bun run build           # next build + standalone kopyası
```

npm eşdeğeri: `npx prisma generate` · `npx tsc --noEmit` · `npm run build`.

`next.config.ts` içinde `typescript.ignoreBuildErrors` **tanımlı değil**;
`next build` tip kontrolünü de çalıştırır (log: `Running TypeScript ...`).
Alan geri eklenirse build yalnız derler ve tip hataları görünmez.

## Sorun giderme

| Belirti | Neden | Çözüm |
|---|---|---|
| `bun: command not found` | bun kurulu değil | npm ile devam edin: `npm install`, `npx prisma generate`, `npx prisma db push`, `npm run dev`; `start` için aşağıdaki nota bakın. |
| `@prisma/client did not initialize yet` veya `TS2305: ... 'PrismaClient'` | `prisma generate` çalışmamış | `bun x prisma generate` (npm: `npx prisma generate`) |
| `P2021` / `no such table` | Şema veritabanına uygulanmamış | `bun x prisma db push` (npm: `npx prisma db push`) |
| `P1012: Environment variable not found: DATABASE_URL` | `.env` yok | `cp .env.example .env` |
| `Unable to open the database file` (`bun run start` sonrası API 500) | Standalone sunucu `.next/standalone`'a geçer; göreli `DATABASE_URL` çözülmez | `bun run dev`; üretim için aşağıdaki nota bakın. |
| AI uçları `502` | `.z-ai-config` yok veya geçersiz | [AI kimliği](#ai-kimliği-z-ai-web-dev-sdk) bölümündeki dosyayı oluşturun; `baseUrl` `/v1` ile bitmeli |
| `429` | Limiter: kova başına dakikada 8 istek | `Retry-After` saniyesi kadar bekleyin; kova `x-forwarded-for`'un ilk adresidir |
| Port 3000 kullanımda | Başka bir süreç dinliyor | `npx next dev -p 3001` veya 3000'i boşaltın |

**Standalone / npm notu**

`start` betiği `bun .next/standalone/server.js` çağırır; npm-only ortamda
`npm run start` `bun: command not found` verir. Aşağıdaki komut hem bunu hem de
göreli `DATABASE_URL`'in 500 vermesini çözer:

```bash
NODE_ENV=production DATABASE_URL="file:$PWD/db/custom.db" node .next/standalone/server.js
```

`DATABASE_URL`'i satır içinde verdiğinizde rebuild gerekmez.
`.next/standalone/.env` build sırasında kopyalanır; kök `.env`'i değiştirdikten
sonra yeniden `bun run build` (veya `npm run build`) gerekir.

## Lisans

MIT — bkz. `LICENSE`.
