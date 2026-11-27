// THE WORLD IN ONE DAY — Friday 27 November 2026
// A newspaper front page drawn entirely in code (Node 22, stdlib only).
// Every fact and number comes from the v2 research file (13 verified stories
// from Friday 27 November 2026). No network, fully deterministic output.

import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

const W = 1024;
const H = 1024;

// ---------- palette ----------
const PAPER = [247, 242, 231];
const INK = [17, 17, 17];
const RED = [178, 34, 34];
const BLUE = [24, 68, 128];
const TEAL = [14, 110, 110];
const GOLD = [176, 128, 20];
const GREY = [90, 90, 86];
const LIGHT = [232, 226, 210];
const SKY = [168, 200, 224];
const GREEN = [90, 130, 80];
const DARKBLUE = [20, 40, 80];

// ---------- pixel canvas ----------
const px = new Uint8Array(W * H * 3);
function fill(c: number[]) {
  for (let i = 0; i < W * H; i++) {
    px[i * 3] = c[0]; px[i * 3 + 1] = c[1]; px[i * 3 + 2] = c[2];
  }
}
function setPix(x: number, y: number, c: number[]) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: number[]) {
  for (let j = y; j < y + h; j++)
    for (let i = x; i < x + w; i++) setPix(i, j, c);
}
function rectBorder(x: number, y: number, w: number, h: number, c: number[], t = 1) {
  rect(x, y, w, t, c); rect(x, y + h - t, w, t, c);
  rect(x, y, t, h, c); rect(x + w - t, y, t, h, c);
}
function hline(x0: number, x1: number, y: number, c: number[], t = 1) {
  rect(x0, y, x1 - x0, t, c);
}
function vline(x: number, y0: number, y1: number, c: number[], t = 1) {
  rect(x, y0, t, y1 - y0, c);
}
function circle(cx: number, cy: number, r: number, c: number[]) {
  for (let y = cy - r; y <= cy + r; y++)
    for (let x = cx - r; x <= cx + r; x++) {
      const dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy <= r * r) setPix(x, y, c);
    }
}
function circleOutline(cx: number, cy: number, r: number, c: number[]) {
  for (let a = 0; a < 360; a += 2) {
    const rad = (a * Math.PI) / 180;
    setPix(Math.round(cx + r * Math.cos(rad)), Math.round(cy + r * Math.sin(rad)), c);
  }
}
function line(x0: number, y0: number, x1: number, y1: number, c: number[]) {
  const dx = x1 - x0, dy = y1 - y0;
  const n = Math.max(Math.abs(dx), Math.abs(dy), 1);
  for (let i = 0; i <= n; i++) {
    setPix(Math.round(x0 + (dx * i) / n), Math.round(y0 + (dy * i) / n), c);
  }
}
function poly(points: [number, number][], c: number[]) {
  // scanline fill of a simple polygon
  let minY = 1e9, maxY = -1e9;
  for (const p of points) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
        xs.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
      }
    }
    xs.sort((m, n) => m - n);
    for (let k = 0; k + 1 < xs.length; k += 2)
      for (let x = Math.ceil(xs[k]); x <= xs[k + 1]; x++) setPix(x, y, c);
  }
}

