import { EXPENSE_CATEGORIES, INCOME_TYPE_INFO, type IncomeType } from "./types";

export type Parsed = {
  kind: "income" | "expense";
  amount: number;
  category: string;
  pile?: string;
  date?: string;
  incomeType?: IncomeType;
  withheld?: number;
  note: string;
  confidence: "high" | "low";
  source: "rules" | "ai" | "learned";
};

const THAI_DIGITS = "๐๑๒๓๔๕๖๗๘๙";
const normalizeDigits = (s: string) => s.replace(/[๐-๙]/g, (c) => String(THAI_DIGITS.indexOf(c)));

const WORD_DIGIT: Record<string, number> = { ศูนย์: 0, หนึ่ง: 1, เอ็ด: 1, สอง: 2, ยี่: 2, สาม: 3, สี่: 4, ห้า: 5, หก: 6, เจ็ด: 7, แปด: 8, เก้า: 9 };
const WORD_MULT: Record<string, number> = { สิบ: 10, ร้อย: 100, พัน: 1000, หมื่น: 10000, แสน: 100000, ล้าน: 1000000 };
const NUM_TOKEN = "(?:ศูนย์|หนึ่ง|เอ็ด|สอง|ยี่|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ|ร้อย|พัน|หมื่น|แสน|ล้าน)";
const AFTER_NUM = "(?=\\s|$|[,;/.)]|บาท|฿|ละ|ต่อ|และ|แล้ว|ค่า|\\d)";
const WORDS_RE = new RegExp(`${NUM_TOKEN}+(?!ละ|เปอร์เซ็นต์)${AFTER_NUM}`, "g");
const TOKEN_RE = new RegExp(NUM_TOKEN, "g");
const DIGIT_UNIT_RE = new RegExp(`(\\d+(?:\\.\\d+)?)\\s*ร้อย(?!ละ|เปอร์เซ็นต์)${AFTER_NUM}`, "g");

function wordsToNumber(w: string): number | null {
  const tokens = w.match(TOKEN_RE) ?? [];
  if (!tokens.some((t) => t in WORD_MULT)) return null;
  let total = 0;
  let cur = 0;
  for (const t of tokens) {
    if (t in WORD_MULT) {
      total += (cur || 1) * WORD_MULT[t];
      cur = 0;
    } else cur = WORD_DIGIT[t];
  }
  return total + cur;
}

export function normalizeNumbers(input: string): string {
  const t = normalizeDigits(input).replace(DIGIT_UNIT_RE, (_, n: string) => ` ${Math.round(parseFloat(n) * 100)} `);
  return t.replace(WORDS_RE, (w) => {
    const v = wordsToNumber(w);
    return v === null ? w : ` ${v} `;
  }).replace(/[ \t]{2,}/g, " ");
}

const NUM = "(\\d[\\d,]*(?:\\.\\d+)?)\\s*(k|K|พัน|หมื่น|แสน)?";
const WH_AMOUNT = new RegExp(
  "(?:(?:ถูก|โดน)?หัก\\s*ภาษี(?:\\s*ณ\\s*ที่\\s*จ่าย)?(?:\\s*ไว้)?|(?:ถูก|โดน)หัก\\s*ณ\\s*ที่\\s*จ่าย|ภาษี\\s*ณ\\s*ที่\\s*จ่าย|ภาษีหัก\\s*ณ\\s*ที่\\s*จ่าย|หัก\\s*ณ\\s*ที่\\s*จ่าย|withholding(?:\\s*tax)?)\\s*(?:จำนวน|เป็น|=|:)?\\s*" + NUM + "(?!\\s*%)",
  "i",
);

function unitValue(n: string, u?: string): number {
  let v = parseFloat(n.replace(/,/g, ""));
  if (u === "k" || u === "K" || u === "พัน") v *= 1000;
  else if (u === "หมื่น") v *= 10000;
  else if (u === "แสน") v *= 100000;
  return v;
}

