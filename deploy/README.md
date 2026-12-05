# Fichr AI — Fikirden Aksiyona

Fikirlerini yakala, yapay zekâ ile analiz et, canlı web araştırmasıyla doğrula ve uygulanabilir bir aksiyon planına dönüştür. Tüm arayüz Türkçedir.

**Özellikler:** fikir yakalama formu · AI Analiz (5 boyutlu puan + radar grafiği) · Canlı Araştırma (kaynak linkleriyle) · 30/60/90 günlük Aksiyon Planı · fikir düzenleme · komut paleti (⌘K / Ctrl+K) · föy (.md) indirme · yazdırma/PDF · açık-gri (dark) tema · mobil uyumlu.

---

## Vercel'e Deploy (adım adım)

> Gerekenler: ücretsiz bir GitHub hesabı ve ücretsiz bir Vercel (Hobby) hesabı. Kod için hiçbir kurulum gerekmez; veritabanı Vercel üzerinden ücretsiz eklenir.

1. **Depoyu hazırlayın:** Bu klasör `fichr-ai` deposunun `deploy/` dizinidir; ayrı bir GitHub deposu oluşturmayın. Vercel'e `ali-han-kaya/fichr-ai` deposunu bağlayın.

2. **Vercel'de proje oluştur:** [vercel.com](https://vercel.com) → *Add New...* → *Project* → GitHub'ı bağla → `fichr-ai` deposunu seç → *Import*. **Root Directory → Edit → `deploy`** seçin; bu adım atlanırsa kök dizindeki SQLite/bun sürümü derlenir.

3. **Veritabanı ekle (zorunlu):** Proje sayfasında **Storage** sekmesi → *Create Database* → **Neon (Postgres)** → *Connect to project*. `DATABASE_URL` (pooled) otomatik eklenir. Neon Console → **Connect** → **Direct** adresini kopyalayıp *Settings → Environment Variables* bölümüne `DATABASE_URL_UNPOOLED` olarak ekleyin (Production **ve** Preview). Bu adres `prisma migrate deploy` için gerekir.

4. **Deploy:** *Deploy* butonuna basın. Build sırası: `prisma generate` → `prisma migrate deploy` → `next build`. `DATABASE_URL_UNPOOLED` tanımlıysa tablolar Neon'a uygulanır; ~2-3 dakika sonra siteniz `https://<proje-adı>.vercel.app` adresinde yayında.

5. **AI/araştırma anahtarları (opsiyonel):** *Settings → Environment Variables* bölümüne `AI_API_KEY` ve `TAVILY_API_KEY` ekleyin (Production **ve** Preview) → **Redeploy** yapın. Anahtarsız fikir ekleme, listeleme, düzenleme ve dışa aktarma çalışır; AI ve canlı araştırma butonları neyin eksik olduğunu açıklar. Ayrıntılar aşağıdaki tabloda.

> **CLI alternatifi:** `npm i -g vercel` → `cd deploy` → `vercel` (ilk seferde giriş ister) → üretim için `vercel --prod`. Git entegrasyonunda **Root Directory = `deploy`** ayarını yine de yapın; ortam değişkenlerini `vercel env add <AD>` ile veya panelden ekleyin.

---

## Ortam Değişkenleri

