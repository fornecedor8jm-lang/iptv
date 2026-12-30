const { channels, getProgs, upcoming, hm, nowNext, sendJson } = require("./_epg");

module.exports = async (req, res) => {
  const rawId = (req.query && req.query.id) || "";
  const id = rawId.split("--")[0]; // clique num programa do EPG -> canal
  const ch = channels[id];
  if (!ch) return sendJson(res, { streams: [] });
  const { now } = nowNext(upcoming(await getProgs(id)));
  const streams = ch.streams.map((s, i) => {
    let title = now
      ? `Ao vivo: ${now.title} (${hm(now.start)}–${hm(now.stop)})`
      : "Ao vivo";
    if (ch.streams.length > 1) title += ` · opção ${i + 1}`;
    return { ...s, title };
  });
  sendJson(res, { streams });
};