function extractWithheldAmount(text: string): number {
  const m = WH_AMOUNT.exec(normalizeDigits(text));
  if (!m) return 0;
  const v = unitValue(m[1], m[2]);
  return isFinite(v) ? v : 0;
}

function extractAmount(text: string): number {
  const t = normalizeDigits(text).replace(/หัก[^\d]*\d+(\.\d+)?\s*%/g, " ").replace(new RegExp(WH_AMOUNT.source, "gi"), " ");
  const m = [...t.matchAll(/(\d[\d,]*(?:\.\d+)?)\s*(k|K|พัน|หมื่น|แสน)?/g)];
  let best = 0;
  for (const x of m) {
    let n = parseFloat(x[1].replace(/,/g, ""));
    if (!isFinite(n)) continue;
    const u = x[2];
    if (u === "k" || u === "K" || u === "พัน") n *= 1000;
    else if (u === "หมื่น") n *= 10000;
    else if (u === "แสน") n *= 100000;
    if (n > best) best = n;
  }
  return best;
}

const EXPENSE_RULES: [string, RegExp][] = [
  ["ลงทุน/ออม", /(ซื้อหุ้น|ซื้อกองทุน|กองทุน|ลงทุน|rmf|ssf|thai ?esg|(^|[^a-z])etf([^a-z]|$)|(^|[^a-z])dca([^a-z]|$)|เงินออม|ออมเงิน|ฝากออม|ซื้อทอง|ทองคำ|คริปโต|bitcoin|บิทคอยน์|พันธบัตร|ตราสาร|หุ้น)/i],
  ["ต้นทุนงาน", /(ต้นทุน|วัตถุดิบ|ค่าโฆษณา|ค่าแอด|facebook ads|ค่าแพ็ก|แพ็กของ|กล่องพัสดุ|ถุงพัสดุ|ค่าส่ง|ค่าขนส่งสินค้า|ซอฟต์แวร์|subscription|โดเมน|โฮสติ้ง|hosting|ค่าอุปกรณ์งาน|ค่าจ้างช่วง|จ้างช่วง|จ้างตัดต่อ|จ้างช่าง|จ้างพนักงาน|ค่าเครื่องมือ|ค่าสต็อก|สต็อกสินค้า|ค่าพิมพ์งาน|chatgpt|canva|figma|adobe)/i],
  ["ที่พัก", /(ค่าห้อง|ค่าเช่าห้อง|ค่าเช่าบ้าน|ค่าเช่าคอนโด|ค่าเช่าหอ|หอพัก|คอนโด|ค่าหอ|ค่าที่พัก)/],
  ["บิล/สาธารณูปโภค", /(ค่าไฟ|ค่าน้ำ(?!มัน)|ค่าเน็ต|อินเทอร์เน็ต|ค่าโทรศัพท์|ค่าโทร|เติมเงิน|ค่าแก๊ส|ค่าส่วนกลาง|ค่าประกัน|ค่าบริการรายเดือน|บิล|(^|[^a-z])true([^a-z]|$)|(^|[^a-z])ais([^a-z]|$)|dtac|กฟน|กฟภ|ประปา|ค่าเคเบิล)/i],
  ["เดินทาง", /(แท็กซี่|taxi|รถไฟ|รถเมล์|รถเมย์|รถทัวร์|รถตู้|รถสองแถว|สองแถว|bts|mrt|arl|วิน|มอเตอร์ไซค์|มอไซค์|น้ำมัน|เติมแก๊ส|grab(?! ?food)|bolt|lineman ride|indriver|ค่ารถ|ค่าจอดรถ|จอดรถ|ที่จอดรถ|เดินทาง|ทางด่วน|ค่าทางด่วน|easy pass|ตั๋วเครื่องบิน|เครื่องบิน|airasia|nok air|ตั๋วรถ|เรือด่วน|เรือข้ามฟาก|ค่าโดยสาร|เติมบัตร|แรบบิท|rabbit)/i],
  ["สุขภาพ", /(หมอ|ยา(?![งวนกส])|ซื้อยา|วิตามิน|อาหารเสริม|โรงพยาบาล|รพ\.|ฟิตเนส|ยิม|fitness|คลินิก|ทันตกรรม|ฟัน|ตรวจสุขภาพ|ตรวจเลือด|แว่นตา|คอนแทคเลนส์|นวด|สปา|ประกันสุขภาพ|ค่ารักษา|หน้ากาก)/i],
  ["บันเทิง", /(หนัง(?!สือ)|เกม|netflix|spotify|youtube premium|disney|hbo|คอนเสิร์ต|เที่ยว|ตั๋วหนัง|คาราโอเกะ|ผับ|บาร์|ปาร์ตี้|สวนสนุก|ท่องเที่ยว|โรงแรม|รีสอร์ท|ที่พักเที่ยว|steam|playstation|nintendo|ซื้อเพลง|บัตรเข้า)/i],
  ["ช้อปปิ้ง", /(เสื้อ|กางเกง|กระโปรง|รองเท้า|กระเป๋า|นาฬิกา|เครื่องประดับ|แหวน|สร้อย|หมวก|แว่นกันแดด|เครื่องสำอาง|น้ำหอม|ครีม|ช้อป|shopee|lazada|temu|shein|ซื้อของ|ของขวัญ|ของใช้|เฟอร์นิเจอร์|หูฟัง|เคสโทรศัพท์|ซื้อโทรศัพท์|ซื้อคอม|ซื้อมือถือ|ไอแพด|ipad|iphone|ของตกแต่ง|ต้นไม้|ของเล่น)/i],
  ["อาหาร", /(กาแฟ|คาเฟ่|cafe|ข้าว|อาหาร|กิน|ชานม|ชาไข่มุก|ชาเขียว|ชาไทย|ชาเย็น|ชาดำ|(^|\s)ชา(\s|\d|$)|ขนม|เค้ก|ไอศกรีม|ไอติม|ไอสครีม|โดนัท|ขนมปัง|เบเกอรี่|ร้านอาหาร|เครื่องดื่ม|น้ำเปล่า|น้ำอัดลม|น้ำผลไม้|น้ำหวาน|เบียร์|เหล้า|ไวน์|ส้มตำ|หมูกระทะ|ปิ้งย่าง|ชาบู|สุกี้|ก๋วยเตี๋ยว|บะหมี่|ราเมน|พิซซ่า|pizza|เบอร์เกอร์|burger|ไก่ทอด|ไก่ย่าง|หมูปิ้ง|ผลไม้|ผัก|ตลาด|เซเว่น|7-?eleven|เซเว่นอีเลฟเว่น|lotus|โลตัส|บิ๊กซี|big ?c|แม็คโคร|makro|foodpanda|grab ?food|lineman|robinhood|buffet|บุฟเฟ่ต์|สเต็ก|ซูชิ|ติ่มซำ|แกง|ผัด|ต้ม|ยำ|ลาบ|น้ำพริก|เมนู|มื้อ|อาหารเย็น|อาหารเช้า|ข้าวเช้า|ขนมหวาน|เครป|วาฟเฟิล|starbucks|สตาร์บัคส์|amazon cafe|อเมซอน)/i],
];

