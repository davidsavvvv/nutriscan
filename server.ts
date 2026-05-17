import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "50mb" }));

let ai: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  if (!ai) {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error("GEMINI_API_KEY environment variable is missing.");
    }
    ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return ai;
}

const NUTRITION_PROMPT = `Tu es un expert en nutrition. Analyse cette image de produit alimentaire.
Retourne un JSON avec les clés exactes suivantes :
{
  "product_name": "nom du produit (ou description courte)",
  "nutriscore": "Une lettre parmi A, B, C, D, E",
  "score_number": entier de 1 à 5 (1=A, 5=E),
  "calories_per_100g": nombre (estimation),
  "sugar_per_100g": nombre (estimation en grammes),
  "fat_per_100g": nombre (estimation en grammes),
  "protein_per_100g": nombre (estimation en grammes),
  "is_processed": booleen (true ou false),
  "verdict": "analyse en 2-3 phrases directes et honnêtes",
  "positive_tags": ["liste", "de", "tags", "positifs", "courte"],
  "negative_tags": ["liste", "de", "tags", "négatifs", "courte"],
  "tip": "conseil pratique en une phrase",
  "main_concern": "problème principal en 5 mots ou null"
}

Règles pour le score :
- Produits sans sucre ajouté ou bruts (eau, légumes purs) -> score 1 ou 2 (A ou B)
- Aliments non transformés (oeufs, lait, fruits) -> 1 ou 2
- >15g sucre/100g ou ultra-transformés -> score 4 ou 5
- Beaucoup de graisses saturées -> score 4
- Junk food (chips, bonbons, sodas sucrés) -> score 5 (E)`;

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    product_name: { type: Type.STRING },
    nutriscore: { type: Type.STRING },
    score_number: { type: Type.NUMBER },
    calories_per_100g: { type: Type.NUMBER },
    sugar_per_100g: { type: Type.NUMBER },
    fat_per_100g: { type: Type.NUMBER },
    protein_per_100g: { type: Type.NUMBER },
    is_processed: { type: Type.BOOLEAN },
    verdict: { type: Type.STRING },
    positive_tags: { type: Type.ARRAY, items: { type: Type.STRING } },
    negative_tags: { type: Type.ARRAY, items: { type: Type.STRING } },
    tip: { type: Type.STRING },
    main_concern: { type: Type.STRING, nullable: true },
  },
  required: [
    "product_name",
    "nutriscore",
    "score_number",
    "calories_per_100g",
    "sugar_per_100g",
    "fat_per_100g",
    "protein_per_100g",
    "is_processed",
    "verdict",
    "positive_tags",
    "negative_tags",
    "tip",
  ],
};

app.post("/api/analyze", async (req, res) => {
  const { imageBase64, provider, anthropicKey } = req.body;

  if (!imageBase64) {
    return res.status(400).json({ error: "No image provided" });
  }

  // extract base64 data without data:image/xxx prefix
  const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, "");

  try {
    if (provider === "anthropic") {
      if (!anthropicKey) {
        return res
          .status(400)
          .json({ error: "Anthropic API key required for Anthropic provider" });
      }

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "x-api-key": anthropicKey,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json",
          "anthropic-dangerously-allow-browser": "true", // just in case
        },
        body: JSON.stringify({
          model: "claude-3-5-sonnet-latest", // using 3.5 sonnet as per availability
          max_tokens: 1000,
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "image",
                  source: {
                    type: "base64",
                    media_type: "image/jpeg",
                    data: base64Data,
                  },
                },
                { type: "text", text: NUTRITION_PROMPT },
              ],
            },
          ],
        }),
      });

      if (!response.ok) {
        const err = await response.text();
        throw new Error(`Anthropic API error: ${err}`);
      }

      const data = (await response.json()) as any;
      const textContent = data.content?.[0]?.text || "";

      // Extrait le JSON du markdown s'il y a des backticks
      const jsonMatch = textContent.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
      let parsed = {};
      try {
        if (jsonMatch) {
          parsed = JSON.parse(jsonMatch[1]);
        } else {
          parsed = JSON.parse(textContent);
        }
      } catch (e) {
         console.error("Failed to parse json", textContent);
         parsed = { error: "Failed to parse API response as JSON.", raw: textContent };
      }

      return res.json(parsed);

    } else {
      // Use built-in Gemini model
      const aiClient = getAiClient();
      const result = await aiClient.models.generateContent({
        model: "gemini-3.1-pro-preview",
        contents: [
          {
            inlineData: {
              data: base64Data,
              mimeType: "image/jpeg",
            },
          },
          NUTRITION_PROMPT,
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: responseSchema,
        },
      });

      const parsed = JSON.parse(result.text || "{}");
      return res.json(parsed);
    }
  } catch (error: any) {
    console.error("Analysis error:", error);
    res.status(500).json({ error: error.message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
