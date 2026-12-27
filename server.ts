import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: "1mb" }));

const PORT = Number(process.env.PORT) || 3000;

interface TicketSummaryPayload {
  ticketCode?: string;
  title?: string;
  category?: string;
  zoneName?: string;
  priority?: string;
  status?: string;
  supportCount?: number;
  isOverdue?: boolean;
  createdAt?: string;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("MISSING_GEMINI_API_KEY");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function sanitizeTickets(input: unknown): TicketSummaryPayload[] {
  if (!Array.isArray(input)) return [];
  return input.slice(0, 80).map((raw) => {
    const item = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
    return {
      ticketCode: String(item.ticketCode ?? "").slice(0, 24),
      title: String(item.title ?? "").slice(0, 140),
      category: String(item.category ?? "").slice(0, 40),
      zoneName: String(item.zoneName ?? "").slice(0, 80),
      priority: String(item.priority ?? "").slice(0, 20),
      status: String(item.status ?? "").slice(0, 20),
      supportCount: Number.isFinite(Number(item.supportCount)) ? Number(item.supportCount) : 0,
      isOverdue: Boolean(item.isOverdue),
      createdAt: String(item.createdAt ?? "").slice(0, 40),
    };
  });
}

app.post("/api/copilot", async (req, res) => {
  try {
    const questionRaw = typeof req.body?.question === "string" ? req.body.question.trim() : "";
    if (!questionRaw || questionRaw.length > 500) {
      res.status(400).json({ error: "Pertanyaan harus diisi (maksimal 500 karakter)." });
      return;
    }

    const tickets = sanitizeTickets(req.body?.tickets);
    const stats = typeof req.body?.stats === "object" && req.body.stats !== null ? req.body.stats : {};

    const ai = getGeminiClient();

    const contextText = [
      "Ringkasan Statistik Kampus:",
      JSON.stringify(stats),
      "",
      `Daftar Tiket Aktif/Terkini (${tickets.length} sampel):`,
      ...tickets.map(
        (t) =>
          `- [${t.ticketCode}] (${t.category} | ${t.zoneName} | ${t.priority} | ${t.status}${t.isOverdue ? " | LEWAT SLA" : ""} | ${t.supportCount} dukungan): ${t.title}`
      ),
    ].join("\n");

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      system_instruction:
        "Anda adalah SuaraKampus AI Co-Pilot, asisten analitik resmi untuk pengelola aspirasi mahasiswa kampus di Indonesia. Jawab selalu dalam Bahasa Indonesia yang ringkas, jelas, berbasis data tiket yang diberikan, maksimal 130 kata. Sorot kode tiket, kategori, zona, dan rekomendasi tindak lanjut konkret. Jangan mengarang angka atau tiket yang tidak ada di data.",
      input: `Data aspirasi saat ini:\n${contextText}\n\nPertanyaan pengguna: ${questionRaw}`,
      generation_config: { thinking_level: "low" },
      store: false,
    });

    const answer = interaction.output_text?.trim();
    if (!answer) {
      res.status(502).json({ error: "AI Co-Pilot tidak mengembalikan jawaban. Silakan coba lagi." });
      return;
    }

    res.json({ answer });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg === "MISSING_GEMINI_API_KEY") {
      res.status(503).json({
        error: "GEMINI_API_KEY belum tersedia di environment server. Periksa panel Secrets di AI Studio.",
      });
      return;
    }
    if (msg.includes("403") || msg.includes("PERMISSION_DENIED") || msg.includes("API_KEY_INVALID")) {
      res.status(502).json({
        error: "Kunci API tidak valid atau tidak memiliki izin. Periksa pengaturan di Settings > Secrets.",
      });
      return;
    }
    if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")) {
      res.status(429).json({
        error: "Kuota API sedang penuh. Silakan coba beberapa saat lagi.",
      });
      return;
    }
    console.error("Copilot API Error:", msg);
    res.status(500).json({ error: "Gagal memproses pertanyaan AI Co-Pilot saat ini." });
  }
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, hasGeminiKey: Boolean(process.env.GEMINI_API_KEY) });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`SuaraKampus server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