function expenseCategory(t: string): string {
  for (const [cat, re] of EXPENSE_RULES) if (re.test(t)) return cat;
  return "อื่น ๆ";
}

const INCOME_WORDS = /(ได้รับ|ได้ค่า|ได้เงิน|รับเงิน|รับค่า|เงินเข้า|โอนเข้า|โอนมา|โอนให้|ค่าจ้าง|เงินเดือน|ขายได้|ดอกเบี้ย|ปันผล|เก็บค่าเช่า|ได้ดอก|โบนัส|โอที|ค่าล่วงเวลา|เบี้ยขยัน|ลูกค้าจ่าย|ลูกค้าโอน|โอนคืน|คืนเงิน|คืนค่า|ขายของได้|ขายได้|ขายออก|ยอดขาย|รับงาน|รับจ้าง|สอนพิเศษ|ติว|ทิป|ค่าคอม|ค่าวาด|ค่าแปล|ค่าเขียน|ขาย\S*มือสอง|ขาย\S*ได้|ได้งาน)/;
const OUTGOING_WORDS = /(โอนให้|จ่ายให้|ค่าจ้างช่วง|จ้างช่วง|จ้างตัดต่อ|จ้างช่าง|จ้างพนักงาน|ซื้อ|ชำระ|จ่ายค่า|ให้ทิป|จ่ายทิป)/;
const PERSON_TRANSFERS_TO_ME = /(แม่|พ่อ|พี่|น้อง|ลูกค้า|เพื่อน|แฟน|ยาย|ตา|ป้า|ลุง|ญาติ)\s*(โอน|จ่าย)ให้/;
const CLIENT_PAYS = /(ลูกค้า(จ่าย|โอน)|ได้รับ|รับเงิน|รับค่า|ได้ค่า|ได้เงิน|รับจ้าง)/;
const FAMILY = /(แม่|พ่อ|พี่|น้อง|ครอบครัว|ยาย|ตา|ป้า|ลุง|อาให้|อาโอน|ปู่|ย่า|แฟน|ญาติ)/;
const PERSON_GIVES_ME = /(แม่|พ่อ|พี่สาว|พี่ชาย|น้องสาว|น้องชาย|พี่|น้อง|แฟน|ยาย|ตา|ป้า|ลุง|อา|ปู่|ย่า|ญาติ|เพื่อน|ลูกค้า)\s*(โอน|ให้)/;

