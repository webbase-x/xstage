/* ตารางคำนวณ: ตัวคิดสูตรและการปรับการอ้างอิง (ไม่แตะหน้าจอ) */
(root => {
const colName = c => { let s = ""; for (c++; c > 0; c = Math.floor((c - 1) / 26)) s = String.fromCharCode(65 + (c - 1) % 26) + s; return s };
const colNum = s => [...s.toUpperCase()].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
const addr = (r, c) => colName(c) + (r + 1);
const parseAddr = a => { const m = /^\$?([A-Za-z]{1,3})\$?(\d{1,7})$/.exec(String(a).trim()); return m ? [+m[2] - 1, colNum(m[1])] : null };
const err = e => ({ e });
const isErr = v => v !== null && typeof v === "object" && !!v.e;

/* ---------- แยกคำ ---------- */
const TOKEN = /(\s+)|("(?:[^"]|"")*"?)|((?:'(?:[^']|'')+'|[A-Za-z_\u0E00-\u0E7F][\w.\u0E00-\u0E7F]*)!)?(\$?[A-Za-z]{1,3}\$?\d{1,7}(?![\w(])(?::\$?[A-Za-z]{1,3}\$?\d{1,7})?|\$?[A-Za-z]{1,3}:\$?[A-Za-z]{1,3}(?![\w(])|\$?\d{1,7}:\$?\d{1,7})|(#(?:DIV\/0!|NAME\?|REF!|VALUE!|N\/A|NUM!|CIRC!))|(\d+(?:\.\d*)?(?:[eE][+-]?\d+)?|\.\d+)|([A-Za-z_\u0E00-\u0E7F][\w.\u0E00-\u0E7F]*)|(<>|<=|>=|[-+*/^&=<>%(),;:{}])|(.)/g;
function lex(src) {
  const out = []; TOKEN.lastIndex = 0; let m;
  while ((m = TOKEN.exec(src))) {
    if (m[1]) out.push({ t: "ws", x: m[0] });
    else if (m[2]) out.push({ t: "str", x: m[0] });
    else if (m[4]) out.push({ t: "ref", x: m[0], sheet: m[3] ? m[3].slice(0, -1).replace(/^'|'$/g, "").replace(/''/g, "'") : null, ref: m[4], pre: m[3] || "" });
    else if (m[5]) out.push({ t: "err", x: m[0] });
    else if (m[6]) out.push({ t: "num", x: m[0] });
    else if (m[7]) out.push({ t: "id", x: m[0] });
    else if (m[8]) out.push({ t: "op", x: m[0] });
    else out.push({ t: "bad", x: m[0] });
  }
  return out;
}

/* ---------- ไวยากรณ์ ---------- */
function parse(src) {
  const t = lex(src).filter(k => k.t !== "ws"); let i = 0;
  const peek = () => t[i], take = x => t[i] && t[i].t === "op" && t[i].x === x ? ++i : 0;
  const need = x => { if (!take(x)) throw 0 };
  const bin = (next, ops) => () => { let a = next(); while (peek() && peek().t === "op" && ops.includes(peek().x)) { const op = t[i++].x; a = { k: "bin", op, a, b: next() } } return a };
  const prim = () => {
    const k = t[i++]; if (!k) throw 0;
    if (k.t === "num") return { k: "val", v: +k.x };
    if (k.t === "str") return { k: "val", v: k.x.slice(1, k.x.endsWith('"') && k.x.length > 1 ? -1 : undefined).replace(/""/g, '"') };
    if (k.t === "err") return { k: "val", v: err(k.x) };
    if (k.t === "ref") return { k: "ref", sheet: k.sheet, ref: k.ref };
    if (k.t === "id") {
      const up = k.x.toUpperCase();
      if (take("(")) { const args = []; if (!take(")")) { do { if (peek() && peek().t === "op" && (peek().x === "," || peek().x === ";" || peek().x === ")")) args.push({ k: "val", v: null }); else args.push(cmp()) } while (take(",") || take(";")); need(")") } return { k: "fn", name: up, args } }
      if (up === "TRUE" || up === "FALSE") return { k: "val", v: up === "TRUE" };
      return { k: "val", v: err("#NAME?") };
    }
    if (k.x === "(") { const a = cmp(); need(")"); return a }
    if (k.x === "{") { const items = []; do items.push(cmp()); while (take(",") || take(";")); need("}"); return { k: "arr", items } }
    throw 0;
  };
  const post = () => { let a = prim(); while (take("%")) a = { k: "bin", op: "/", a, b: { k: "val", v: 100 } }; return a };
  const unary = () => take("-") ? { k: "neg", a: unary() } : take("+") ? unary() : post();
  const pow = bin(unary, ["^"]), mul = bin(pow, ["*", "/"]), sum = bin(mul, ["+", "-"]), cat = bin(sum, ["&"]), cmp = bin(cat, ["=", "<>", "<", ">", "<=", ">="]);
  const tree = cmp(); if (i < t.length) throw 0; return tree;
}

/* ---------- ค่า ---------- */
const thaiToArabic = s => String(s).replace(/[๐-๙]/g, d => "๐๑๒๓๔๕๖๗๘๙".indexOf(d));
const toThai = s => String(s).replace(/\d/g, d => "๐๑๒๓๔๕๖๗๘๙"[d]);
const EPOCH = Date.UTC(1899, 11, 30);
const serial = (y, m, d) => Math.round((Date.UTC(y, m - 1, d) - EPOCH) / 864e5);
const fromSerial = n => new Date(EPOCH + Math.round(n * 864e5));
/* ข้อความที่พิมพ์ → ค่า + รูปแบบที่เดาได้ */
function parseInput(text) {
  const raw = String(text);
  if (raw === "") return { v: null };
  if (raw[0] === "'") return { v: raw.slice(1), t: 1 };
  if (raw[0] === "=" && raw.length > 1) return { v: raw };
  const s = thaiToArabic(raw.trim()), thai = /[๐-๙]/.test(raw);
  if (/^(true|false)$/i.test(s)) return { v: s.toLowerCase() === "true" };
  let m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (m) { let y = +m[3]; if (y > 2400) y -= 543; const d = +m[1], mo = +m[2]; if (mo >= 1 && mo <= 12 && d >= 1 && d <= new Date(y, mo, 0).getDate()) return { v: serial(y, mo, d), nf: "date" } }
  m = /^(\d{1,2}):(\d{2})$/.exec(s);
  if (m && +m[1] < 24 && +m[2] < 60) return { v: (+m[1] * 60 + +m[2]) / 1440, nf: "time" };
  m = /^([-+])?(฿)?((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d*)?|\.\d+)(%)?$/.exec(s);
  if (m && !/^0\d/.test(m[3])) {
    let n = parseFloat(m[3].replace(/,/g, "")); if (m[1] === "-") n = -n;
    if (m[4]) return { v: n / 100, nf: m[3].includes(".") ? "percent2" : "percent" };
    return { v: n, nf: m[2] ? "baht" : thai ? (m[3].includes(".") ? "thai2" : "thai") : m[3].includes(",") ? (m[3].includes(".") ? "number2" : "comma") : undefined };
  }
  return { v: raw };
}
const num = v => {
  if (isErr(v)) throw v;
  if (v === null || v === "") return 0;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (typeof v === "number") return v;
  const p = parseInput(v); if (typeof p.v === "number") return p.v;
  throw err("#VALUE!");
};
const str = v => { if (isErr(v)) throw v; return v === null ? "" : typeof v === "boolean" ? (v ? "TRUE" : "FALSE") : typeof v === "number" ? String(+v.toPrecision(15)) : v };
const truth = v => { if (typeof v === "string" && /^(true|false)$/i.test(v)) return v.toLowerCase() === "true"; return num(v) !== 0 };
const cmpVal = (a, b) => {
  if (a === null) a = typeof b === "string" ? "" : typeof b === "boolean" ? false : 0;
  if (b === null) b = typeof a === "string" ? "" : typeof a === "boolean" ? false : 0;
  const rank = v => typeof v === "number" ? 0 : typeof v === "string" ? 1 : 2;
  if (rank(a) !== rank(b)) return rank(a) - rank(b);
  if (typeof a === "string") return a.localeCompare(b, "th", { sensitivity: "accent" });
  return a < b ? -1 : a > b ? 1 : 0;
};
/* เกณฑ์แบบ COUNTIF: ">=5", "สม*", 3 */
function criteria(c) {
  if (typeof c !== "string") return v => v !== null && cmpVal(v, c) === 0;
  const m = /^(<>|<=|>=|=|<|>)?([\s\S]*)$/.exec(c), op = m[1] || "=", raw = m[2], p = parseInput(raw), target = typeof p.v === "number" ? p.v : raw;
  if (typeof target === "string" && (op === "=" || op === "<>")) {
    const re = new RegExp("^" + target.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$", "i");
    return v => (op === "=") === re.test(v === null ? "" : String(v));
  }
  return v => {
    if (v === null || isErr(v) || typeof v !== typeof target) return op === "<>";
    const d = cmpVal(v, target);
    return op === "=" ? d === 0 : op === "<>" ? d !== 0 : op === "<" ? d < 0 : op === ">" ? d > 0 : op === "<=" ? d <= 0 : d >= 0;
  };
}
const BAHT_D = ["ศูนย์", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"], BAHT_P = ["", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน"];
function bahtInt(n) {
  if (n >= 1e6) return bahtInt(Math.floor(n / 1e6)) + "ล้าน" + (n % 1e6 ? bahtInt(n % 1e6) : "");
  const s = String(n); let out = "";
  [...s].forEach((ch, i) => { const d = +ch, p = s.length - 1 - i; if (!d) return; out += (p === 1 && d === 1 ? "" : p === 1 && d === 2 ? "ยี่" : p === 0 && d === 1 && n > 10 ? "เอ็ด" : BAHT_D[d]) + BAHT_P[p] });
  return out;
}
function bahtText(n) {
  const neg = n < 0, sat = Math.round(Math.abs(n) * 100), b = Math.floor(sat / 100), s = sat % 100;
  return (neg ? "ลบ" : "") + (b || !s ? (b ? bahtInt(b) : "ศูนย์") + "บาท" : "") + (s ? bahtInt(s) + "สตางค์" : "ถ้วน");
}

/* ---------- รูปแบบตัวเลข ---------- */
const NF = {
  general: null, number0: "0", number2: "#,##0.00", comma: "#,##0", baht: '"฿"#,##0.00', percent: "0%", percent2: "0.00%",
  date: "d/m/yyyy", datelong: "[$-D07041E]d mmmm yyyy", time: "h:mm", text: "@", thai: "[$-D00041E]0", thai2: "[$-D00041E]#,##0.00", sci: "0.00E+00", frac: "# ??/??",
};
const grouped = (n, d) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
function format(v, nf, dec) {
  if (v === null) return "";
  if (isErr(v)) return v.e;
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  if (typeof v === "string") return v;
  if (!isFinite(v)) return "#NUM!";
  const d = def => dec === undefined ? def : dec;
  switch (nf) {
    case "number0": return v.toFixed(d(0));
    case "sci": return v.toExponential(d(2)).replace(/e([+-])(\d+)$/, (m, sign, n) => "E" + sign + n.padStart(2, "0"));
    case "frac": {
      const a = Math.abs(v); let whole = Math.floor(a), best = [0, 1], err_ = a - whole;
      for (let q = 1; q <= 99; q++) { const p = Math.round((a - whole) * q), e = Math.abs(a - whole - p / q); if (e < err_ - 1e-12) best = [p, q], err_ = e }
      if (best[0] === best[1]) whole++, best = [0, 1];
      return (v < 0 && (whole || best[0]) ? "-" : "") + (best[0] ? (whole ? whole + " " : "") + best[0] + "/" + best[1] : String(whole));
    }
    case "number2": return grouped(v, d(2));
    case "comma": return grouped(v, d(0));
    case "baht": return (v < 0 ? "-฿" : "฿") + grouped(Math.abs(v), d(2));
    case "percent": return (v * 100).toFixed(d(0)) + "%";
    case "percent2": return (v * 100).toFixed(d(2)) + "%";
    case "date": { const x = fromSerial(v); return x.getUTCDate() + "/" + (x.getUTCMonth() + 1) + "/" + (x.getUTCFullYear() + 543) }
    case "datelong": { const x = fromSerial(v); return toThai(x.getUTCDate() + " " + new Intl.DateTimeFormat("th-TH", { month: "long", timeZone: "UTC" }).format(x) + " " + (x.getUTCFullYear() + 543)) }
    case "time": { const m = Math.round((v % 1) * 1440); return Math.floor(m / 60) % 24 + ":" + String(m % 60).padStart(2, "0") }
    case "thai": return toThai(d(0) ? v.toFixed(d(0)) : String(Math.round(v)));
    case "thai2": return toThai(grouped(v, d(2)));
    default:
      if (dec !== undefined) return v.toFixed(dec);
      return Math.abs(v) >= 1e15 || v && Math.abs(v) < 1e-9 ? v.toExponential(5) : String(+v.toPrecision(12));
  }
}

/* ---------- ฟังก์ชัน ---------- */
const flat = args => args.flatMap(a => a && a.range ? a.values.flat() : a && a.list ? a.list : [a]);
/* ตัวเลขแบบ SUM: ข้อความในช่วงถูกข้าม ส่วนที่พิมพ์ตรง ๆ แปลงเป็นเลข */
const nums = args => args.flatMap(a => {
  if (a && (a.range || a.list)) return flat([a]).filter(v => { if (isErr(v)) throw v; return typeof v === "number" });
  return a === null ? [] : [num(a)];
});
const one = a => { if (a && a.range) { if (a.values.length === 1 && a.values[0].length === 1) return a.values[0][0]; throw err("#VALUE!") } if (a && a.list) return a.list[0]; return a };
const table = a => a && a.range ? a.values : a && a.list ? [a.list] : [[a]];
const mean = x => { if (!x.length) throw err("#DIV/0!"); return x.reduce((a, b) => a + b, 0) / x.length };
const variance = (x, sample) => { const m = mean(x); if (x.length < (sample ? 2 : 1)) throw err("#DIV/0!"); return x.reduce((s, v) => s + (v - m) ** 2, 0) / (x.length - (sample ? 1 : 0)) };
const median = x => { if (!x.length) throw err("#NUM!"); const s = [...x].sort((a, b) => a - b), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2 };
const roundTo = (v, d, f) => { const k = 10 ** Math.trunc(d); return Math.sign(v) * f(+(Math.abs(v) * k).toPrecision(15)) / k };
function ifsRows(args, from) { /* คืนดัชนีที่ผ่านทุกเกณฑ์ */
  let keep = null;
  for (let i = from; i < args.length; i += 2) {
    const vals = table(args[i]).flat(), test = criteria(one(args[i + 1]));
    keep = keep || vals.map((_, k) => k);
    keep = keep.filter(k => test(vals[k] === undefined ? null : vals[k]));
  }
  return keep || [];
}
function lookup(key, list, exact) {
  if (exact) { const test = typeof key === "string" && /[*?]/.test(key) ? criteria(key) : v => v !== null && cmpVal(v, key) === 0; return list.findIndex(test) }
  let hit = -1; for (let i = 0; i < list.length; i++) { const v = list[i]; if (v === null || typeof v !== typeof key) continue; if (cmpVal(v, key) <= 0) hit = i; else break } return hit;
}
const FN = {
  SUM: a => nums(a).reduce((x, y) => x + y, 0),
  AVERAGE: a => mean(nums(a)),
  MIN: a => { const x = nums(a); return x.length ? Math.min(...x) : 0 },
  MAX: a => { const x = nums(a); return x.length ? Math.max(...x) : 0 },
  PRODUCT: a => nums(a).reduce((x, y) => x * y, 1),
  COUNT: a => flat(a).filter(v => typeof v === "number").length,
  COUNTA: a => flat(a).filter(v => v !== null && v !== "").length,
  COUNTBLANK: a => flat(a).filter(v => v === null || v === "").length,
  MEDIAN: a => median(nums(a)),
  MODE: a => { const m = new Map(); for (const v of nums(a)) m.set(v, (m.get(v) || 0) + 1); let best, n = 1; for (const [v, c] of m) if (c > n) best = v, n = c; if (best === undefined) throw err("#N/A"); return best },
  STDEV: a => Math.sqrt(variance(nums(a), true)), "STDEV.S": a => Math.sqrt(variance(nums(a), true)),
  STDEVP: a => Math.sqrt(variance(nums(a), false)), "STDEV.P": a => Math.sqrt(variance(nums(a), false)),
  VAR: a => variance(nums(a), true), VARP: a => variance(nums(a), false),
  LARGE: a => { const s = nums([a[0]]).sort((x, y) => y - x), k = num(one(a[1])); if (k < 1 || k > s.length) throw err("#NUM!"); return s[k - 1] },
  SMALL: a => { const s = nums([a[0]]).sort((x, y) => x - y), k = num(one(a[1])); if (k < 1 || k > s.length) throw err("#NUM!"); return s[k - 1] },
  RANK: a => { const v = num(one(a[0])), s = nums([a[1]]), up = a.length > 2 && truth(one(a[2])); if (!s.includes(v)) throw err("#N/A"); return s.filter(x => up ? x < v : x > v).length + 1 },
  COUNTIF: a => flat([a[0]]).filter(criteria(one(a[1]))).length,
  COUNTIFS: a => ifsRows(a, 0).length,
  SUMIF: a => { const test = criteria(one(a[1])), k = table(a[0]).flat(), s = a[2] === undefined ? k : table(a[2]).flat(); return k.reduce((t, v, i) => t + (test(v) && typeof s[i] === "number" ? s[i] : 0), 0) },
  AVERAGEIF: a => { const test = criteria(one(a[1])), k = table(a[0]).flat(), s = a[2] === undefined ? k : table(a[2]).flat(); return mean(k.flatMap((v, i) => test(v) && typeof s[i] === "number" ? [s[i]] : [])) },
  SUMIFS: a => { const s = table(a[0]).flat(); return ifsRows(a, 1).reduce((t, i) => t + (typeof s[i] === "number" ? s[i] : 0), 0) },
  AVERAGEIFS: a => { const s = table(a[0]).flat(); return mean(ifsRows(a, 1).flatMap(i => typeof s[i] === "number" ? [s[i]] : [])) },
  MAXIFS: a => { const s = table(a[0]).flat(), x = ifsRows(a, 1).flatMap(i => typeof s[i] === "number" ? [s[i]] : []); return x.length ? Math.max(...x) : 0 },
  MINIFS: a => { const s = table(a[0]).flat(), x = ifsRows(a, 1).flatMap(i => typeof s[i] === "number" ? [s[i]] : []); return x.length ? Math.min(...x) : 0 },
  SUMPRODUCT: a => { const l = a.map(x => table(x).flat()); if (l.some(x => x.length !== l[0].length)) throw err("#VALUE!"); return l[0].reduce((t, _, i) => t + l.reduce((p, x) => p * (typeof x[i] === "number" ? x[i] : 0), 1), 0) },
  ABS: a => Math.abs(num(one(a[0]))), INT: a => Math.floor(num(one(a[0]))), SQRT: a => { const v = num(one(a[0])); if (v < 0) throw err("#NUM!"); return Math.sqrt(v) },
  MOD: a => { const x = num(one(a[0])), y = num(one(a[1])); if (!y) throw err("#DIV/0!"); return x - y * Math.floor(x / y) },
  POWER: a => num(one(a[0])) ** num(one(a[1])), PI: () => Math.PI,
  ROUND: a => roundTo(num(one(a[0])), a[1] === undefined ? 0 : num(one(a[1])), Math.round),
  ROUNDUP: a => roundTo(num(one(a[0])), a[1] === undefined ? 0 : num(one(a[1])), Math.ceil),
  ROUNDDOWN: a => roundTo(num(one(a[0])), a[1] === undefined ? 0 : num(one(a[1])), Math.floor),
  CEILING: a => { const v = num(one(a[0])), s = a[1] === undefined ? 1 : num(one(a[1])); return s ? Math.ceil(v / s) * s : 0 },
  FLOOR: a => { const v = num(one(a[0])), s = a[1] === undefined ? 1 : num(one(a[1])); return s ? Math.floor(v / s) * s : 0 },
  RAND: () => Math.random(), RANDBETWEEN: a => { const l = Math.ceil(num(one(a[0]))), h = Math.floor(num(one(a[1]))); return l + Math.floor(Math.random() * (h - l + 1)) },
  AND: a => flat(a).filter(v => v !== null).every(truth), OR: a => flat(a).filter(v => v !== null).some(truth), NOT: a => !truth(one(a[0])),
  CONCAT: a => flat(a).map(str).join(""), CONCATENATE: a => flat(a).map(str).join(""),
  TEXTJOIN: a => { const sep = str(one(a[0])), skip = truth(one(a[1])); return flat(a.slice(2)).map(str).filter(v => !skip || v !== "").join(sep) },
  LEFT: a => str(one(a[0])).slice(0, a[1] === undefined ? 1 : Math.max(0, num(one(a[1])))),
  RIGHT: a => { const s = str(one(a[0])), n = a[1] === undefined ? 1 : Math.max(0, num(one(a[1]))); return n ? s.slice(-n) : "" },
  MID: a => { const s = str(one(a[0])), at = num(one(a[1])), n = num(one(a[2])); if (at < 1 || n < 0) throw err("#VALUE!"); return s.substr(at - 1, n) },
  LEN: a => str(one(a[0])).length, TRIM: a => str(one(a[0])).trim().replace(/ +/g, " "),
  UPPER: a => str(one(a[0])).toUpperCase(), LOWER: a => str(one(a[0])).toLowerCase(),
  PROPER: a => str(one(a[0])).toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()),
  SUBSTITUTE: a => { const s = str(one(a[0])), f = str(one(a[1])), t = str(one(a[2])); if (!f) return s; if (a[3] === undefined) return s.split(f).join(t); const p = s.split(f), n = num(one(a[3])); return n >= 1 && n < p.length ? p.slice(0, n).join(f) + t + p.slice(n).join(f) : s },
  FIND: a => { const i = str(one(a[1])).indexOf(str(one(a[0])), a[2] === undefined ? 0 : num(one(a[2])) - 1); if (i < 0) throw err("#VALUE!"); return i + 1 },
  SEARCH: a => { const i = str(one(a[1])).toLowerCase().indexOf(str(one(a[0])).toLowerCase(), a[2] === undefined ? 0 : num(one(a[2])) - 1); if (i < 0) throw err("#VALUE!"); return i + 1 },
  REPT: a => str(one(a[0])).repeat(Math.max(0, Math.min(1000, num(one(a[1]))))),
  VALUE: a => num(str(one(a[0]))),
  TEXT: a => { const v = one(a[0]), f = str(one(a[1])); if (/^[dmy]|mmmm|yyyy/i.test(f)) return format(num(v), /mmm/i.test(f) ? "datelong" : "date"); const d = (f.split(".")[1] || "").replace(/[^0#]/g, "").length; const n = num(v); return f.includes("%") ? (n * 100).toFixed(d) + "%" : f.includes(",") ? grouped(n, d) : n.toFixed(d).padStart((f.split(".")[0].match(/0/g) || []).length + (d ? d + 1 : 0), "0") },
  BAHTTEXT: a => bahtText(num(one(a[0]))),
  THAINUMSTRING: a => toThai(str(one(a[0]))), THAIDIGIT: a => toThai(str(one(a[0]))),
  VLOOKUP: a => { const key = one(a[0]), t = table(a[1]), c = num(one(a[2])), exact = a[3] !== undefined && !truth(one(a[3])); if (c < 1 || c > t[0].length) throw err("#REF!"); const i = lookup(key, t.map(r => r[0]), exact); if (i < 0) throw err("#N/A"); return t[i][c - 1] },
  HLOOKUP: a => { const key = one(a[0]), t = table(a[1]), r = num(one(a[2])), exact = a[3] !== undefined && !truth(one(a[3])); if (r < 1 || r > t.length) throw err("#REF!"); const i = lookup(key, t[0], exact); if (i < 0) throw err("#N/A"); return t[r - 1][i] },
  XLOOKUP: a => { const i = lookup(one(a[0]), table(a[1]).flat(), true); if (i < 0) { if (a[3] !== undefined) return one(a[3]); throw err("#N/A") } return table(a[2]).flat()[i] ?? null },
  MATCH: a => { const list = table(a[1]).flat(), mode = a[2] === undefined ? 1 : num(one(a[2])), key = one(a[0]); let i; if (mode === 0) i = lookup(key, list, true); else if (mode > 0) i = lookup(key, list, false); else { i = -1; list.forEach((v, k) => { if (v !== null && cmpVal(v, key) >= 0) i = k }) } if (i < 0) throw err("#N/A"); return i + 1 },
  INDEX: a => { const t = table(a[0]); let r = a[1] === undefined ? 1 : num(one(a[1])), c = a[2] === undefined ? 1 : num(one(a[2])); if (t.length === 1 && a[2] === undefined) c = r, r = 1; const v = t[r - 1] && t[r - 1][c - 1]; if (v === undefined) throw err("#REF!"); return v },
  CHOOSE: a => { const i = num(one(a[0])); if (i < 1 || i >= a.length) throw err("#VALUE!"); return one(a[i]) },
  TODAY: () => { const d = new Date(); return serial(d.getFullYear(), d.getMonth() + 1, d.getDate()) },
  NOW: () => { const d = new Date(); return serial(d.getFullYear(), d.getMonth() + 1, d.getDate()) + (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds()) / 86400 },
  DATE: a => serial(num(one(a[0])), num(one(a[1])), num(one(a[2]))),
  YEAR: a => fromSerial(num(one(a[0]))).getUTCFullYear(), MONTH: a => fromSerial(num(one(a[0]))).getUTCMonth() + 1, DAY: a => fromSerial(num(one(a[0]))).getUTCDate(),
  WEEKDAY: a => fromSerial(num(one(a[0]))).getUTCDay() + 1,
  PMT: a => { const r = num(one(a[0])), n = num(one(a[1])), pv = num(one(a[2])), fv = a[3] === undefined ? 0 : num(one(a[3])), t = a[4] !== undefined && truth(one(a[4])) ? 1 : 0; if (!n) throw err("#NUM!"); if (!r) return -(pv + fv) / n; const k = (1 + r) ** n; return -(r * (pv * k + fv)) / ((1 + r * t) * (k - 1)) },
  FV: a => { const r = num(one(a[0])), n = num(one(a[1])), p = num(one(a[2])), pv = a[3] === undefined ? 0 : num(one(a[3])), t = a[4] !== undefined && truth(one(a[4])) ? 1 : 0; if (!r) return -(pv + p * n); const k = (1 + r) ** n; return -(pv * k + p * (1 + r * t) * (k - 1) / r) },
  PV: a => { const r = num(one(a[0])), n = num(one(a[1])), p = num(one(a[2])), fv = a[3] === undefined ? 0 : num(one(a[3])), t = a[4] !== undefined && truth(one(a[4])) ? 1 : 0; if (!r) return -(fv + p * n); const k = (1 + r) ** n; return -(fv + p * (1 + r * t) * (k - 1) / r) / k },
  NPV: a => { const r = num(one(a[0])); return nums(a.slice(1)).reduce((s, v, i) => s + v / (1 + r) ** (i + 1), 0) },
  ISBLANK: a => one(a[0]) === null, ISNUMBER: a => typeof one(a[0]) === "number", ISTEXT: a => typeof one(a[0]) === "string",
};
/* ฟังก์ชันที่ต้องคิดอาร์กิวเมนต์ทีละตัว */
const LAZY = {
  IF: (a, ev) => truth(one(ev(a[0]))) ? (a[1] ? one(ev(a[1])) : true) : a[2] ? one(ev(a[2])) : false,
  IFS: (a, ev) => { for (let i = 0; i + 1 < a.length; i += 2) if (truth(one(ev(a[i])))) return one(ev(a[i + 1])); throw err("#N/A") },
  IFERROR: (a, ev) => { try { const v = one(ev(a[0])); return isErr(v) ? one(ev(a[1])) : v } catch (e) { if (!isErr(e)) throw e; return one(ev(a[1])) } },
  IFNA: (a, ev) => { try { const v = one(ev(a[0])); return isErr(v) && v.e === "#N/A" ? one(ev(a[1])) : v } catch (e) { if (e.e !== "#N/A") throw e; return one(ev(a[1])) } },
  ISERROR: (a, ev) => { try { return isErr(one(ev(a[0]))) } catch (e) { if (!isErr(e)) throw e; return true } },
};

/* ---------- ตัวคิดทั้งสมุดงาน ---------- */
const used = s => { let r = 0, c = 0; for (const k in s.cells) { const [a, b] = k.split(",").map(Number); if (a >= r) r = a + 1; if (b >= c) c = b + 1 } return [r, c] };
const refBox = (ref, size) => {
  const [a, b = a] = ref.replace(/\$/g, "").split(":");
  if (/^[A-Za-z]+$/.test(a)) return [0, colNum(a), Math.max(0, size()[0] - 1), colNum(b)];
  if (/^\d+$/.test(a)) return [+a - 1, 0, +b - 1, Math.max(0, size()[1] - 1)];
  const p = parseAddr(a), q = parseAddr(b);
  return [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])];
};
function engine(wb) {
  const cache = new Map(), trees = new Map(), sizes = new Map(), busy = new Set();
  const size = s => { if (!sizes.has(s)) sizes.set(s, used(wb.sheets[s])); return sizes.get(s) };
  const value = (s, r, c) => {
    const cell = wb.sheets[s].cells[r + "," + c];
    if (!cell || cell.v === null || cell.v === undefined) return null;
    if (typeof cell.v !== "string" || cell.t || cell.v[0] !== "=" || cell.v.length < 2) return cell.v;
    const key = s + ":" + r + "," + c;
    if (cache.has(key)) return cache.get(key);
    if (busy.has(key)) return err("#CIRC!");
    busy.add(key);
    const v = run(cell.v.slice(1), s);
    busy.delete(key); cache.set(key, v); return v;
  };
  const run = (src, s) => {
    try {
      let tree = trees.get(src);
      if (!tree) trees.set(src, tree = parse(src));
      const v = one(ev(tree, s));
      return v === null ? 0 : typeof v === "number" && !isFinite(v) ? err("#NUM!") : v;
    } catch (e) { return isErr(e) ? e : err(e instanceof RangeError ? "#NUM!" : "#ERROR!") }
  };
  const ev = (n, s) => {
    switch (n.k) {
      case "val": if (isErr(n.v)) throw n.v; return n.v;
      case "arr": return { list: n.items.map(x => one(ev(x, s))) };
      case "ref": {
        let at = s;
        if (n.sheet !== null) { at = wb.sheets.findIndex(x => x.name.toLowerCase() === n.sheet.toLowerCase()); if (at < 0) throw err("#REF!") }
        const [r1, c1, r2, c2] = refBox(n.ref, () => size(at));
        if (!n.ref.includes(":")) { const v = value(at, r1, c1); if (isErr(v)) throw v; return v }
        if ((r2 - r1 + 1) * (c2 - c1 + 1) > 3e5) throw err("#NUM!");
        const values = [];
        for (let r = r1; r <= r2; r++) { const row = []; for (let c = c1; c <= c2; c++) row.push(value(at, r, c)); values.push(row) }
        return { range: true, values };
      }
      case "neg": return -num(one(ev(n.a, s)));
      case "bin": {
        const a = one(ev(n.a, s)), b = one(ev(n.b, s));
        if (n.op === "&") return str(a) + str(b);
        if ("+-*/^".includes(n.op)) {
          const x = num(a), y = num(b);
          if (n.op === "/" && !y) throw err("#DIV/0!");
          return n.op === "+" ? x + y : n.op === "-" ? x - y : n.op === "*" ? x * y : n.op === "/" ? x / y : x ** y;
        }
        if (isErr(a)) throw a; if (isErr(b)) throw b;
        const d = cmpVal(a, b);
        return n.op === "=" ? d === 0 : n.op === "<>" ? d !== 0 : n.op === "<" ? d < 0 : n.op === ">" ? d > 0 : n.op === "<=" ? d <= 0 : d >= 0;
      }
      case "fn": {
        if (LAZY[n.name]) return LAZY[n.name](n.args, x => ev(x, s));
        const f = FN[n.name];
        if (!f) throw err("#NAME?");
        const args = n.args.map(x => {
          if (x.k === "ref" && !x.ref.includes(":")) { const v = ev(x, s); return { list: [v] } }
          return ev(x, s);
        });
        const out = f(args);
        if (out === undefined) throw err("#VALUE!");
        return out;
      }
    }
  };
  return { value, run, size };
}

/* ---------- ปรับการอ้างอิง ---------- */
const PART = /^(\$?)([A-Za-z]*)(\$?)(\d*)$/;
function mapRefs(formula, fn) {
  if (typeof formula !== "string" || formula[0] !== "=") return formula;
  return "=" + lex(formula.slice(1)).map(k => {
    if (k.t !== "ref") return k.x;
    const parts = k.ref.split(":").map(p => { const m = PART.exec(p); return { ac: m[2] ? m[1] : "", c: m[2] ? colNum(m[2]) : null, ar: m[2] ? m[3] : m[1] || m[3], r: m[4] ? +m[4] - 1 : null } });
    const out = fn(parts, k);
    if (out === null) return "#REF!";
    return k.pre + out.map(p => (p.c === null ? "" : p.ac + colName(p.c)) + (p.r === null ? "" : p.ar + (p.r + 1))).join(":");
  }).join("");
}
/* คัดลอกสูตรไปที่อื่น: ส่วนที่ไม่มี $ เลื่อนตาม */
const shift = (formula, dr, dc) => mapRefs(formula, parts => {
  const out = parts.map(p => ({ ...p, r: p.r === null || p.ar ? p.r : p.r + dr, c: p.c === null || p.ac ? p.c : p.c + dc }));
  return out.some(p => p.r < 0 && p.r !== null || p.c < 0 && p.c !== null) ? null : out;
});
/* แทรก (n>0) หรือลบ (n<0) แถว/คอลัมน์ที่ตำแหน่ง at */
const spanShift = (a, b, at, n) => {
  if (n > 0) return [a >= at ? a + n : a, b >= at ? b + n : b];
  const end = at - n; /* ลบ [at,end) */
  if (a >= at && b < end) return null;
  return [a >= end ? a + n : a >= at ? at : a, b >= end ? b + n : b >= at ? at - 1 : b];
};
const restructure = (formula, axis, at, n, targetSheet, ownSheet) => mapRefs(formula, (parts, k) => {
  const sheet = k.sheet === null ? ownSheet : k.sheet;
  if (sheet.toLowerCase() !== targetSheet.toLowerCase()) return parts;
  const key = axis === "row" ? "r" : "c";
  if (parts[0][key] === null) return parts;
  const last = parts[parts.length - 1], res = spanShift(parts[0][key], last[key], at, n);
  if (!res) return null;
  return parts.map((p, i) => ({ ...p, [key]: res[i ? 1 : 0] }));
});

const api = { colName, colNum, addr, parseAddr, parseInput, format, engine, shift, restructure, spanShift, used, criteria, isErr, NF, lex, mapRefs, toThai, serial, fromSerial, bahtText, FN_NAMES: [...Object.keys(FN), ...Object.keys(LAZY)].sort() };
if (typeof module === "object") module.exports = api; else root.XCalc = api;
})(typeof window === "object" ? window : this);
