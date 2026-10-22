import fs from "fs";

const data = JSON.parse(fs.readFileSync("data/topics.json", "utf-8"));
const riwayatFile = "data/riwayat.json";
const riwayat = fs.existsSync(riwayatFile)
  ? JSON.parse(fs.readFileSync(riwayatFile, "utf-8"))
  : [];

const semua = data.pilar.flatMap((p) =>
  p.topik.map((t) => ({ pilar: p.nama, topik: t }))
);

let sisa = semua.filter((s) => !riwayat.includes(s.topik));
if (sisa.length === 0) {
  console.log("Semua topik sudah terpakai, riwayat direset.");
  fs.writeFileSync(riwayatFile, "[]");
  sisa = semua;
}

const terpilih = sisa[Math.floor(Math.random() * sisa.length)];
riwayat.push(terpilih.topik);
fs.writeFileSync(riwayatFile, JSON.stringify(riwayat, null, 2));
fs.writeFileSync("data/topik-hari-ini.json", JSON.stringify(terpilih, null, 2));

console.log("Topik terpilih:", terpilih);