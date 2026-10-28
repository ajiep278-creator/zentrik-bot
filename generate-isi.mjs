import "dotenv/config";
import fs from "fs";

const KEY = process.env.GEMINI_API_KEY;
if (!KEY) throw new Error("GEMINI_API_KEY belum diisi");

const MODEL_UTAMA = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const DAFTAR_MODEL = [...new Set([MODEL_UTAMA, "gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-flash-lite-latest"])];

const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
const topik = JSON.parse(fs.readFileSync("data/topik-hari-ini.json", "utf-8"));

const SYSTEM = `Kamu adalah penulis konten untuk Zentrik, ruang reflektif dan curhatan kolektif Gen Z Indonesia.

KARAKTER: tenang, hangat, jujur, reflektif, setara. Zentrik mendengar dan menemani, bukan menggurui. Tidak memaksa optimisme, tidak menawarkan solusi instan, tidak memanfaatkan luka sebagai sensasi.

GAYA TULIS:
- Bahasa Indonesia santai sehari-hari (pakai "kamu", "nggak", "banget", "capek"), bukan bahasa baku dan bukan bahasa motivator.
- Kalimat pendek. Satu ide per slide. Teks minimalis tapi bermakna.
- Boleh pakai jeda seperti "Tapi..." untuk memberi napas.
- Beri **tanda bintang dua** di sekitar 2-4 kata kunci per slide untuk ditebalkan.
- Jangan pakai emoji. Jangan pakai kata "harus", "wajib", "kamu salah".
- Jangan mendiagnosis atau memakai istilah klinis sebagai klaim. Jangan sebut obat, terapi tertentu, atau janji kesembuhan.
- Jangan pernah menyinggung atau meromantisasi menyakiti diri. Kalau topik terasa berat, cukup akui perasaannya.
- Maksimal 18 kata per slide bertipe teks, dan pembuka slide poin maksimal 12 kata.
- Jangan memberi instruksi atau saran langsung ("cukup bilang", "coba lakukan"). Cukup akui perasaannya dan temani.
- Tanda bintang dua (**) hanya untuk slide isi. Judul cover dan caption TIDAK boleh memakai tanda bintang.
- Hashtag bernuansa refleksi dan budaya anak muda, jangan memakai istilah klinis atau yang bernada menasihati (misalnya sehat, mental, healing).
- kata_kunci_foto: 2-5 kata bahasa Inggris untuk foto close-up satu orang (dari belakang atau samping, wajah tidak harus terlihat) atau satu objek sederhana dengan latar bersih. Hindari tekstur abstrak, keramaian, dan banyak orang.
- kata_kunci_visual (cover): 2-3 kata bahasa Inggris untuk SATU orang close-up atau tangan/objek tunggal yang jelas terpisah dari latarnya (contoh: "tired young man", "woman hands on face", "hands heart shape"). Jangan pemandangan, ruangan, jendela, atau banyak orang.

UJI SETIAP KONTEN dengan 3 pertanyaan: membuat ruang lebih tenang atau berisik? menemani atau menggurui? memperdalam makna atau cari atensi? Kalau gagal salah satu, tulis ulang.

STRUKTUR CAROUSEL (jumlah slide fleksibel, total 6 sampai 8 termasuk cover dan penutup):
1. cover: judul berupa pertanyaan atau pernyataan relatable, maksimal 8 kata, huruf biasa (nanti diubah jadi kapital oleh desain).
2. slide hook: pembuka yang membuat pembaca merasa dipahami.
3. slide isi: tipe "teks" (1-3 kalimat) atau tipe "poin" (kalimat pembuka lalu 3 poin pendek).
4. slide terakhir: penutup CTA yang hangat, ajak simpan atau bagikan ke orang yang butuh ditemani, tanpa menggurui.

Balas HANYA JSON valid, tanpa markdown, dengan skema:
{
  "pilar": string,
  "topik": string,
  "cover": { "judul": string, "kata_kunci_visual": string (bahasa Inggris, 2-3 kata) },
  "slides": [
    { "tipe": "teks", "teks": string, "kata_kunci_foto": string (bahasa Inggris, 2-5 kata) },
    { "tipe": "poin", "pembuka": string, "poin": [string, string, string], "kata_kunci_foto": string }
  ],
  "penutup": { "teks": string, "kata_kunci_foto": string },
  "caption": string (2-4 kalimat pendek dengan suara Zentrik, lalu baris kosong, lalu 5-8 hashtag relevan)
}`;

const body = {
  systemInstruction: { parts: [{ text: SYSTEM }] },
  contents: [
    {
      role: "user",
      parts: [
        {
          text: `Buat satu carousel untuk pilar "${topik.pilar}" dengan topik: "${topik.topik}". Kembangkan sudut pandang yang segar dan spesifik, jangan generik.`,
        },
      ],
    },
  ],
  generationConfig: { temperature: 0.9, responseMimeType: "application/json" },
};

// Coba satu model dengan beberapa kali ulang. Hasil: objek carousel, atau null kalau model ini gagal.
async function coba(model) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const jeda = [5000, 15000, 30000];

  for (let i = 0; i <= jeda.length; i++) {
    const adaSisa = i < jeda.length;
    let res;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": KEY },
        body: JSON.stringify(body),
      });
    } catch (e) {
      console.log(`  ${model}: gangguan jaringan (${e.message})`);
      if (adaSisa) { await tidur(jeda[i]); continue; }
      return null;
    }

    if (res.ok) {
      const data = await res.json();
      const teks = data.candidates?.[0]?.content?.parts?.[0]?.text;
      try {
        const c = JSON.parse(teks.replace(/```json|```/g, "").trim());
        if (c.cover && Array.isArray(c.slides) && c.slides.length > 0 && c.penutup && c.caption) return c;
        console.log(`  ${model}: format JSON tidak lengkap`);
      } catch {
        console.log(`  ${model}: balasan bukan JSON valid`);
      }
      if (adaSisa) { await tidur(3000); continue; }
      return null;
    }

    const isi = await res.text();
    if (res.status === 404) {
      console.log(`  ${model}: tidak tersedia (404), pindah model`);
      return null;
    }
    if ([429, 500, 503, 504].includes(res.status)) {
      console.log(`  ${model}: error ${res.status}, percobaan ${i + 1}/${jeda.length + 1}`);
      if (adaSisa) { await tidur(jeda[i]); continue; }
      return null;
    }
    throw new Error(`Gemini error ${res.status}: ${isi}`);
  }
  return null;
}

let carousel = null;
for (const m of DAFTAR_MODEL) {
  console.log(`Mencoba model ${m}...`);
  carousel = await coba(m);
  if (carousel) {
    console.log(`Berhasil dengan ${m}`);
    break;
  }
}
if (!carousel) {
  console.error("Semua model gagal. Coba lagi nanti.");
  process.exit(1);
}

carousel.pilar = topik.pilar;
carousel.topik = topik.topik;

fs.writeFileSync("data/carousel-hari-ini.json", JSON.stringify(carousel, null, 2));
console.log(JSON.stringify(carousel, null, 2));
console.log("\nJumlah slide isi:", carousel.slides.length);
