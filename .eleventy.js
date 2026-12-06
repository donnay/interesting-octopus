const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { getBinderNav, getBreadcrumbs } = require("./src/_data/binderPages");

module.exports = function(eleventyConfig) {
  const assetHashCache = new Map();

  eleventyConfig.addFilter("assetUrl", function(assetPath) {
    if (!assetPath || typeof assetPath !== "string") return assetPath;
    const cleanPath = assetPath.split("?")[0];
    if (!cleanPath.startsWith("/")) return assetPath;

    let hash = assetHashCache.get(cleanPath);
    if (!hash) {
      const diskPath = path.join(__dirname, "src", "assets", cleanPath.slice(1));
      if (fs.existsSync(diskPath)) {
        hash = crypto
          .createHash("sha256")
          .update(fs.readFileSync(diskPath))
          .digest("hex")
          .slice(0, 8);
        assetHashCache.set(cleanPath, hash);
      }
    }

    return hash ? `${cleanPath}?v=${hash}` : assetPath;
  });

  eleventyConfig.addFilter("binderNav", getBinderNav);
  eleventyConfig.addFilter("breadcrumbs", getBreadcrumbs);

  eleventyConfig.addPassthroughCopy({ "src/assets/images": "images" });
  eleventyConfig.addPassthroughCopy({ "src/assets/images/favicon/favicon.ico": "favicon.ico" });
  eleventyConfig.addPassthroughCopy({ "src/assets/downloads": "downloads" });
  eleventyConfig.addPassthroughCopy({ "src/assets/qr/play": "play" });
  eleventyConfig.addPassthroughCopy({ "src/assets/qr/uplink": "uplink" });
  eleventyConfig.ignores.add("src/assets/qr/**");
  eleventyConfig.addPassthroughCopy({ "src/assets/css": "css" });
  eleventyConfig.addPassthroughCopy({ "src/assets/js": "js" });
  eleventyConfig.addPassthroughCopy({ "src/assets/search-index.json": "search-index.json" });
  eleventyConfig.addPassthroughCopy({ "src/assets/GenesisScreenShot.png": "GenesisScreenShot.png" });
  eleventyConfig.addPassthroughCopy({ "src/robots.txt": "robots.txt" });
  eleventyConfig.addPassthroughCopy({ "src/BingSiteAuth.xml": "BingSiteAuth.xml" });
  eleventyConfig.addPassthroughCopy({ "src/llms.txt": "llms.txt" });
  eleventyConfig.addPassthroughCopy({ "src/llms-full.txt": "llms-full.txt" });
  eleventyConfig.addPassthroughCopy({ "src/.well-known": ".well-known" });

  return {
    templateFormats: ["html", "njk", "md"],
    dir: {
      input: "src",
      output: "public",
      includes: "_includes"
    },
    htmlTemplateEngine: "njk",
    markdownTemplateEngine: "njk"
  };
};