const UNIT_AFTER = /^(แก้ว|ชิ้น|อัน|ครั้ง|คน|วัน|เดือน|ปี|ชม|ชั่วโมง|ชุด|กล่อง|จาน|ถ้วย|ขวด|ใบ|ที่|%|เปอร์เซ็นต์)/;

const cleanSeg = (x: string) => x.replace(/^[\s/|&]+/, "").replace(/^[+\-–—]+\s+/, "").trim();

export function splitEntries(input: string): string[] {
  const out: string[] = [];
  for (const line of normalizeDigits(input).split(/[\n;，、]+|(?<!\d),|,(?!\d)/)) {
    const t = line.trim();
    if (!t) continue;
    if (/^\d/.test(t)) {
      const starts: number[] = [];
      for (const m of t.matchAll(/\d[\d,]*(?:\.\d+)?/g)) {
        const i = m.index ?? 0;
        const before = t.slice(0, i);
        const after = t.slice(i + m[0].length);
        if (/หัก[^\d]*$/.test(before) || /^\s*%/.test(after)) continue;
        if (UNIT_AFTER.test(after.trim())) continue;
        starts.push(i);
      }
      if (starts.length >= 1) {
        starts.forEach((st, k) => out.push(cleanSeg(t.slice(st, starts[k + 1] ?? t.length).replace(/\s*และ\s*$/, ""))));
        continue;
      }
    }
    const re = /\d[\d,]*(?:\.\d+)?\s*(?:k|K|พัน|หมื่น|แสน)?(?:\s*(?:บาท|฿|บ\.))?(?:\s*(?:โดน|ถูก)?หัก[^\d]*\d+(?:\.\d+)?\s*%)?/g;
    let start = 0;
    for (const m of t.matchAll(re)) {
      const end = (m.index ?? 0) + m[0].length;
      const rest = t.slice(end).trim();
      if (!rest || !/\d/.test(rest)) continue;
      if (UNIT_AFTER.test(rest) || /^(?:โดน|ถูก)?หัก/.test(rest)) continue;
      const seg = cleanSeg(t.slice(start, end));
      if (/\D/.test(seg.replace(/[\s.,]/g, ""))) {
        out.push(seg);
        start = end;
      }
    }
    const last = cleanSeg(t.slice(start));
    if (last) out.push(last);
  }
  return out.length ? out.slice(0, 10) : [input.trim()];
}

const ymdOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const parseYmd = (s: string): Date => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date();
};

const DATE_RE = /เมื่อวานซืน|เมื่อวานนี้|เมื่อวาน|วานนี้|วานซืน|วันนี้|(\d{1,3})\s*วัน\s*(?:ก่อน|ที่แล้ว|ที่ผ่านมา)|(?:เมื่อ)?วันที่\s*(\d{1,2})(?!\d|\s*[/.-]\s*\d)|(?<![\d/.])(\d{1,2})\s*[/.-]\s*(\d{1,2})(?:\s*[/.-]\s*(\d{2,4}))?(?![\d/.])/g;

function resolveDate(m: RegExpExecArray, base: Date): string | null {
  const w = m[0];
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  if (/เมื่อวานซืน|วานซืน/.test(w)) d.setDate(d.getDate() - 2);
  else if (/เมื่อวาน|วานนี้/.test(w)) d.setDate(d.getDate() - 1);
  else if (/วันนี้/.test(w)) return ymdOf(d);
  else if (m[1]) {
    const n = parseInt(m[1], 10);
    if (n > 366) return null;
    d.setDate(d.getDate() - n);
  } else if (m[2]) {
    const day = parseInt(m[2], 10);
    if (day < 1 || day > 31) return null;
    let y = base.getFullYear();
    let mo = base.getMonth();
    if (day > base.getDate()) {
      mo -= 1;
      if (mo < 0) {
        mo = 11;
        y -= 1;
      }
    }
    const t = new Date(y, mo, day);
    if (t.getMonth() !== mo) return null;
    return ymdOf(t);
  } else if (m[3] && m[4]) {
    const day = parseInt(m[3], 10);
    const mo = parseInt(m[4], 10) - 1;
    if (day < 1 || day > 31 || mo < 0 || mo > 11) return null;
    let y = base.getFullYear();
    if (m[5]) {
      y = parseInt(m[5], 10);
      if (y > 2400) y -= 543;
      else if (y < 100) y += 2000;
    } else if (new Date(y, mo, day) > base) y -= 1;
    const t = new Date(y, mo, day);
    if (t.getMonth() !== mo) return null;
    return ymdOf(t);
  } else return null;
  return ymdOf(d);
}

export function splitByDate(input: string, today?: string): { text: string; date?: string }[] {
  const base = today ? parseYmd(today) : new Date();
  const src = normalizeNumbers(input);
  const hits: { start: number; end: number; date: string }[] = [];
  for (const m of src.matchAll(DATE_RE)) {
    const date = resolveDate(m as RegExpExecArray, base);
    if (date) hits.push({ start: m.index ?? 0, end: (m.index ?? 0) + m[0].length, date });
  }
  if (!hits.length) return [{ text: src }];
  const clean = (t: string) => t.replace(/\s+/g, " ").replace(/^[\s,;]+|[\s,;]+$/g, "");
  if (hits.length === 1) {
    const h = hits[0];
    return [{ text: clean(src.slice(0, h.start) + " " + src.slice(h.end)), date: h.date }];
  }
  const out: { text: string; date?: string }[] = [];
  const head = clean(src.slice(0, hits[0].start));
  if (head) out.push({ text: head });
  hits.forEach((h, i) => {
    const t = clean(src.slice(h.end, hits[i + 1]?.start ?? src.length));
    if (t) out.push({ text: t, date: h.date });
  });
  return out.length ? out : [{ text: clean(src) }];
}