| Değişken | Zorunlu | Açıklama |
|---|---|---|
| `DATABASE_URL` | **Evet** | PostgreSQL bağlantısı. Vercel → Storage → Neon ile ücretsiz gelir. Neon'un **"pooled"** bağlantı adresini kullanın. |
| `DATABASE_URL_UNPOOLED` | **Evet** | Neon **direct** bağlantısı; `prisma migrate deploy` için. Production **ve** Preview ortamlarına ekleyin. |
| `AI_API_KEY` | Hayır | OpenAI uyumlu API anahtarı (OpenAI, OpenRouter, Groq, Together...). **AI Analiz** ve **Aksiyon Planı** aktif olur. `OPENAI_API_KEY` adı da kabul edilir. |
| `AI_BASE_URL` | Hayır | Sağlayıcı adresi; varsayılan `https://api.openai.com/v1`. OpenRouter vb. için değiştirin. |
| `AI_MODEL` | Hayır | Model adı; varsayılan `gpt-4o-mini`. |
| `TAVILY_API_KEY` | Hayır | [tavily.com](https://tavily.com) ücretsiz anahtarı → **Canlı Araştırma** (8 kaynak + Türkçe özet) aktif olur. |
| `TRUSTED_PROXY_HOPS` | Hayır | Rate limiter'ın `x-forwarded-for` zincirinde sağdan güvendiği proxy sayısı (varsayılan `0`, fail-closed). Vercel'de platform başlığı kullanılır; doğrudan/özel kurulumda proxy sayınıza göre ayarlayın, proxy yoksa `0` bırakın. |
| `NEXT_PUBLIC_SITE_URL` | Hayır | Sosyal medya önizleme (OG) için site adresi; deploy URL'nizi yazın. |

Örnek dosya: `.env.example`. Anahtarsız deploy **çalışır** — ne çalışıp ne çalışmayacağı aşağıda.

### Anahtar yokken / anahtar varken

| Özellik | Anahtarsız | `AI_API_KEY` | `+ TAVILY_API_KEY` |
|---|---|---|---|
| Fikir ekleme, listeleme, düzenleme, silme | ✅ | ✅ | ✅ |
| Komut paleti (⌘K), radar grafiği, föy (.md) indirme, yazdırma | ✅ | ✅ | ✅ |
| AI Analiz (5 puan + özet) | ℹ️ mesaj | ✅ | ✅ |
| Aksiyon Planı (30/60/90 gün) | ℹ️ mesaj | ✅ | ✅ |
| Canlı Araştırma (kaynaklar + özet) | ℹ️ mesaj | ℹ️ mesaj | ✅ |

ℹ️ = buton, neyin eksik olduğunu ve nasıl açılacağını açıklayan net bir Türkçe mesaj gösterir; uygulama kırılmaz.

---

## Veri ve Gizlilik (lütfen okuyun)

- **Giriş/kayıt yoktur:** Siteye giren herkes **aynı fikir listesini** görür ve değiştirebilir. Bu bir demo/test uygulamasıdır — kişisel ya da gizli bilgi **girmeyin**.
- **Hız sınırı:** Kötüye kullanımı önlemek için AI uçları (analiz/araştırma/plan) güvenilir istemci IP'si başına dakikada 8 isteğe sınırlıdır; Vercel platform başlığı, diğer kurulumlarda `TRUSTED_PROXY_HOPS` kullanılır.
- **Paket temizlenmiştir:** Bu pakette kişisel veri yoktur — gerçek `.env` dosyası, yerel veritabanı, geliştirme günlüğü ve git geçmişi bilinçli olarak çıkarıldı; veritabanı deploy'da boş oluşur.
- **Anahtarlarınızı koruyun:** `.env` dosyasını asla repoya eklemeyin (`.gitignore` hazır gelir). API anahtarınız varsa faturalanabilir kullanım anlamına gelir — Vercel'in IP sınırı + sağlayıcı limitleri birlikte korur.

---

## Yerel Geliştirme

```bash
npm install
cp .env.example .env    # değerleri doldurun (DATABASE_URL için Neon ücretsiz plan yeterli)
npm run db:push         # tabloları oluştur
npm run dev             # http://localhost:3000
```

## Sorun Giderme

| Belirti | Çözüm |
|---|---|
| `P1001: Can't reach database server` | `DATABASE_URL` içinde `sslmode=require` olsun; Neon "**pooled**" adresini kullanın. |
| `P2021: Table does not exist` | Deploy logunda `prisma migrate deploy` adımını kontrol edin; `DATABASE_URL_UNPOOLED` Production/Preview'da tanımlı mı? |
| AI butonları "devre dışı" diyor | İlgili ortam değişkenini ekledikten sonra Vercel'de **Redeploy** yapın; env değişikliği yeniden deploy gerektirir. |
| Build'de `prisma generate` hatası | Loglardaki ilk hataya bakın; Node sürümü 20.9+ olmalı (Vercel varsayılanı uygundur). |

## Teknoloji

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · shadcn/ui · Prisma + PostgreSQL · TanStack Query · Recharts · Framer Motion · next-themes (açık/koyu tema).
