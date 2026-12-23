const express = require("express");
const {
  buildRobotsTxt,
  buildSitemapXml,
} = require("../services/seoService");

const router = express.Router();

router.get("/sitemap.xml", async (_request, response, next) => {
  try {
    const xml = await buildSitemapXml();
    response.set("Content-Type", "application/xml; charset=utf-8");
    response.set("Cache-Control", "public, max-age=3600");
    response.status(200).send(xml);
  } catch (error) {
    next(error);
  }
});

router.get("/robots.txt", async (_request, response, next) => {
  try {
    const text = await buildRobotsTxt();
    response.set("Content-Type", "text/plain; charset=utf-8");
    response.set("Cache-Control", "public, max-age=3600");
    response.status(200).send(text);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
