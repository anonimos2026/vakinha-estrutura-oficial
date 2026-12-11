const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

/**
 * Carrega variáveis de ambiente de um arquivo .env local, se existir,
 * sem sobrescrever variáveis já definidas no ambiente do sistema.
 */
function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

const ROOT_DIR = __dirname;
loadEnvFile(path.join(ROOT_DIR, ".env"));

const PORT = Number(process.env.PORT) || 3000;
const SELECTUSPAY_BASE_URL = (process.env.SELECTUSPAY_BASE_URL || "https://selectuspay.com.br/api").replace(/\/+$/, "");
const SELECTUSPAY_API_KEY = process.env.SELECTUSPAY_API_KEY || "";
const SELECTUSPAY_SECRET_KEY = process.env.SELECTUSPAY_SECRET_KEY || "";

// Armazena em memória o status mais recente das transações criadas / recebidas via webhook
const transactionStore = new Map();

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".mp4": "video/mp4",
  ".webp": "image/webp",
  ".woff2": "font/woff2"
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error("BODY_TOO_LARGE"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw) return resolve({});
      try {
        resolve({ parsed: JSON.parse(raw), raw });
      } catch (err) {
        reject(new Error("INVALID_JSON"));
      }
    });
    req.on("error", reject);
  });
}

function verifyWebhookSignature(rawBody, parsedBody, signature, secretKey) {
  if (!secretKey || !signature) return false;
  const cleanSig = String(signature).replace(/^sha256=/i, "").trim();
  const candidates = [rawBody, JSON.stringify(parsedBody)];
  return candidates.some((payload) => {
    const hash = crypto.createHmac("sha256", secretKey).update(payload).digest("hex");
    if (hash.length !== cleanSig.length) return false;
    return crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(cleanSig));
  });
}

function generateValidCpfDigits() {
  const n = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  if (n.every((d) => d === n[0])) n[0] = (n[0] + 1) % 10;
  let sum1 = 0;
  for (let i = 0; i < 9; i++) sum1 += n[i] * (10 - i);
  const d1 = (sum1 * 10) % 11 >= 10 ? 0 : (sum1 * 10) % 11;
  n.push(d1);
  let sum2 = 0;
  for (let i = 0; i < 10; i++) sum2 += n[i] * (11 - i);
  const d2 = (sum2 * 10) % 11 >= 10 ? 0 : (sum2 * 10) % 11;
  n.push(d2);
  return n.join("");
}

function generateDefaultDonor() {
  const firstNames = ["Ana", "Carlos", "Fernanda", "Lucas", "Isabela", "Pedro", "Mariana", "João", "Camila", "Rafael", "Juliana", "Gustavo", "Patrícia", "Bruno", "Larissa"];
  const lastNames = ["Silva", "Santos", "Oliveira", "Souza", "Pereira", "Costa", "Rodrigues", "Almeida", "Nascimento", "Lima", "Araújo", "Fernandes", "Ribeiro", "Carvalho"];
  const domains = ["gmail.com", "hotmail.com", "outlook.com", "yahoo.com.br"];
  const ddds = [11, 21, 31, 41, 51, 61, 71, 81, 85, 19, 27, 48];
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const first = pick(firstNames);
  const last = pick(lastNames);
  const normalize = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const suffix = Math.floor(100 + Math.random() * 899);
  const ddd = pick(ddds);
  const phoneRest = `9${Math.floor(10000000 + Math.random() * 89999999)}`;
  return {
    name: `${first} ${last}`,
    email: `${normalize(first)}.${normalize(last)}${suffix}@${pick(domains)}`,
    document: generateValidCpfDigits(),
    phone: `55${ddd}${phoneRest}`
  };
}

