import axios from "axios";
import fs from "fs";
import path from "path";

const API_KEY = "uk1_yBebZ1YLN3T8hf8hYMmrf1BUEefzLfTJYtpfaGKP";
const OUTPUT_DIR = "./";
const OUTPUT_FILE = path.join(OUTPUT_DIR, "kuma.json");

// ambil metrics
const res = await axios.get(
  "http://202.169.232.239:3001/metrics",
  {
    auth: {
      username: "",
      password: API_KEY
    }
  }
);

const raw = res.data;

const lines = raw
  .split("\n")
  .filter(l => l.startsWith("monitor_status"));

let currentGroup = null;
const groups = {};

for (const line of lines) {
  const labelPart = line.match(/\{(.+)\}/)?.[1];
  const status = Number(line.split(" ").pop());

  if (!labelPart || Number.isNaN(status)) continue;

  const labels = Object.fromEntries(
    labelPart.split(",").map(x => {
      const [k, v] = x.split("=");
      return [k, v.replace(/"/g, "")];
    })
  );

  // 🔹 penanda group
  if (labels.monitor_type === "group") {
    currentGroup = labels.monitor_name;
    if (!groups[currentGroup]) {
      groups[currentGroup] = [];
    }
    continue;
  }

  // 🔹 monitor biasa → masuk ke group terakhir
  if (currentGroup) {
    groups[currentGroup].push({
      name: labels.monitor_name,
      type: labels.monitor_type,
      status
    });
  }
}

// optional: simpan ke file
fs.writeFileSync(OUTPUT_FILE, JSON.stringify(groups, null, 2));
console.log("Saved:", OUTPUT_FILE);
