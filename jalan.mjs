import fs from "fs";
import { execFileSync } from "child_process";

const kirim = process.argv.includes("--telegram");
const posting = process.argv.includes("--post");

fs.rmSync("output", { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
fs.mkdirSync("output", { recursive: true });

const langkah = [
  ["Memilih topik", "pilih-topik.mjs"],
  ["Menulis isi carousel (Gemini)", "generate-isi.mjs"],
  ["Mencari foto (cover, slide isi, penutup)", "cari-foto.mjs"],
  ["Render cover", "render-cover.mjs"],
  ["Render slide isi", "render-slide.mjs"],
];

function jalankan(file) {
  for (let percobaan = 1; percobaan <= 2; percobaan++) {
    try {
      execFileSync(process.execPath, [file], { stdio: "inherit" });
      return;
    } catch (e) {
      if (percobaan === 2) throw e;
      console.log("  gagal, mencoba sekali lagi...");
    }
  }
}

try {
  langkah.forEach(([nama, file], i) => {
    console.log(`\n[${i + 1}/${langkah.length}] ${nama}`);
    jalankan(file);
  });
} catch (e) {
  console.error("\nBerhenti: ada langkah yang gagal. Lihat pesan error di atas.");
  process.exit(1);
}

// caption + kredit foto
const c = JSON.parse(fs.readFileSync("data/carousel-hari-ini.json", "utf-8"));
c.caption = c.caption.replace(/\*\*/g, "");
const kredit = JSON.parse(fs.readFileSync("output/foto/kredit.json", "utf-8"));
const nama = [...new Set(kredit.map((k) => k.fotografer))];
const baris = `Foto: ${nama.join(", ")} / Unsplash`;
const i = c.caption.indexOf("\n\n");
const caption = i > 0 ? c.caption.slice(0, i) + "\n\n" + baris + c.caption.slice(i) : c.caption + "\n\n" + baris;
fs.writeFileSync("output/caption.txt", caption);

const slide = fs.readdirSync("output").filter((f) => /^slide-\d+\.png$/.test(f)).sort();
console.log(`\nSelesai. ${slide.length} slide: ${slide.join(", ")}`);
console.log("Caption: output/caption.txt");

if (kirim) {
  console.log("\nMengirim ke Telegram...");
  jalankan("kirim-telegram.mjs");
}

// posting dijalankan sekali saja (tanpa percobaan ulang) supaya tidak dobel
if (posting) {
  console.log("\nPosting ke Instagram...");
  try {
    execFileSync(process.execPath, ["posting-ig.mjs"], { stdio: "inherit" });
  } catch (e) {
    process.exit(1);
  }
}
