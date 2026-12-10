---
title: "Geolexica News and NewsML-G2 Feed"
date: "2026-12-09"
description: "Geolexica now publishes news posts and emits a static NewsML-G2 feed at /news-data/newsml.xml."
---

Geolexica now publishes news posts on the site, with each dated entry rendered as a static page under `/news/`.

Alongside the HTML pages, the site build emits a static NewsML-G2 feed at `/news-data/newsml.xml` and per-article packages under `/news-data/articles/`.

The Ribose network hub ingests this feed at build time, republishing articles with attribution and canonical links pointing back to Geolexica.
