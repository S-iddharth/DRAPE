import type { IncomingMessage, ServerResponse } from 'http';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const MAX_PAYLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export interface ExtractChartRequestBody {
  mode?: 'image' | 'text' | 'url';
  imageBase64?: string;
  mimeType?: string;
  rawText?: string;
  productUrl?: string;
  garmentType?: 'tshirt' | 'shirt' | 'top' | 'straight_kurti' | 'aline_kurti';
  fitMode?: 'mens' | 'womens';
}

type VercelLikeRequest = IncomingMessage & {
  body?: unknown;
  method?: string;
  headers: IncomingMessage['headers'];
};

type VercelLikeResponse = ServerResponse & {
  status?: (code: number) => VercelLikeResponse;
  json?: (data: unknown) => void;
};

function sendJson(
  res: VercelLikeResponse,
  statusCode: number,
  payload: Record<string, unknown>
): void {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (typeof res.status === 'function' && typeof res.json === 'function') {
    const statusRes = res.status(statusCode);
    if (typeof statusRes.json === 'function') {
      statusRes.json(payload);
      return;
    }
  }
  res.statusCode = statusCode;
  res.end(JSON.stringify(payload));
}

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

async function readJsonBody(
  req: VercelLikeRequest
): Promise<{ body: ExtractChartRequestBody; tooLarge: boolean }> {
  const contentLengthHeader = req.headers['content-length'];
  if (contentLengthHeader) {
    const contentLength = Number(contentLengthHeader);
    if (!Number.isNaN(contentLength) && contentLength > MAX_PAYLOAD_BYTES) {
      return { body: {}, tooLarge: true };
    }
  }

  // If Express or Vercel already parsed req.body
  if (req.body && typeof req.body === 'object') {
    const serializedLen = Buffer.byteLength(JSON.stringify(req.body), 'utf8');
    if (serializedLen > MAX_PAYLOAD_BYTES) {
      return { body: {}, tooLarge: true };
    }
    return { body: req.body as ExtractChartRequestBody, tooLarge: false };
  }

  if (typeof req.body === 'string') {
    if (Buffer.byteLength(req.body, 'utf8') > MAX_PAYLOAD_BYTES) {
      return { body: {}, tooLarge: true };
    }
    return {
      body: JSON.parse(req.body || '{}') as ExtractChartRequestBody,
      tooLarge: false,
    };
  }

  // Fallback raw stream reader for plain Node HTTP requests
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let exceeded = false;

    req.on('data', (chunk: Buffer | string) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buf.length;
      if (totalBytes > MAX_PAYLOAD_BYTES) {
        exceeded = true;
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      if (exceeded) {
        resolve({ body: {}, tooLarge: true });
        return;
      }
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        const parsed = raw ? (JSON.parse(raw) as ExtractChartRequestBody) : {};
        resolve({ body: parsed, tooLarge: false });
      } catch (err) {
        reject(err);
      }
    });

    req.on('error', reject);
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
      description:
        'Detected garment category: "tshirt", "shirt", "top", "straight_kurti", or "aline_kurti".',
    },
    foundChart: {
      type: Type.BOOLEAN,
      description:
        'True if a valid garment size chart was found and extracted.',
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
              'Full chest or bust circumference in cm. If the chart gives flat pit-to-pit / half-chest / half-bust, multiply by 2. If in inches, multiply by 2.54.',
          },
          bust_cm: {
            type: Type.NUMBER,
            description:
              'Optional full bust circumference in cm (for women’s tops/kurtis). If the chart labels it "Bust" or "Chest", populate both chest_cm and bust_cm.',
          },
          waist_cm: {
            type: Type.NUMBER,
            description:
              'Optional full waist circumference in cm if present in the chart. Convert inches to cm (* 2.54) and laid-flat half-waist to full (* 2).',
          },
          hip_cm: {
            type: Type.NUMBER,
            description:
              'Optional full hip circumference in cm if present in the chart. Convert inches to cm (* 2.54) and laid-flat half-hip to full (* 2).',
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

function normalizeExtractedSizeRows(
  rawSizes: unknown[],
  fitMode?: 'mens' | 'womens'
): Array<Record<string, unknown>> {
  return rawSizes.map((item) => {
    const row = (item && typeof item === 'object' ? item : {}) as Record<
      string,
      unknown
    >;
    const chestVal = Number(row.chest_cm ?? row.bust_cm ?? row.bust ?? 96);
    const bustVal = Number(row.bust_cm ?? row.bust ?? chestVal);
    const waistVal =
      row.waist_cm !== undefined || row.waist !== undefined
        ? Number(row.waist_cm ?? row.waist)
        : undefined;
    const hipVal =
      row.hip_cm !== undefined || row.hip !== undefined
        ? Number(row.hip_cm ?? row.hip)
        : undefined;

    const normalized: Record<string, unknown> = {
      ...row,
      chest_cm: Math.round(chestVal * 10) / 10,
      shoulder_cm: Math.round(Number(row.shoulder_cm ?? (fitMode === 'womens' ? 38.5 : 46)) * 10) / 10,
      length_cm: Math.round(Number(row.length_cm ?? (fitMode === 'womens' ? 98 : 72)) * 10) / 10,
      sleeve_cm: Math.round(Number(row.sleeve_cm ?? (fitMode === 'womens' ? 42 : 23)) * 10) / 10,
    };

    if (fitMode === 'womens' || row.bust_cm !== undefined || row.bust !== undefined) {
      normalized.bust_cm = Math.round(bustVal * 10) / 10;
      normalized.bust = normalized.bust_cm;
    }
    if (waistVal !== undefined && !Number.isNaN(waistVal) && waistVal > 0) {
      normalized.waist_cm = Math.round(waistVal * 10) / 10;
      normalized.waist = normalized.waist_cm;
    }
    if (hipVal !== undefined && !Number.isNaN(hipVal) && hipVal > 0) {
      normalized.hip_cm = Math.round(hipVal * 10) / 10;
      normalized.hip = normalized.hip_cm;
    }
    return normalized;
  });
}

export default async function handler(
  req: VercelLikeRequest,
  res: VercelLikeResponse
): Promise<void> {
  if (req.method === 'OPTIONS') {
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, {
      error: 'Method not allowed. Use POST /api/extract-chart.',
    });
    return;
  }

  let parsedBody: ExtractChartRequestBody;
  try {
    const { body, tooLarge } = await readJsonBody(req);
    if (tooLarge) {
      sendJson(res, 413, {
        error:
          'Screenshot payload exceeds 5MB limit. Please crop the size chart image or paste the text directly.',
      });
      return;
    }
    parsedBody = body;
  } catch {
    sendJson(res, 400, { error: 'Invalid JSON request payload.' });
    return;
  }

  const {
    mode,
    imageBase64,
    mimeType,
    rawText,
    productUrl,
    garmentType = 'tshirt',
    fitMode = 'mens',
  } = parsedBody;

  if (
    imageBase64 &&
    Buffer.byteLength(imageBase64, 'utf8') > MAX_PAYLOAD_BYTES
  ) {
    sendJson(res, 413, {
      error:
        'Screenshot payload exceeds 5MB limit. Please crop the size chart image or paste the text directly.',
    });
    return;
  }

  const resolvedMode: 'image' | 'text' | 'url' =
    mode ??
    (productUrl ? 'url' : imageBase64 ? 'image' : 'text');

  const ai = getGeminiClient();
  if (!ai) {
    if (resolvedMode === 'url') {
      sendJson(res, 422, {
        blocked: true,
        error:
          'This store hides or blocks its size chart — take a screenshot and press Ctrl+V in Tab 1.',
      });
      return;
    }
    sendJson(res, 503, {
      error:
        'Server Gemini key is not configured. Use pasted text, Test My Own Cloth, or edit the size table directly below.',
      code: 'NO_API_KEY',
    });
    return;
  }

  try {
    if (resolvedMode === 'url') {
      if (!productUrl || !/^https?:\/\//i.test(productUrl.trim())) {
        sendJson(res, 400, {
          error: 'Please enter a valid http/https product URL.',
        });
        return;
      }

      const prompt = `Read the product page at ${productUrl.trim()}.
Extract the product title and the garment size chart table if visible in the page HTML/text.
Return ONLY valid JSON with structure:
{
  "garmentTitle": "string",
  "detectedCategory": "tshirt" | "shirt" | "top" | "straight_kurti" | "aline_kurti",
  "foundChart": boolean,
  "sizes": [
    { "size": "XS"|"S"|"M"|"L"|"XL"|"XXL", "chest_cm": number, "bust_cm": number, "waist_cm": number, "hip_cm": number, "shoulder_cm": number, "length_cm": number, "sleeve_cm": number }
  ]
}
Convert any inches to cm (* 2.54) and any half-chest/half-bust/half-waist/half-hip to full circumference (* 2). If the size chart is hidden inside an unrendered JavaScript modal or blocked by bot protection, set "foundChart": false and "sizes": []. Default garment type is ${garmentType}.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          tools: [{ urlContext: {} }],
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const responseText = (response.text ?? '').trim();
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        sendJson(res, 422, {
          blocked: true,
          error:
            'This store hides or blocks its size chart — take a screenshot and press Ctrl+V in Tab 1.',
        });
        return;
      }

      const data = JSON.parse(jsonMatch[0]) as {
        garmentTitle?: string;
        detectedCategory?: string;
        foundChart?: boolean;
        sizes?: unknown[];
      };

      if (
        !data.foundChart ||
        !Array.isArray(data.sizes) ||
        data.sizes.length === 0
      ) {
        sendJson(res, 422, {
          blocked: true,
          error:
            'This store hides or blocks its size chart — take a screenshot and press Ctrl+V in Tab 1.',
        });
        return;
      }

      sendJson(res, 200, {
        ...data,
        sizes: normalizeExtractedSizeRows(data.sizes, fitMode),
      });
      return;
    }

    // Mode: 'image' or 'text'
    const isWomens =
      fitMode === 'womens' ||
      garmentType === 'top' ||
      garmentType === 'straight_kurti' ||
      garmentType === 'aline_kurti';

    const systemInstruction = `You are a precision apparel technical designer. Extract garment size chart rows for standard sizes (XS, S, M, L, XL, XXL) and convert ALL measurements into centimeters (cm) rounded to 1 decimal place.
CRITICAL RULES:
1. If values are in inches (e.g., Bust/Chest 34, 36, 38, 40 or Waist 28, 30, 32 or Hip 38, 40, 42 or Length 24, 42, 44), multiply by 2.54 to convert to cm.
2. If Chest, Bust, Waist, or Hip is given as "Laid Flat", "Half-Chest", "Pit-to-Pit", or "1/2" (typically 16-26 inches or 40-66 cm), multiply by 2 so chest_cm, bust_cm, waist_cm, and hip_cm are ALWAYS full circumference in cm.
3. For women's tops or kurtis, map "Bust" (or "Chest" if the brand labels it that way) to both bust_cm and chest_cm. Extract waist_cm and hip_cm whenever present in the chart.
4. If shoulder_cm or sleeve_cm is missing from the chart, estimate a realistic graded value in cm for a ${
      isWomens
        ? 'women’s top or kurti (shoulder ~36-43cm, sleeve ~18-45cm)'
        : garmentType === 'shirt'
        ? 'full-sleeve shirt (sleeve ~61-66cm, shoulder ~43-51cm)'
        : 'half-sleeve t-shirt (sleeve ~21-26cm, shoulder ~44-57cm)'
    }.`;

    const parts: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [];

    if (imageBase64) {
      parts.push({
        inlineData: {
          mimeType: mimeType || 'image/png',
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

    const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<
      string,
      unknown
    >;
    const rawSizes = Array.isArray(parsed.sizes) ? parsed.sizes : [];
    sendJson(res, 200, {
      foundChart: rawSizes.length > 0,
      ...parsed,
      sizes: normalizeExtractedSizeRows(rawSizes, isWomens ? 'womens' : 'mens'),
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Failed to extract size chart.';
    sendJson(res, 500, { error: message });
  }
}