async function handleCreatePayment(req, res) {
  if (!SELECTUSPAY_API_KEY) {
    return sendJson(res, 500, {
      success: false,
      message: "SELECTUSPAY_API_KEY não configurada no servidor."
    });
  }

  let bodyResult;
  try {
    bodyResult = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, 400, { success: false, message: "Corpo JSON inválido." });
  }

  const body = bodyResult.parsed || {};
  const amountCents = Number(body.amount);
  if (!Number.isInteger(amountCents) || amountCents < 1000) {
    return sendJson(res, 400, {
      success: false,
      message: "O valor mínimo para contribuição é R$ 10,00."
    });
  }

  const fallbackDonor = generateDefaultDonor();
  const customer = body.customer && typeof body.customer === "object" ? body.customer : {};
  const cleanDoc = String(customer.document || "").replace(/\D/g, "");
  const cleanPhone = String(customer.phone || "").replace(/\D/g, "");
  const finalName = String(customer.name || "").trim() || fallbackDonor.name;
  const finalEmail = String(customer.email || "").trim() || fallbackDonor.email;
  const finalDoc = cleanDoc.length === 11 ? cleanDoc : fallbackDonor.document;
  const finalPhone = cleanPhone
    ? (cleanPhone.startsWith("55") ? cleanPhone : `55${cleanPhone}`)
    : fallbackDonor.phone;

  const payload = {
    amount: amountCents,
    payment_method: "pix",
    customer: {
      name: finalName,
      email: finalEmail,
      document: finalDoc,
      phone: finalPhone
    },
    items: [
      {
        title: String(body.title || "Doação - Campanha Ajude o Kauê"),
        unit_price: amountCents,
        quantity: 1
      }
    ]
  };

  const trackingFields = [
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_content",
    "utm_term",
    "placement",
    "fbc",
    "fbp",
    "ttclid"
  ];
  for (const field of trackingFields) {
    if (body[field]) {
      payload[field] = String(body[field]);
    }
  }

  try {
    const upstreamRes = await fetch(`${SELECTUSPAY_BASE_URL}/v1/create-payment`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${SELECTUSPAY_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const data = await upstreamRes.json().catch(() => ({}));
    if (!upstreamRes.ok) {
      return sendJson(res, upstreamRes.status, {
        success: false,
        message: (data.error && data.error.message) || data.message || "Erro ao gerar cobrança PIX na SelectusPay.",
        error: data.error || null
      });
    }

    if (data && data.id) {
      transactionStore.set(data.id, {
        id: data.id,
        status: data.status || "pending",
        amount: data.amount || amountCents,
        created_at: data.created_at || new Date().toISOString(),
        paid_at: data.paid_at || null
      });
    }

    return sendJson(res, 201, data);
  } catch (err) {
    return sendJson(res, 502, {
      success: false,
      message: "Falha de comunicação com a API da SelectusPay."
    });
  }
}

async function handleCheckStatus(req, res, transactionId) {
  const localTx = transactionStore.get(transactionId);

  // Caso a transação já tenha sido atualizada via webhook, retorna imediatamente
  if (localTx && localTx.status && localTx.status !== "pending") {
    return sendJson(res, 200, localTx);
  }

  // Tenta consultar o endpoint de status caso esteja ativo na SelectusPay
  try {
    const upstreamRes = await fetch(`${SELECTUSPAY_BASE_URL}/v1/payment/${encodeURIComponent(transactionId)}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${SELECTUSPAY_API_KEY}`
      }
    });

    if (upstreamRes.ok) {
      const data = await upstreamRes.json().catch(() => null);
      if (data && data.status) {
        const updated = { ...(localTx || {}), ...data };
        transactionStore.set(transactionId, updated);
        return sendJson(res, 200, updated);
      }
    }
  } catch (_) {}

  if (localTx) {
    return sendJson(res, 200, localTx);
  }

  return sendJson(res, 404, { success: false, message: "Transação não encontrada." });
}

async function handleWebhook(req, res) {
  let bodyResult;
  try {
    bodyResult = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, 400, { error: "Payload inválido" });
  }

  const signature =
    req.headers["x-selectuspay-signature"] ||
    req.headers["x-trackapi-signature"] ||
    "";

  if (SELECTUSPAY_SECRET_KEY) {
    const valid = verifyWebhookSignature(
      bodyResult.raw || "",
      bodyResult.parsed,
      signature,
      SELECTUSPAY_SECRET_KEY
    );
    if (!valid) {
      return sendJson(res, 401, { error: "Assinatura inválida" });
    }
  }

  const body = bodyResult.parsed || {};
  const txId = body.transaction_id || body.id;
  if (txId) {
    const prev = transactionStore.get(txId) || {};
    let nextStatus = body.status || prev.status || "pending";
    if (body.event === "payment.approved") nextStatus = "approved";
    if (body.event === "payment.expired") nextStatus = "expired";
    if (body.event === "payment.refunded") nextStatus = "refunded";

    transactionStore.set(txId, {
      ...prev,
      id: txId,
      status: nextStatus,
      paid_at: body.paid_at || prev.paid_at || null,
      updated_at: new Date().toISOString()
    });
  }

  return sendJson(res, 200, { ok: true });
}

function serveStaticFile(req, res, urlPath) {
  const safePath = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const resolved = path.resolve(ROOT_DIR, safePath);

  // Impede acesso fora do diretório do projeto ou a arquivos sensíveis
  const basename = path.basename(resolved);
  if (!resolved.startsWith(ROOT_DIR) || basename.startsWith(".env") || basename === "server.js") {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  fs.readFile(resolved, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Not found");
    }
    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const reqUrl = (req.url || "/").split("?")[0];
  let decodedPath = "/";
  try {
    decodedPath = decodeURIComponent(reqUrl);
  } catch (_) {
    res.writeHead(400);
    return res.end("Bad Request");
  }

  if (req.method === "POST" && decodedPath === "/api/pix/create") {
    return handleCreatePayment(req, res);
  }

  if (req.method === "GET" && decodedPath.startsWith("/api/pix/status/")) {
    const txId = decodedPath.slice("/api/pix/status/".length).trim();
    if (!txId) return sendJson(res, 400, { success: false, message: "ID ausente." });
    return handleCheckStatus(req, res, txId);
  }

  if (req.method === "POST" && decodedPath === "/api/webhook/selectuspay") {
    return handleWebhook(req, res);
  }

  if (req.method === "GET" || req.method === "HEAD") {
    return serveStaticFile(req, res, decodedPath);
  }

  sendJson(res, 405, { success: false, message: "Método não permitido." });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
