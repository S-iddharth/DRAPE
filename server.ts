import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import extractChartHandler from './api/extract-chart';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '6mb' }));

// Shared Vercel Serverless route: POST /api/extract-chart
app.all('/api/extract-chart', async (req, res) => {
  await extractChartHandler(req, res);
});

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim() === '') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const SIZE_CHART_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    garmentTitle: {
      type: Type.STRING,
      description: 'Detected garment or product title, if present.',
    },
    detectedCategory: {
      type: Type.STRING,
      description: 'Either "tshirt" (half-sleeve tee) or "shirt" (full-sleeve shirt).',
    },
    sizes: {
      type: Type.ARRAY,
      description: 'Extracted size rows normalized to centimeters (cm).',
      items: {
        type: Type.OBJECT,
        properties: {
          size: {
            type: Type.STRING,
            description: 'Standard size label: XS, S, M, L, XL, or XXL.',
          },
          chest_cm: {
            type: Type.NUMBER,
            description:
              'Full chest circumference in cm. If the chart gives flat pit-to-pit / half-chest (e.g. 20-26 in or 50-66 cm), multiply by 2. If in inches, multiply by 2.54.',
          },
          shoulder_cm: {
            type: Type.NUMBER,
            description:
              'Shoulder width seam-to-seam in cm. Convert inches to cm (* 2.54).',
          },
          length_cm: {
            type: Type.NUMBER,
            description:
              'Total garment length from high-point shoulder/collar to hem in cm. Convert inches to cm (* 2.54).',
          },
          sleeve_cm: {
            type: Type.NUMBER,
            description:
              'Sleeve length from shoulder seam to cuff in cm. Convert inches to cm (* 2.54).',
          },
        },
        required: ['size', 'chest_cm', 'shoulder_cm', 'length_cm', 'sleeve_cm'],
      },
    },
  },
  required: ['sizes'],
};

// POST /api/parse-size-chart — Tab 1: Screenshot (base64) or raw pasted text
app.post('/api/parse-size-chart', async (req, res) => {
  try {
    const { rawText, imageBase64, mimeType, garmentType } = req.body as {
      rawText?: string;
      imageBase64?: string;
      mimeType?: string;
      garmentType?: 'tshirt' | 'shirt';
    };

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Using local size-chart text parser or manual table editor.',
        code: 'NO_API_KEY',
      });
      return;
    }

    const systemInstruction = `You are a precision apparel technical designer. Extract garment size chart rows for standard sizes (XS, S, M, L, XL, XXL) and convert ALL measurements into centimeters (cm) rounded to 1 decimal place.
CRITICAL RULES:
1. If values are in inches (e.g., Chest 38, 40, 42, 44 or Length 27, 28, 29), multiply by 2.54 to convert to cm.
2. If Chest is given as "Half-Chest", "Pit-to-Pit", or "1/2 Chest" (typically 19-26 inches or 48-66 cm), multiply by 2 so chest_cm is ALWAYS full chest circumference (typically 94-136 cm).
3. If any single column (like shoulder_cm or sleeve_cm) is missing from the chart, estimate a realistic graded value in cm for a ${
      garmentType === 'shirt'
        ? 'full-sleeve shirt (sleeve ~61-66cm, shoulder ~43-51cm)'
        : 'half-sleeve t-shirt (sleeve ~21-26cm, shoulder ~44-57cm)'
    }.`;

    const parts: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [];

    if (imageBase64 && mimeType) {
      parts.push({
        inlineData: {
          mimeType,
          data: imageBase64,
        },
      });
    }

    parts.push({
      text: rawText
        ? `Extract the size chart in cm from this input:\n${rawText}`
        : 'Extract the size chart in cm from this size chart image.',
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: { parts },
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: SIZE_CHART_RESPONSE_SCHEMA,
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    res.json(parsed);
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Failed to parse size chart.';
    res.status(500).json({ error: message });
  }
});

// POST /api/parse-product-url — Tab 2: Extract size chart from product URL using Gemini urlContext
app.post('/api/parse-product-url', async (req, res) => {
  try {
    const { url, garmentType } = req.body as {
      url?: string;
      garmentType?: 'tshirt' | 'shirt';
    };

    if (!url || !/^https?:\/\//i.test(url.trim())) {
      res.status(400).json({ error: 'Please enter a valid http/https product URL.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(422).json({
        blocked: true,
        error:
          'This store hides or blocks its size chart — take a screenshot and press Ctrl+V in Tab 1.',
      });
      return;
    }

    const prompt = `Read the product page at ${url.trim()}.
Extract the product title and the garment size chart table if visible in the page HTML/text.
Return ONLY valid JSON with structure:
{
  "garmentTitle": "string",
  "foundChart": boolean,
  "sizes": [
    { "size": "XS"|"S"|"M"|"L"|"XL"|"XXL", "chest_cm": number, "shoulder_cm": number, "length_cm": number, "sleeve_cm": number }
  ]
}
Convert any inches to cm (* 2.54) and any half-chest/pit-to-pit to full chest circumference (* 2). If the size chart is hidden inside an unrendered JavaScript modal or blocked by bot protection, set "foundChart": false and "sizes": []. Default garment type is ${
      garmentType ?? 'tshirt'
    }.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        tools: [{ urlContext: {} }],
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const rawText = (response.text ?? '').trim();
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      res.status(422).json({
        blocked: true,
        error:
          'This store hides or blocks its size chart — take a screenshot and press Ctrl+V in Tab 1.',
      });
      return;
    }

    const data = JSON.parse(jsonMatch[0]);
    if (!data.foundChart || !Array.isArray(data.sizes) || data.sizes.length === 0) {
      res.status(422).json({
        blocked: true,
        error:
          'This store hides or blocks its size chart — take a screenshot and press Ctrl+V in Tab 1.',
      });
      return;
    }

    res.json(data);
  } catch {
    res.status(422).json({
      blocked: true,
      error:
        'This store hides or blocks its size chart — take a screenshot and press Ctrl+V in Tab 1.',
    });
  }
});

async function startServer() {
  const PORT = 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*all', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DRAPE server running on http://localhost:${PORT}`);
  });
}

startServer();

