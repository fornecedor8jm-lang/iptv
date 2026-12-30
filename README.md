# Canais PY & BR + LPM TV — Addon do Stremio/Nuvio

Addon com canais ao vivo do Paraguai e do Brasil tocando dentro do app,
com guia de programação (EPG), mais a LPM TV (Suriname).

- Streams públicos listados no [iptv-org](https://github.com/iptv-org/iptv)
- EPG Paraguai: gatotv.com (fonte indicada pelo iptv-org/epg)
- EPG Brasil: XMLTV público do epg.pw
- Meta/stream são funções serverless (`api/`) que buscam o EPG na hora
  da consulta; catálogos são estáticos.

Para instalar, cole na busca de addons do Stremio/Nuvio:

```
https://iptv-five-olive.vercel.app/manifest.json
```
