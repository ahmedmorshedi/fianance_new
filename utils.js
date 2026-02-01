// ===== Material Finance Utils (Exact Rational + Formatting + CSV + Storage) =====

// gcd BigInt
function gcd(a, b) {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b) { const t = a % b; a = b; b = t; }
  return a;
}

export class Rat {
  constructor(n, d = 1n) {
    if (d === 0n) throw new Error("Division by zero");
    if (d < 0n) { n = -n; d = -d; }
    if (n === 0n) { this.n = 0n; this.d = 1n; return; }
    const g = gcd(n, d);
    this.n = n / g; this.d = d / g;
  }
  static zero() { return new Rat(0n, 1n); }
  static one() { return new Rat(1n, 1n); }
  add(o) { return new Rat(this.n * o.d + o.n * this.d, this.d * o.d); }
  sub(o) { return new Rat(this.n * o.d - o.n * this.d, this.d * o.d); }
  mul(o) { return new Rat(this.n * o.n, this.d * o.d); }
  div(o) { return new Rat(this.n * o.d, this.d * o.n); }
  isZero() { return this.n === 0n; }
  cmp(o) {
    const a = this.n * o.d, b = o.n * this.d;
    return a === b ? 0 : (a > b ? 1 : -1);
  }
  min(o) { return this.cmp(o) <= 0 ? this : o; }

  // decimal output with either CUT or ROUND (for display only)
  toDecimal(decimals = 6, mode = "cut") {
    decimals = Math.max(0, Math.min(30, parseInt(decimals, 10) || 0));
    if (this.n === 0n) return "0";
    const neg = this.n < 0n;
    let n = neg ? -this.n : this.n;
    const d = this.d;

    const ip = n / d;
    let rem = n % d;
    if (decimals === 0) return (neg ? "-" : "") + ip.toString();

    const needed = decimals + (mode === "round" ? 1 : 0);
    let digs = [];
    for (let i = 0; i < needed; i++) {
      rem *= 10n;
      const dig = rem / d;
      rem = rem % d;
      digs.push(Number(dig));
      if (rem === 0n && mode !== "round") break;
    }

    if (mode === "round" && digs.length > decimals) {
      const extra = digs.pop();
      if (extra >= 5) {
        for (let i = digs.length - 1; i >= 0; i--) {
          if (digs[i] < 9) { digs[i]++; break; }
          digs[i] = 0;
          if (i === 0) {
            return (neg ? "-" : "") + (ip + 1n).toString() + (decimals ? ("." + digs.join("").padEnd(decimals, "0")) : "");
          }
        }
      }
    }

    const frac = digs.join("").padEnd(decimals, "0");
    return (neg ? "-" : "") + ip.toString() + (decimals ? ("." + frac) : "");
  }
}

// parse decimal string -> Rat
export function ratFromDecimal(str) {
  if (str == null) return Rat.zero();
  let s = String(str).trim();
  if (s === "") return Rat.zero();
  s = s.replaceAll("٬", "").replaceAll(",", "").replaceAll("٫", ".");
  if (s[0] === "+") s = s.slice(1);
  if (!/^[-]?\d+(\.\d+)?$/.test(s)) return Rat.zero();
  const neg = s.startsWith("-");
  if (neg) s = s.slice(1);
  const [i, f = ""] = s.split(".");
  const scale = BigInt(f.length);
  const denom = 10n ** scale;
  const numer = BigInt(i || "0") * denom + (f ? BigInt(f) : 0n);
  return new Rat(neg ? -numer : numer, denom);
}

export function ratFromPercent(str) {
  return ratFromDecimal(str).div(new Rat(100n, 1n));
}

export function clampInt(v, min, max) {
  let n = parseInt(String(v ?? "").trim(), 10);
  if (!Number.isFinite(n)) n = 0;
  return Math.max(min, Math.min(max, n));
}

export function uid(prefix = "id") {
  return prefix + "-" + Math.random().toString(16).slice(2) + "-" + Date.now().toString(16);
}

// Display options: rounded2 true => round to 2; else cut with decimals
export function formatMoney(r, { rounded2 = false, decimals = 6, currency = "SAR" } = {}) {
  const mode = rounded2 ? "round" : "cut";
  const dec = rounded2 ? 2 : decimals;
  return `${r.toDecimal(dec, mode)} ${currency}`;
}

// CSV Export
export function exportCSV(filename, headers, rows) {
  const esc = (v) => {
    const s = String(v ?? "");
    if (/[",\n]/.test(s)) return `"${s.replaceAll('"', '""')}"`;
    return s;
  };
  const csv = [
    headers.map(esc).join(","),
    ...rows.map(r => headers.map(h => esc(r[h])).join(","))
  ].join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// Storage helpers
export function saveJSON(key, obj) {
  localStorage.setItem(key, JSON.stringify(obj));
}
export function loadJSON(key) {
  const raw = localStorage.getItem(key);
  try {
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    console.error("JSON parse error", e);
    return null;
  }
}

// --- Order Management (mock DB) ---
const ORDERS_KEY = "material_finance_orders_db";

export function saveOrder(order) {
  const orders = loadJSON(ORDERS_KEY) || [];
  orders.push(order);
  saveJSON(ORDERS_KEY, orders);
  Logger.log("ORDER_SAVED", { orderId: order.id, total: order.grandTotal });
}

export function getOrders() {
  return loadJSON(ORDERS_KEY) || [];
}

export function getLastOrder() {
  const orders = getOrders();
  return orders.length > 0 ? orders[orders.length - 1] : null;
}

// --- Logger (Audit Trail) ---
const LOGS_KEY = "material_finance_logs";

export class Logger {
  static log(eventName, metadata = {}, status = "success") {
    const entry = {
      timestamp: new Date().toISOString(),
      eventId: uid("evt"),
      eventName,
      status,
      metadata,
      actor: "user", // simplified
      url: window.location.pathname
    };

    const logs = loadJSON(LOGS_KEY) || [];
    logs.push(entry);
    // Keep last 1000 logs
    if (logs.length > 1000) logs.shift();
    saveJSON(LOGS_KEY, logs);
    console.log("[AuditLog]", entry);
  }

  static getLogs() {
    return loadJSON(LOGS_KEY) || [];
  }

  static clear() {
    localStorage.removeItem(LOGS_KEY);
  }

  static exportLogs() {
    const logs = this.getLogs();
    if (!logs.length) { alert("No logs found"); return; }
    const headers = ["timestamp", "eventName", "status", "metadata"];
    const rows = logs.map(l => ({
      timestamp: l.timestamp,
      eventName: l.eventName,
      status: l.status,
      metadata: JSON.stringify(l.metadata).replaceAll('"', "'")
    }));
    exportCSV("audit_logs.csv", headers, rows);
  }
}
