import express from "express";
import OpenAI from "openai";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "public")));

function getClient() {
  if (!process.env.NOXBAI_API_KEY) {
    throw new Error("NOXBAI_API_KEY belum diisi. Salin .env.example menjadi .env lalu masukkan API key.");
  }
  return new OpenAI({
    apiKey: process.env.NOXBAI_API_KEY,
    baseURL: "https://api.noxbai.xyz/v1"
  });
}

app.get("/api/status", (_req, res) => {
  res.json({ ok: true, configured: Boolean(process.env.NOXBAI_API_KEY) });
});

app.post("/api/chat", async (req, res) => {
  try {
    const { messages, systemPrompt, temperature } = req.body || {};
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: "Pesan chat masih kosong." });
    }

    const cleanMessages = messages
      .filter(m => m && ["user", "assistant"].includes(m.role) && typeof m.content === "string")
      .slice(-40)
      .map(m => ({ role: m.role, content: m.content.slice(0, 30000) }));

    const completion = await getClient().chat.completions.create({
      model: "deepseek-v4-pro",
      messages: [
        { role: "system", content: String(systemPrompt || "Kamu adalah BARA AI, asisten yang ramah, cerdas, dan membantu.").slice(0, 12000) },
        ...cleanMessages
      ],
      temperature: Math.max(0, Math.min(2, Number(temperature ?? 0.7)))
    });

    res.json({
      reply: completion.choices?.[0]?.message?.content ?? "AI tidak mengirim jawaban.",
      usage: completion.usage ?? null
    });
  } catch (error) {
    console.error("Noxbai error:", error);
    res.status(500).json({ error: error?.message || "Terjadi kesalahan saat menghubungi AI." });
  }
});

app.listen(PORT, () => {
  console.log(`\n✎ BARA AI berjalan di http://localhost:${PORT}\n`);
});