export function parseMany(input: string, today?: string): Parsed[] {
  const res: Parsed[] = [];
  for (const part of splitByDate(input, today)) {
    for (const seg of splitEntries(part.text)) {
      const p = parseWithRules(seg);
      res.push(part.date ? { ...p, date: part.date } : p);
    }
  }
  return res.length ? res.slice(0, 10) : [parseWithRules(input)];
}

export function parseWithRules(input: string): Parsed {
  const text = normalizeNumbers(input.trim());
  const amount = extractAmount(text);
  const incomeHit = INCOME_WORDS.test(text) || /refund/i.test(text) || /(^|[^a-z])ot([^a-z]|$)/i.test(text) || PERSON_GIVES_ME.test(text) || /(^|\s)\+/.test(text);
  const outgoingHit = OUTGOING_WORDS.test(text) && !CLIENT_PAYS.test(text) && !PERSON_TRANSFERS_TO_ME.test(text) && !PERSON_GIVES_ME.test(text);
  const isIncome = incomeHit && !outgoingHit;
  const conflict = incomeHit && outgoingHit;
  const wh = text.match(/หัก[^\d]*(\d+(?:\.\d+)?)\s*%/);
  const whAmount = extractWithheldAmount(text);
  const withheld =
    whAmount > 0 && amount > whAmount ? Math.round(whAmount) : wh && amount ? Math.round((amount * parseFloat(wh[1])) / 100) : undefined;

  if (!isIncome) {
    return {
      kind: "expense",
      amount,
      category: expenseCategory(text),
      note: text,
      confidence: amount > 0 && !conflict ? "high" : "low",
      source: "rules",
    };
  }

  let type: IncomeType = "unknown";
  let confidence: "high" | "low" = "high";
  if (/(โอนระหว่างบัญชี|ย้ายเงิน|บัญชีตัวเอง|โอนเข้าบัญชีออมทรัพย์)/.test(text)) type = "own_transfer";
  else if (/(เพื่อน.*(คืน|หาร)|หารค่า|โอนคืน|คืนค่า)/.test(text)) type = "friend_repay";
  else if (/(คืนเงินยืม|คืนที่ยืม|ยืม)/.test(text)) type = "loan_return";
  else if (/(ยกเลิก|refund|คืนสินค้า|คืนเงินค่า)/i.test(text)) type = "refund";
  else if (FAMILY.test(text)) {
    const PAID_FOR_WORK = /(ค่าจ้าง(ทำ|ออกแบบ|วาด|เขียน|ตัด|ถ่าย|แปล|พิมพ์)|ค่า(ออกแบบ|วาด|เขียน|ตัดต่อ|ถ่าย|แปล|งาน)|รับจ้าง)/;
    const CLIENT_LIKE = /(พี่|น้อง|ป้า|ลุง)/;
    const CLOSE_FAMILY = /(แม่|พ่อ|แฟน|ยาย|ตา|ครอบครัว|ญาติ)/;
    if (PAID_FOR_WORK.test(text) && CLIENT_LIKE.test(text) && !CLOSE_FAMILY.test(text)) {
      type = "freelance";
    } else if (/(จ้าง|ค่าแรง|ทำงาน|ค่างาน)/.test(text)) {
      type = "unknown";
      confidence = "low";
    } else type = "family";
  } else if (/(เงินเดือน|โบนัส|ค่าคอม|โอที|ค่าล่วงเวลา|เบี้ยขยัน)/.test(text) || /(^|[^a-z])ot([^a-z]|$)/i.test(text)) type = "salary";
  else if (/(ดอกเบี้ย|ปันผล|ได้ดอก)/.test(text)) type = "interest";
  else if (/(ค่าเช่า)/.test(text)) type = "rent";
  else if (/(ขาย|ร้าน|ออเดอร์|shopee|lazada|tiktok)/i.test(text)) type = "selling";
  else if (/(ค่าจ้าง|ลูกค้า|งาน|ฟรีแลนซ์|โปรเจกต์|โปรเจ็กต์|ออกแบบ|รับจ้าง|ตัดต่อ|เขียนโปรแกรม|สอนพิเศษ|ติว|ทิป|ค่าวาด|ค่าแปล|ค่าเขียน)/.test(text)) type = "freelance";
  else {
    type = "unknown";
    confidence = "low";
  }
  if (!amount) confidence = "low";

  return {
    kind: "income",
    amount,
    category: INCOME_TYPE_INFO[type].label,
    incomeType: type,
    withheld,
    note: text,
    confidence,
    source: "rules",
  };
}

