import OpenAI from "openai";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  try {
    const { messages, systemPrompt, temperature } = req.body || {};
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: "Pesan chat masih kosong." });
    }
    if (!process.env.NOXBAI_API_KEY) {
      return res.status(500).json({ error: "NOXBAI_API_KEY belum diatur di Vercel Environment Variables." });
    }

    const openai = new OpenAI({
      apiKey: process.env.NOXBAI_API_KEY,
      baseURL: "https://api.noxbai.xyz/v1"
    });

    const cleanMessages = messages
      .filter(m => m && ["user", "assistant"].includes(m.role) && typeof m.content === "string")
      .slice(-40)
      .map(m => ({ role: m.role, content: m.content.slice(0, 30000) }));

    const completion = await openai.chat.completions.create({
      model: "deepseek-v4-pro",
      messages: [
        { role: "system", content: String(systemPrompt || "Kamu adalah BARA AI, asisten yang ramah, cerdas, dan membantu.").slice(0, 12000) },
        ...cleanMessages
      ],
      temperature: Math.max(0, Math.min(2, Number(temperature ?? 0.7)))
    });

    return res.status(200).json({
      reply: completion.choices?.[0]?.message?.content ?? "AI tidak mengirim jawaban.",
      usage: completion.usage ?? null
    });
  } catch (error) {
    console.error("Noxbai error:", error);
    return res.status(500).json({ error: error?.message || "Terjadi kesalahan saat menghubungi AI." });
  }
}
