import fs from "fs";
import qrcode from "qrcode-terminal";
import cron from "node-cron";
import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason
} from "@whiskeysockets/baileys";

const AUTH_DIR = "./auth";
const TARGET_GROUP_JID = "120363422373899569@g.us";
const groups = JSON.parse(fs.readFileSync("./kuma.json", "utf8"));

function formatMessage(groupName, monitors) {
  const online = monitors.filter(m => m.status === 1).length;
  const offline = monitors.filter(m => m.status !== 1);

  let msg = `*📊 LAPORAN GROUP: ${groupName.toUpperCase()}*\n`;
  msg += `*Waktu:* ${new Date().toLocaleString('id-ID')}\n`;
  msg += `─`.repeat(20) + `\n`;
  msg += `✅ Online: *${online}*\n`;
  msg += `❌ Offline: *${offline.length}*\n`;
  msg += `📝 Total: *${monitors.length}*\n`;
  msg += `─`.repeat(20) + `\n\n`;

  if (offline.length > 0) {
    msg += `*DAFTAR OFFLINE:*\n`;
    // Menggunakan penomoran angka 1, 2, 3...
    offline.forEach((m, i) => {
      msg += `${i + 1}. ${m.name}\n`;
    });
  } else {
    msg += `🎉 *SEMUA MONITOR ONLINE*`;
  }
  
  return msg;
}

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);

  const sock = makeWASocket({
    auth: state,
    printQRInTerminal: false,
    browser: ["Ubuntu", "Chrome", "20.0.04"],
    syncFullHistory: false 
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", async (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) {
      console.log("Scan QR WhatsApp di bawah 👇");
      qrcode.generate(qr, { small: true });
    }

    if (connection === "close") {
      const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      if (shouldReconnect) start();
    } else if (connection === "open") {
      console.log("WhatsApp connected ✅ - Mode: Auto-Report Only");
      
      // JADWAL OTOMATIS (CRON) jam 13:30
      cron.schedule("2 14 * * *", async () => {
        console.log("Mengirim laporan terjadwal...");
        for (const [name, data] of Object.entries(groups)) {
          const text = formatMessage(name, data);
          await sock.sendMessage(TARGET_GROUP_JID, { text });
          await new Promise(r => setTimeout(r, 2000)); 
        }
      }, {
        timezone: "Asia/Jakarta"
      });
    }
  });
}

start();