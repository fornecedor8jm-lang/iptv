// EPG ao vivo para o addon: Paraguai via gatotv.com (fonte indicada pelo
// iptv-org/epg), Brasil via XMLTV público do epg.pw. Cache em memória +
// Cache-Control para não bater nas fontes a cada consulta.
const zlib = require("zlib");
const channels = require("./_channels.json");

const cache = new Map(); // chave -> {at, progs}
const TTL = 30 * 60 * 1000;

function unescapeHtml(s) {
  return s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
}

async function fetchText(url) {
  const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
  if (!r.ok) throw new Error(url + " -> " + r.status);
  return r.text();
}

// Horários da página são locais do Paraguai (UTC-3); primeira linha pode
// ser da noite anterior.
async function epgGatotv(siteId) {
  const progs = [];
  const today = new Date(Date.now() - 3 * 3600e3);
  for (let delta = 0; delta <= 1; delta++) {
    const day = new Date(today.getTime() + delta * 86400e3);
    const iso = day.toISOString().slice(0, 10);
    let page;
    try {
      page = await fetchText(`https://www.gatotv.com/canal/${siteId}/${iso}`);
    } catch { continue; }
    const rows = [...page.matchAll(/<tr class="tbl_EPG_row(?:Alternate|_selected)?">([\s\S]*?)<\/tr>/g)];
    let curDay = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate()));
    let prevStart = null;
    rows.forEach((m, i) => {
      const row = m[1];
      const times = [...row.matchAll(/<time datetime="(\d{2}):(\d{2})">/g)];
      const titleM = row.match(/div_program_title_on_channel">\s*(?:<a[^>]*>)?\s*<span[^>]*>([^<]+)<\/span>/);
      if (times.length < 2 || !titleM) return;
      const toMs = (d, t) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(),
        +t[1] + 3, +t[2]); // UTC-3 -> UTC
      let start = toMs(curDay, times[0]);
      if (i === 0 && +times[0][1] >= 12) start -= 86400e3;
      if (prevStart && start < prevStart) {
        curDay = new Date(curDay.getTime() + 86400e3);
        start = toMs(curDay, times[0]);
      }
      let durMin = (+times[1][1] * 60 + +times[1][2]) - (+times[0][1] * 60 + +times[0][2]);
      if (durMin <= 0) durMin += 1440;
      const stop = start + durMin * 60e3;
      prevStart = start;
      progs.push({ title: unescapeHtml(titleM[1]), start, stop, desc: "" });
    });
  }
  return dedupSort(progs);
}

let epgpwCache = null;
async function epgEpgpw(channelId) {
  if (!epgpwCache || Date.now() - epgpwCache.at > TTL) {
    const r = await fetch("https://epg.pw/xmltv/epg_BR.xml.gz",
      { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!r.ok) throw new Error("epg.pw -> " + r.status);
    const xml = zlib.gunzipSync(Buffer.from(await r.arrayBuffer())).toString("utf8");
    const byChannel = {};
    const re = /<programme channel="(\d+)" start="(\d{14}) ([+-]\d{4})" stop="(\d{14}) ([+-]\d{4})">([\s\S]*?)<\/programme>/g;
    for (const m of xml.matchAll(re)) {
      const parse = (t, off) => {
        const iso = `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)}T${t.slice(8, 10)}:${t.slice(10, 12)}:${t.slice(12, 14)}${off.slice(0, 3)}:${off.slice(3)}`;
        return Date.parse(iso);
      };
      const title = (m[6].match(/<title[^>]*>([^<]*)<\/title>/) || [])[1] || "";
      const desc = (m[6].match(/<desc[^>]*>([^<]*)<\/desc>/) || [])[1] || "";
      (byChannel[m[1]] = byChannel[m[1]] || []).push({
        title: unescapeHtml(title), desc: unescapeHtml(desc),
        // epg.pw rotula +0000 mas os horarios vem deslocados +8h (conferido
        // com a grade real da TV Cultura em 2026-12-30); corrigir aqui.
        start: parse(m[2], m[3]) - 8 * 3600e3, stop: parse(m[4], m[5]) - 8 * 3600e3,
      });
    }
    epgpwCache = { at: Date.now(), byChannel };
  }
  return dedupSort(epgpwCache.byChannel[channelId] || []);
}

function dedupSort(progs) {
  const seen = new Set();
  return progs.sort((a, b) => a.start - b.start).filter((p) => {
    const k = p.start + "|" + p.title;
    if (seen.has(k) || !p.title) return false;
    seen.add(k);
    return true;
  });
}

async function getProgs(slug) {
  const ch = channels[slug];
  if (!ch || !ch.epg) return [];
  const hit = cache.get(slug);
  if (hit && Date.now() - hit.at < TTL) return hit.progs;
  let progs = [];
  try {
    progs = ch.epg[0] === "gatotv" ? await epgGatotv(ch.epg[1]) : await epgEpgpw(ch.epg[1]);
  } catch { progs = hit ? hit.progs : []; }
  cache.set(slug, { at: Date.now(), progs });
  return progs;
}

function upcoming(progs, limit = 14) {
  const now = Date.now();
  return progs.filter((p) => p.stop > now).slice(0, limit);
}

function hm(ms) {
  return new Date(ms - 3 * 3600e3).toISOString().slice(11, 16);
}

function nowNext(progs) {
  const now = Date.now();
  return {
    now: progs.find((p) => p.start <= now && now < p.stop) || null,
    next: progs.find((p) => p.start > now) || null,
  };
}

function sendJson(res, obj) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "public, s-maxage=900, stale-while-revalidate=1800");
  res.status(200).json(obj);
}

module.exports = { channels, getProgs, upcoming, hm, nowNext, sendJson };
