import http from "http";
import { readFile, stat } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
const OPENAI_URL = "https://api.openai.com/v1/responses";
const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-4.1-mini";
const LOCAL_KEY_PATH = process.env.OPENAI_API_KEY || path.join(__dirname, ".openai.key");

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".csv": "text/csv; charset=utf-8"
};

function contentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return mime[ext] || "application/octet-stream";
}

function resolvePath(urlPath) {
  const safePath = decodeURIComponent(urlPath.split("?")[0] || "/");
  const rel = safePath === "/" ? "index.html" : safePath.replace(/^\/+/, "");
  const full = path.normalize(path.join(__dirname, rel));
  if (!full.startsWith(__dirname)) return null; // prevent traversal
  return full;
}

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return {};
  return JSON.parse(raw);
}

async function getApiKey() {
  if (process.env.OPENAI_API_KEY) return process.env.OPENAI_API_KEY;
  try {
    const key = (await readFile(LOCAL_KEY_PATH, "utf8")).trim();
    if (key) return key;
  } catch (err) {
    // ignore missing file
  }
  return "";
}

function getOutputText(payload) {
  const output = payload?.output || [];
  for (const item of output) {
    const content = item?.content || [];
    for (const part of content) {
      if (part?.type === "output_text" && part?.text) return part.text;
      if (typeof part?.text === "string") return part.text;
    }
  }
  return "";
}

async function callOpenAIVision(imageDataUrl) {
  const apiKey = await getApiKey();
  if (!apiKey) throw new Error("OPENAI_API_KEY is not set. Add env var or .openai.key file.");
  if (typeof fetch !== "function") throw new Error("Fetch API غير متاحة. استخدم Node 18+.");

  const payload = {
    model: OPENAI_MODEL,
    temperature: 0,
    input: [
      {
        role: "user",
        content: [
          {
            type: "input_text",
            text: "استخرج كل الأرقام/الأسعار الظاهرة في الصورة. أعد JSON فقط بالشكل: {\"numbers\":[\"112.53\",\"96.95\"]}."
          },
          {
            type: "input_image",
            image_url: imageDataUrl
          }
        ]
      }
    ],
    text: {
      format: {
        type: "json_schema",
        name: "image_numbers",
        schema: {
          type: "object",
          additionalProperties: false,
          properties: {
            numbers: { type: "array", items: { type: "string" } }
          },
          required: ["numbers"]
        }
      }
    }
  };

  payload.input[0].content[0].text =
    "Extract all visible prices or numeric amounts from the image. Return JSON only using this exact shape: {\"numbers\":[\"112.53\",\"96.95\"]}. Use strings for numbers exactly as shown, including decimals.";

  const resp = await fetch(OPENAI_URL, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  const data = await resp.json();
  if (!resp.ok) {
    const message = data?.error?.message || "OpenAI request failed";
    throw new Error(message);
  }

  const text = getOutputText(data);
  let parsed = null;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    throw new Error("OpenAI response parsing failed.");
  }

  return Array.isArray(parsed?.numbers) ? parsed.numbers : [];
}

async function callOpenAIChat({ question, context, imageDataUrl }) {
  const apiKey = await getApiKey();
  if (!apiKey) throw new Error("OPENAI_API_KEY is not set. Add env var or .openai.key file.");
  if (typeof fetch !== "function") throw new Error("Fetch API is unavailable. Node 18+ required.");

  const systemPrompt = [
    "You are a finance QA assistant for a marketplace checkout tool.",
    "Reply in Arabic with clear sections and bullet points.",
    "Use only the numbers provided in the context. Do not invent values.",
    "If data is missing or ambiguous, ask a short follow-up question."
  ].join(" ");

  const contextText = typeof context === "string"
    ? context
    : JSON.stringify(context ?? {}, null, 2);

  const userText = [
    `User request: ${question || "Provide a detailed analysis."}`,
    "Context JSON:",
    contextText
  ].join("\n\n");

  const userContent = [{ type: "input_text", text: userText }];
  if (imageDataUrl) {
    userContent.push({ type: "input_image", image_url: imageDataUrl });
  }

  const payload = {
    model: OPENAI_MODEL,
    temperature: 0.2,
    max_output_tokens: 900,
    input: [
      { role: "system", content: [{ type: "input_text", text: systemPrompt }] },
      { role: "user", content: userContent }
    ]
  };

  const resp = await fetch(OPENAI_URL, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  const data = await resp.json();
  if (!resp.ok) {
    const message = data?.error?.message || "OpenAI request failed";
    throw new Error(message);
  }

  const text = getOutputText(data);
  if (!text) throw new Error("OpenAI response was empty.");
  return text;
}

async function handler(req, res) {
  if (req.method === "POST") {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname === "/api/chat") {
      try {
        const body = await readJson(req);
        const question = body?.question || "";
        const context = body?.context || {};
        const image = body?.imageDataUrl || body?.image;
        const imageDataUrl = image
          ? (image.startsWith("data:") ? image : `data:image/png;base64,${image}`)
          : null;

        const text = await callOpenAIChat({ question, context, imageDataUrl });
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        return res.end(JSON.stringify({ text }));
      } catch (err) {
        res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
        return res.end(JSON.stringify({ error: err.message || "Server error" }));
      }
    }
    if (url.pathname === "/api/vision") {
      try {
        const body = await readJson(req);
        const image = body?.imageDataUrl || body?.image;
        if (!image) {
          res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
          return res.end(JSON.stringify({ error: "imageDataUrl is required" }));
        }

        const imageDataUrl = image.startsWith("data:")
          ? image
          : `data:image/png;base64,${image}`;

        const numbers = await callOpenAIVision(imageDataUrl);
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        return res.end(JSON.stringify({ numbers }));
      } catch (err) {
        res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
        return res.end(JSON.stringify({ error: err.message || "Server error" }));
      }
    }
  }

  const fullPath = resolvePath(req.url);
  if (!fullPath) {
    res.writeHead(400);
    return res.end("Bad request");
  }

  try {
    const st = await stat(fullPath);
    const filePath = st.isDirectory() ? path.join(fullPath, "index.html") : fullPath;
    const data = await readFile(filePath);
    res.writeHead(200, { "Content-Type": contentType(filePath) });
    res.end(data);
  } catch (err) {
    res.writeHead(err.code === "ENOENT" ? 404 : 500);
    res.end(err.code === "ENOENT" ? "Not found" : "Server error");
  }
}

http.createServer(handler).listen(PORT, () => {
  console.log(`Material finance tool running at http://localhost:${PORT}`);
});
