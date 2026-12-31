const app = require("../m3u-addon/server");
module.exports = (req, res) => {
  const u = new URL(req.url, "http://x");
  const p = u.searchParams.get("__path") || "";
  u.searchParams.delete("__path");
  const qs = u.searchParams.toString();
  req.url = "/" + p + (qs ? "?" + qs : "");
  return app(req, res);
};