export function sanitizeAi(raw: unknown, original: string): Parsed | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const kind = r.kind === "income" || r.kind === "expense" ? r.kind : null;
  const amount = typeof r.amount === "number" && isFinite(r.amount) && r.amount > 0 ? r.amount : 0;
  if (!kind || !amount) return null;
  const incomeType =
    typeof r.incomeType === "string" && r.incomeType in INCOME_TYPE_INFO ? (r.incomeType as IncomeType) : undefined;
  const category =
    kind === "income"
      ? INCOME_TYPE_INFO[incomeType ?? "unknown"].label
      : (EXPENSE_CATEGORIES as readonly string[]).includes(String(r.category))
        ? String(r.category)
        : "อื่น ๆ";
  const withheld = typeof r.withheld === "number" && r.withheld > 0 && r.withheld < amount ? Math.round(r.withheld) : undefined;
  return {
    kind,
    amount,
    category,
    incomeType: kind === "income" ? (incomeType ?? "unknown") : undefined,
    withheld: kind === "income" ? withheld : undefined,
    pile: kind === "expense" && typeof r.pile === "string" && r.pile.length <= 60 ? r.pile : undefined,
    note: typeof r.note === "string" && r.note.trim() && r.note.length <= 120 ? r.note.trim() : original,
    confidence: kind === "income" && (!incomeType || incomeType === "unknown") ? "low" : r.confidence === "low" ? "low" : "high",
    source: "ai",
  };
}

export function stemOf(note: string): string {
  return normalizeDigits(note)
    .toLowerCase()
    .replace(/หัก[^\d]*\d+(\.\d+)?\s*%/g, " ")
    .replace(/\d[\d,]*(\.\d+)?\s*(k|พัน|หมื่น|แสน|บาท|฿|บ\.)?/g, " ")
    .replace(/(^|\s)(และ|แล้วก็)(\s|$)/g, " ")
    .replace(/[,;|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export type Learned = Record<string, string>;

export function applyLearned(p: Parsed, learned: Learned | undefined): Parsed {
  if (!learned) return p;
  const text = stemOf(p.note);
  let best = "";
  for (const k of Object.keys(learned)) if (k.length >= 2 && text.includes(k) && k.length > best.length) best = k;
  if (!best) return p;
  const [kind, val] = learned[best].split(":");
  if (kind === "expense" && (EXPENSE_CATEGORIES as readonly string[]).includes(val)) {
    return { ...p, kind: "expense", category: val, incomeType: undefined, withheld: undefined, confidence: "high", source: "learned" };
  }
  if (kind === "income" && val in INCOME_TYPE_INFO) {
    return { ...p, kind: "income", incomeType: val as IncomeType, category: INCOME_TYPE_INFO[val as IncomeType].label, confidence: "high", source: "learned" };
  }
  return p;
}

export function learnFrom(parsed: Parsed, final: { kind: "income" | "expense"; category: string; incomeType?: IncomeType }, note: string): [string, string] | null {
  const key = stemOf(note);
  if (key.length < 2 || key.length > 30) return null;
  if (final.kind === "expense") {
    const changed = parsed.kind !== "expense" || parsed.category !== final.category;
    return changed ? [key, `expense:${final.category}`] : null;
  }
  const t = final.incomeType ?? "unknown";
  if (t === "unknown") return null;
  const changed = parsed.kind !== "income" || parsed.incomeType !== t;
  return changed ? [key, `income:${t}`] : null;
}