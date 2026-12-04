import type { IncomingMessage, ServerResponse } from 'http';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const MAX_PAYLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export interface ExtractChartRequestBody {
  mode?: 'image' | 'text' | 'url';
  imageBase64?: string;
  mimeType?: string;
  rawText?: string;
  productUrl?: string;
  garmentType?: 'tshirt' | 'shirt';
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
        'Either "tshirt" (half-sleeve tee) or "shirt" (full-sleeve shirt).',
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
  "detectedCategory": "tshirt" | "shirt",
  "foundChart": boolean,
  "sizes": [
    { "size": "XS"|"S"|"M"|"L"|"XL"|"XXL", "chest_cm": number, "shoulder_cm": number, "length_cm": number, "sleeve_cm": number }
  ]
}
Convert any inches to cm (* 2.54) and any half-chest/pit-to-pit to full chest circumference (* 2). If the size chart is hidden inside an unrendered JavaScript modal or blocked by bot protection, set "foundChart": false and "sizes": []. Default garment type is ${garmentType}.`;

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

      sendJson(res, 200, data as Record<string, unknown>);
      return;
    }

    // Mode: 'image' or 'text'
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
    sendJson(res, 200, {
      foundChart: Array.isArray(parsed.sizes) && parsed.sizes.length > 0,
      ...parsed,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Failed to extract size chart.';
    sendJson(res, 500, { error: message });
  }
}