// ---------- 5x7 bitmap font (my own glyph table, written for this entry) ----------
// Each glyph: 7 rows, each row a 5-bit value (bit 4 = leftmost pixel).
const FONT: Record<string, number[]> = {
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  D: [0x1e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1e],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f],
  H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x1b, 0x11],
  X: [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  "0": [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e],
  "1": [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  "2": [0x0e, 0x11, 0x01, 0x02, 0x04, 0x08, 0x1f],
  "3": [0x1f, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0e],
  "4": [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  "5": [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  "6": [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  "7": [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  "8": [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  "9": [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c],
  " ": [0, 0, 0, 0, 0, 0, 0],
  ".": [0, 0, 0, 0, 0, 0x0c, 0x0c],
  ",": [0, 0, 0, 0, 0x0c, 0x04, 0x08],
  ":": [0, 0x0c, 0x0c, 0, 0x0c, 0x0c, 0],
  ";": [0, 0x0c, 0x0c, 0, 0x0c, 0x04, 0x08],
  "!": [0x04, 0x04, 0x04, 0x04, 0x04, 0, 0x04],
  "?": [0x0e, 0x11, 0x01, 0x02, 0x04, 0, 0x04],
  "-": [0, 0, 0, 0x1f, 0, 0, 0],
  "'": [0x04, 0x04, 0x08, 0, 0, 0, 0],
  '"': [0x0a, 0x0a, 0x0a, 0, 0, 0, 0],
  "(": [0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02],
  ")": [0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08],
  "/": [0x01, 0x01, 0x02, 0x04, 0x08, 0x10, 0x10],
  "%": [0x19, 0x19, 0x02, 0x04, 0x08, 0x13, 0x13],
  $: [0x04, 0x0f, 0x14, 0x0e, 0x05, 0x1e, 0x04],
  "&": [0x0c, 0x12, 0x14, 0x08, 0x15, 0x12, 0x0d],
  "+": [0, 0x04, 0x04, 0x1f, 0x04, 0x04, 0],
  "=": [0, 0, 0x1f, 0, 0x1f, 0, 0],
  "*": [0, 0x04, 0x15, 0x0e, 0x15, 0x04, 0],
  "#": [0x0a, 0x0a, 0x1f, 0x0a, 0x1f, 0x0a, 0x0a],
  "@": [0x0e, 0x11, 0x17, 0x15, 0x16, 0x10, 0x0e],
  _: [0, 0, 0, 0, 0, 0, 0x1f],
  "[": [0x0e, 0x08, 0x08, 0x08, 0x08, 0x08, 0x0e],
  "]": [0x0e, 0x02, 0x02, 0x02, 0x02, 0x02, 0x0e],
  "<": [0x02, 0x04, 0x08, 0x10, 0x08, 0x04, 0x02],
  ">": [0x08, 0x04, 0x02, 0x01, 0x02, 0x04, 0x08],
  "|": [0x04, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
};

function drawChar(ch: string, x: number, y: number, s: number, c: number[]) {
  const g = FONT[ch.toUpperCase()] || FONT["?"];
  for (let r = 0; r < 7; r++)
    for (let col = 0; col < 5; col++)
      if (g[r] & (1 << (4 - col)))
        for (let dy = 0; dy < s; dy++)
          for (let dx = 0; dx < s; dx++)
            setPix(x + col * s + dx, y + r * s + dy, c);
}
function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}
function drawText(s: string, x: number, y: number, scale: number, c: number[]) {
  let cx = x;
  for (const ch of s) { drawChar(ch, cx, y, scale, c); cx += 6 * scale; }
}
function drawTextCentered(s: string, cx: number, y: number, scale: number, c: number[]) {
  drawText(s, cx - Math.floor(textWidth(s, scale) / 2), y, scale, c);
}
// Word-wrap to lines of at most maxChars characters.
function wrap(s: string, maxChars: number): string[] {
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if (!cur) { cur = w; continue; }
    if (cur.length + 1 + w.length <= maxChars) cur += " " + w;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}
function drawWrapped(s: string, x: number, y: number, scale: number, c: number[], maxChars: number, lineH?: number): number {
  const lh = lineH ?? 7 * scale + 4;
  const lines = wrap(s, maxChars);
  lines.forEach((ln, i) => drawText(ln, x, y + i * lh, scale, c));
  return y + lines.length * lh;
}
function badge(x: number, y: number, label: string, c: number[]) {
  // small filled verification badge, scale-1 text
  const w = label.length * 6 + 8;
  rect(x, y, w, 12, c);
  drawText(label, x + 4, y + 2, 1, [255, 255, 255]);
  return w;
}

// ---------- PNG encoder (stdlib zlib, deterministic) ----------
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}
function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const comp = zlib.deflateSync(raw, { level: 9 });
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", comp),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------- masthead ----------
function drawMasthead() {
  rect(0, 0, W, 4, INK);
  drawTextCentered("THE WORLD IN ONE DAY", W / 2, 12, 4, INK);
  drawTextCentered("FRIDAY 27 NOVEMBER 2026  -  13 STORIES FROM SIX REGIONS", W / 2, 48, 2, RED);
  hline(8, W - 8, 72, INK, 2);
}

// ---------- lead scenes (drawn, not photos) ----------
function sceneNZ(x: number, y: number, w: number, h: number) {
  rect(x, y, w, h, [214, 226, 238]); // pale sky
  // seat bar: 65 of 130
  rect(x + 14, y + 8, w - 28, 12, [200, 200, 190]);
  rect(x + 14, y + 8, Math.floor((w - 28) / 2), 12, RED);
  drawText("65 OF 130 SEATS - ONE SHORT", x + 14, y + 24, 1, INK);
  drawText("NATIONAL 40 LABOUR 36 GREENS 17", x + 14, y + 36, 1, INK);
  drawText("ACT 13 NZ FIRST 12 OPPORTUNITY 7", x + 14, y + 48, 1, INK);
  // parliament building, bottom left (flat top, no roof over the text)
  rect(x + 14, y + 66, 90, 26, [70, 80, 95]);
  for (let i = 0; i < 5; i++) rect(x + 22 + i * 16, y + 72, 8, 12, [230, 220, 180]);
  // ballot box, bottom right
  rect(x + w - 102, y + 44, 82, 8, [120, 30, 30]);
  rect(x + w - 70, y + 46, 24, 4, PAPER);
  rect(x + w - 96, y + 52, 70, 40, [150, 40, 40]);
}
function sceneStorm(x: number, y: number, w: number, h: number) {
  rect(x, y, w, h, [44, 52, 70]); // storm sky
  // clouds
  circle(x + 60, y + 26, 26, [70, 78, 96]);
  circle(x + 110, y + 20, 32, [80, 88, 106]);
  circle(x + 170, y + 28, 26, [70, 78, 96]);
  circle(x + 240, y + 22, 30, [80, 88, 106]);
  // lightning (kept inside the scene)
  poly([[x + 150, y + 36], [x + 138, y + 66], [x + 150, y + 66], [x + 140, y + 88], [x + 168, y + 54], [x + 156, y + 54]], [250, 220, 60]);
  // rain (kept inside the scene)
  for (let i = 0; i < 22; i++) {
    const rx = x + 12 + ((i * 37) % (w - 24));
    const ry = y + 56 + ((i * 23) % 22);
    line(rx, ry, rx - 5, ry + 10, [150, 180, 210]);
  }
  // dark house
  rect(x + 16, y + h - 52, 84, 52, [30, 30, 34]);
  poly([[x + 10, y + h - 52], [x + 58, y + h - 78], [x + 106, y + h - 52]], [22, 22, 26]);
  rect(x + 30, y + h - 40, 14, 14, [10, 10, 12]);
  rect(x + 70, y + h - 40, 14, 14, [10, 10, 12]);
  // leaning power pole + sagging line
  line(x + w - 40, y + h - 96, x + w - 52, y + h - 8, INK);
  line(x + w - 52, y + h - 8, x + w - 110, y + h - 40, INK);
  drawText("829,676 STILL OUT", x + 196, y + h - 16, 1, [240, 240, 230]);
}
function sceneZelensky(x: number, y: number, w: number, h: number) {
  rect(x, y, w, h, [232, 222, 196]); // interview room
  // Ukrainian flag, top left
  rect(x + 16, y + 12, 74, 18, [0, 87, 184]);
  rect(x + 16, y + 30, 74, 18, [255, 213, 0]);
  // the quote, right of the flag
  drawText("HE CAN'T BE", x + 110, y + 14, 2, INK);
  drawText("A FRIEND.", x + 110, y + 36, 2, RED);
  drawText("BBC INTERVIEW, 27 NOV", x + 16, y + 52, 1, INK);
  // desk + microphones on the right, clear of the text
  rect(x + 14, y + 64, w - 28, 28, [120, 84, 50]);
  line(x + 268, y + 64, x + 268, y + 34, INK);
  circle(x + 268, y + 30, 6, INK);
  line(x + 296, y + 64, x + 296, y + 38, INK);
  circle(x + 296, y + 34, 6, INK);
}

// ---------- leads row ----------
const LEADS = [
  { n: 1, scene: sceneNZ, head: "NZ COALITION FALLS 1 SEAT SHORT",
    body: "65 OF 130 SEATS. LUXON NEEDS OPPORTUNITY 7.",
    badge: "OFFICIAL", bc: [30, 120, 60], src: "NZ ELECTORAL COMMISSION + REUTERS" },
  { n: 2, scene: sceneStorm, head: "STORM STILL BLACKS OUT 800,000+",
    body: "829,676 STILL OUT ON FRIDAY; PARADE POSTPONED.",
    badge: "CONFIRMED", bc: BLUE, src: "AP + BBC + POWEROUTAGE.US" },
  { n: 3, scene: sceneZelensky, head: "ZELENSKY: PUTIN 'CAN'T BE A FRIEND'",
    body: "IN BBC INTERVIEW HE REBUKES TRUMP CALLING PUTIN 'MY FRIEND'.",
    badge: "CONFIRMED", bc: BLUE, src: "BBC + REUTERS + THE TIMES" },
];
function drawLeads() {
  drawText("LEAD STORIES", 8, 88, 1, GREY);
  hline(8, W - 8, 102, INK, 1);
  LEADS.forEach((L, i) => {
    const x = 8 + i * 338;
    const y = 108;
    rectBorder(x, y, 330, 216, INK, 2);
    L.scene(x + 4, y + 4, 322, 92);
    const hy = drawWrapped(L.head, x + 8, y + 100, 2, INK, 26);
    drawWrapped(L.body, x + 8, hy + 2, 2, INK, 26);
    const bw = badge(x + 8, y + 198, L.badge, L.bc);
    drawText(L.src, x + 8 + bw + 6, y + 200, 1, GREY);
  });
}

// ---------- number strip ----------
const NUMBERS: [string, string][] = [
  ["65", "NZ COALITION SEATS OF 130"],
  ["900,000+", "US HOMES OUT AT STORM PEAK"],
  ["182.7M", "SHOPPERS EXPECTED (FORECAST)"],
  ["$254M", "ORDERS DIVERTED FROM BANGLADESH"],
  ["6", "KILLED IN GAZA SCHOOL STRIKE"],
  ["2.9%", "TOKYO CORE INFLATION, NOV Y/Y"],
];
function drawNumbers() {
  const y = 330;
  drawText("THE DAY IN NUMBERS", 8, y, 1, GREY);
  hline(8, W - 8, y + 12, INK, 1);
  NUMBERS.forEach(([num, label], i) => {
    const x = 8 + i * 169;
    rect(x, y + 16, 161, 58, LIGHT);
    rectBorder(x, y + 16, 161, 58, INK, 1);
    const sc = num.length > 6 ? 2 : 3;
    drawTextCentered(num, x + 80, y + 22, sc, RED);
    drawWrapped(label, x + 6, y + 48, 1, INK, 25);
  });
}

// ---------- region strip ----------
const REGIONS: [string, number, number[]][] = [
  ["OCEANIA 1", 1, TEAL],
  ["N. AMERICA 2", 2, BLUE],
  ["EUROPE 4", 4, [90, 60, 140]],
  ["ASIA 4", 4, [170, 60, 40]],
  ["AFRICA 1", 1, [150, 110, 10]],
  ["M. EAST 1", 1, [30, 120, 60]],
];
function drawRegions() {
  const y = 410;
  drawText("WHERE IT HAPPENED - 13 STORIES, 6 REGIONS", 8, y, 1, GREY);
  const bx = 8, bw = W - 16, by = y + 14;
  let cx = bx;
  for (const [label, count, col] of REGIONS) {
    const w = Math.round((bw * count) / 13);
    rect(cx, by, w, 22, col);
    drawTextCentered(label, cx + w / 2, by + 7, 1, [255, 255, 255]);
    cx += w;
  }
  rectBorder(bx, by, bw, 22, INK, 1);
}

// ---------- all 13 stories grid (stories 4-13) ----------
type Story = { n: number; head: string; body: string; badge: string; bc: number[]; src: string };
const STORIES: Story[] = [
  { n: 4, head: "EU BUDGET TALKS END WITH NO DEAL", body: "COSTA 1.78TN REJECTED; 17-18 DEC", badge: "CONFIRMED", bc: BLUE, src: "AP + BBC - TALKS 26 NOV, OUTCOME 27 NOV" },
  { n: 5, head: "SPAIN CAMPAIGN ENDS; VOTE SUNDAY", body: "350 CONGRESS + 208 SENATE SEATS", badge: "CONFIRMED", bc: BLUE, src: "REUTERS + BBC - PP LEADS POLLS AT 31.5%" },
  { n: 6, head: "SEOUL SENDS 6 N. KOREANS HOME", body: "SIX SENT HOME; ONE CHOSE TO STAY", badge: "CONFIRMED", bc: BLUE, src: "REUTERS - UNIFICATION MINISTRY" },
  { n: 7, head: "3 HELD OVER SHARE RIGGING", body: "3 HELD OVER ALLEGED DSSA SHARES", badge: "REPORTED", bc: [150, 110, 0], src: "REUTERS - POLICE SAID, ALLEGED ONLY" },
  { n: 8, head: "UGANDA TO QUIT CONGO TOWN", body: "UPDF TO LEAVE LUBERO IN 2 WEEKS", badge: "CONFIRMED", bc: BLUE, src: "UPDF + BBC - AFTER NEARLY 2 YEARS" },
  { n: 9, head: "BLACK FRIDAY: $1TN SEASON OPENS", body: "NRF FORECAST: $1.013TN, 182.7M", badge: "CONFIRMED", bc: BLUE, src: "REUTERS + NRF - FORECAST, NOT RESULT" },
  { n: 10, head: "$254M ORDERS FLEE BANGLADESH", body: "ORDERS TO INDIA; $400M+ LOSSES", badge: "CONFIRMED", bc: BLUE, src: "REUTERS - FIRST REPORTED 27 NOV" },
  { n: 11, head: "6 KILLED IN GAZA SCHOOL STRIKE", body: "AL-TABIEEN SCHOOL, GAZA CITY", badge: "REPORTED", bc: [150, 110, 0], src: "ONA + MUSLIM NEWS - WEAPON UNCLEAR" },
  { n: 12, head: "UK BENEFITS SYSTEM OFFLINE", body: "SERVICES OFFLINE, PAYMENTS OK", badge: "CONFIRMED", bc: BLUE, src: "BBC + REUTERS - CYBER INCIDENT, TYPE UNKNOWN" },
  { n: 13, head: "TOKYO INFLATION HITS 16-MONTH HIGH", body: "CORE CPI UP 2.9%, 16-MONTH HIGH", badge: "CONFIRMED", bc: BLUE, src: "REUTERS - ABOVE BOJ 2% TARGET" },
];
function drawStories() {
  const y0 = 450;
  drawText("THE REST OF THE DAY", 8, y0, 1, GREY);
  hline(8, W - 8, y0 + 12, INK, 1);
  STORIES.forEach((s, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 8 + col * 508;
    const y = y0 + 18 + row * 52;
    rect(x, y, 500, 52, [255, 255, 255]);
    rectBorder(x, y, 500, 52, [180, 175, 160], 1);
    rect(x + 4, y + 4, 22, 22, RED);
    drawTextCentered(String(s.n), x + 15, y + 9, 2, [255, 255, 255]);
    drawText(s.head, x + 32, y + 6, 2, INK);
    drawText(s.body, x + 32, y + 26, 2, INK);
    badge(x + 500 - 8 - (s.badge.length * 6 + 8), y + 38, s.badge, s.bc);
    drawText("SRC: " + s.src, x + 32, y + 42, 1, GREY);
  });
}

// ---------- timeline + map ----------
const TIMELINE: [string, string][] = [
  ["23:30*", "TOKYO CPI: +2.9%, 16-MONTH HIGH"],
  ["NIGHT", "EU SUMMIT ENDS: NO DEAL"],
  ["01:00", "NZ RESULT: COALITION 65 OF 130"],
  ["FRI AM", "BBC: 100,000S STILL WITHOUT POWER"],
  ["04:44", "SEOUL SENDS 6 N. KOREANS HOME"],
  ["FRI AM", "829,676 STILL WITHOUT POWER IN US"],
  ["08:34", "UK: DWP CYBER INCIDENT ANNOUNCED"],
  ["09:00", "INDONESIA: 3 ARRESTS OVER SHARES"],
  ["DAY", "UGANDA TO QUIT LUBERO, CONGO"],
  ["DAY", "ZELENSKY: PUTIN CAN'T BE A FRIEND"],
  ["DAY", "6 KILLED IN GAZA SCHOOL STRIKE"],
  ["DAY", "$254M ORDERS FLEE BANGLADESH"],
  ["23:00", "SPAIN CAMPAIGN ENDS; VOTE SUNDAY"],
];
function drawTimeline() {
  const x = 8, y = 730;
  drawText("THE DAY IN UTC", x, y, 2, INK);
  hline(x, x + 500, y + 20, INK, 2);
  TIMELINE.forEach(([t, txt], i) => {
    const ry = y + 28 + i * 15;
    drawText(t, x, ry, 1, RED);
    drawText(txt, x + 62, ry, 1, INK);
  });
  drawText("*23:30 UTC THU = 08:30 JST FRI", x, y + 220, 1, GREY);
}

const PINS: [number, number, number][] = [
  // [lat, lon, story number]
  [ -41.29, 174.78, 1 ], [ 40.71, -74.01, 2 ], [ 50.45, 30.52, 3 ],
  [ 50.85, 4.35, 4 ], [ 40.42, -3.70, 5 ], [ 37.57, 126.98, 6 ],
  [ -6.21, 106.85, 7 ], [ -0.15, 29.23, 8 ], [ 39.95, -75.17, 9 ],
  [ 23.81, 90.41, 10 ], [ 31.50, 34.47, 11 ], [ 51.51, -0.13, 12 ],
  [ 35.68, 139.69, 13 ],
];
// label offsets (dx, dy in px) to keep clustered European / US pins readable
const PIN_OFF: Record<number, [number, number]> = {
  1: [-12, -4], // Wellington: drawn inward so the pin clears the map border
  2: [0, -14], 9: [12, 10], 12: [-16, -12], 4: [14, 12],
  3: [16, -10], 11: [14, 8], 5: [-14, 10],
};
function drawMap() {
  const mx = 516, my = 730, mw = 500, mh = 224;
  drawText("THE WORLD TODAY - 13 PINS", mx, my, 2, INK);
  const ox = mx, oy = my + 24, ow = mw, oh = mh - 24;
  rect(ox, oy, ow, oh, [178, 208, 232]); // ocean
  rectBorder(ox, oy, ow, oh, INK, 2);
  const toX = (lon: number) => ox + Math.round(((lon + 180) / 360) * ow);
  const toY = (lat: number) => oy + Math.round(((90 - lat) / 150) * oh);
  const land = (pts: [number, number][]) => poly(pts.map(([lo, la]) => [toX(lo), toY(la)] as [number, number]), [150, 175, 130]);
  land([[-168, 66], [-140, 70], [-125, 72], [-110, 73], [-95, 80], [-85, 70], [-80, 73], [-75, 62], [-70, 45], [-75, 35], [-80, 25], [-85, 20], [-90, 15], [-95, 18], [-105, 20], [-115, 28], [-125, 40], [-125, 50], [-140, 60], [-165, 60]]);
  land([[-80, 10], [-75, 5], [-70, 0], [-60, -5], [-50, 0], [-40, -5], [-35, -10], [-40, -20], [-50, -30], [-60, -40], [-70, -50], [-75, -40], [-75, -25], [-80, -15], [-80, 0]]);
  land([[-10, 36], [-5, 44], [0, 50], [5, 55], [10, 58], [18, 56], [20, 60], [25, 65], [30, 70], [35, 68], [40, 60], [30, 55], [25, 50], [20, 45], [15, 40], [10, 38], [0, 36]]);
  land([[-17, 15], [-10, 30], [0, 35], [10, 37], [20, 32], [30, 31], [35, 28], [40, 15], [45, 10], [50, 5], [40, -5], [35, -15], [30, -25], [20, -35], [15, -30], [10, -15], [5, 0], [0, 5], [-8, 5], [-15, 10]]);
  land([[40, 70], [60, 70], [80, 73], [100, 76], [120, 73], [140, 72], [160, 70], [170, 66], [160, 60], [140, 55], [135, 45], [130, 40], [127, 35], [120, 30], [110, 20], [105, 10], [100, 5], [95, 15], [90, 20], [85, 25], [80, 15], [75, 8], [70, 20], [60, 25], [55, 25], [50, 30], [45, 30], [40, 40], [40, 55], [45, 65]]);
  land([[113, -22], [120, -30], [130, -32], [140, -38], [150, -37], [153, -27], [146, -19], [142, -11], [135, -12], [130, -13], [122, -14], [114, -20]]);
  land([[167, -45], [174, -41], [178, -37]]);
  // Indonesia: Sumatra, Java, Borneo, Sulawesi, New Guinea (schematic,
  // slightly exaggerated so the Jakarta pin sits on land, not open ocean)
  land([[95, 5], [98, 4], [101, 1], [104, -3], [106, -6], [104, -5], [101, -1], [97, 3]]);
  land([[105, -5], [108, -6], [112, -6], [114, -7], [114, -9], [110, -8], [106, -7]]);
  land([[109, 2], [112, 4], [116, 5], [119, 3], [118, -1], [116, -4], [112, -4], [109, 0]]);
  land([[119, 1], [121, 1], [123, 0], [122, -2], [120, -5], [119, -3]]);
  land([[131, -1], [135, -2], [140, -3], [141, -4], [141, -8], [136, -8], [132, -5]]);
  for (const [lat, lon, n] of PINS) {
    const px0 = toX(lon), py0 = toY(lat);
    const off = PIN_OFF[n] || [0, 0];
    const cx = px0 + off[0], cy = py0 + off[1];
    if (off[0] || off[1]) line(px0, py0, cx, cy, RED);
    circle(cx, cy, 8, RED);
    circleOutline(cx, cy, 8, [255, 255, 255]);
    drawTextCentered(String(n), cx, cy - 3, 1, [255, 255, 255]);
  }
}

// ---------- fields + date-check footer ----------
function drawFooter() {
  const y = 962;
  hline(8, W - 8, y, INK, 2);
  drawText("FIELDS (8): POLITICS 3 - CONFLICT 3 - BUSINESS 2 - DISASTER 1", 8, y + 6, 2, INK);
  drawText("DIPLOMACY 1 - LAW 1 - TECHNOLOGY 1 - ECONOMY 1", 8, y + 24, 2, INK);
  drawText("DATE CHECK: 12 OF 13 ARE 27 NOV; EU NO-DEAL OUTCOME 27 NOV.", 8, y + 44, 2, RED);
}

// ---------- main ----------
function main() {
  fill(PAPER);
  drawMasthead();
  drawLeads();
  drawNumbers();
  drawRegions();
  drawStories();
  drawTimeline();
  drawMap();
  drawFooter();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, "entry.png");
  fs.writeFileSync(outPath, encodePNG());
  console.log("wrote " + outPath);
}
main();
