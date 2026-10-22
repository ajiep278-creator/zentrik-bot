import "dotenv/config";

const t = process.env.TELEGRAM_BOT_TOKEN ?? "";
const c = process.env.TELEGRAM_CHAT_ID ?? "";

console.log("Panjang token:", t.length, "(normal sekitar 45-47)");
console.log("Ada titik dua:", t.includes(":"));
console.log("Jumlah digit sebelum titik dua:", t.split(":")[0].length, "(normal 9-10)");
console.log("Ada spasi / kutip / baris baru:", /[\s"'`]/.test(t));
console.log("Diawali kata 'bot':", t.toLowerCase().startsWith("bot"));
console.log("Ada karakter aneh:", /[^0-9A-Za-z:_-]/.test(t));
console.log("Chat ID hanya angka:", /^-?\d+$/.test(c), "(panjang " + c.length + ")");