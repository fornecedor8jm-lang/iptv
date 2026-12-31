const { channels, getProgs, upcoming, hm, nowNext, sendJson } = require("./_epg");

module.exports = async (req, res) => {
  const id = (req.query && req.query.id) || "";
  const ch = channels[id];
  if (!ch) return sendJson(res, { meta: null });
  const progs = upcoming(await getProgs(id));
  const { now, next } = nowNext(progs);
  let description = `Canal ${ch.country === "PY" ? "paraguaio" : "brasileiro"} ao vivo.`;
  if (now) description += ` Agora (${hm(now.start)}–${hm(now.stop)}): ${now.title}.`;
  if (next) description += ` A seguir (${hm(next.start)}): ${next.title}.`;
  const meta = {
    id, type: "tv", name: ch.name, posterShape: "square",
    description, genres: ch.genres,
  };
  if (ch.logo) Object.assign(meta, { poster: ch.logo, background: ch.logo, logo: ch.logo });
  const streams = ch.streams.map((s) => {
    const out = { name: s.name, title: s.title || "Ao vivo", url: s.url };
    if (s.behaviorHints && s.behaviorHints.proxyHeaders)
      out.behaviorHints = { proxyHeaders: s.behaviorHints.proxyHeaders };
    return out;
  });
  if (progs.length) {
    meta.videos = progs.map((p, i) => ({
      id: `${id}:1:${i + 1}`,
      title: `${hm(p.start)} – ${p.title}`,
      season: 1,
      episode: i + 1,
      released: new Date(p.start).toISOString(),
      overview: p.desc || `${p.title} — das ${hm(p.start)} às ${hm(p.stop)} (horário de Brasília).`,
      streams,
    }));
    meta.behaviorHints = { defaultVideoId: meta.videos[0].id };
  }
  sendJson(res, { meta });
};
