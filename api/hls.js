// Serve a playlist HLS com extensao .m3u8 (alguns players recusam URL sem extensao)
const MAP = {
  "py-latele": "latele",
  "py-telefuturo": "telefuturo",
  "py-snt": "snt",
  "py-npy": "npy",
  "py-unicanal": "unicanal",
};
module.exports = async (req, res) => {
  const id = (req.query && req.query.id) || "";
  const mid = MAP[id];
  if (!mid) { res.statusCode = 404; return res.end("not found"); }
  try {
    const r = await fetch(`https://tv.mitvparaguay.com/hls?id=${mid}&type=hls`);
    const body = await r.text();
    res.setHeader("Content-Type", "application/vnd.apple.mpegurl");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Cache-Control", "no-store");
    res.statusCode = r.status;
    res.end(body);
  } catch (e) {
    res.statusCode = 502;
    res.end("upstream error");
  }
};
