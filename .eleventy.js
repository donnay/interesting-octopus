const crypto = require("crypto");
const { execFileSync } = require("child_process");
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
  eleventyConfig.addPassthroughCopy({ "src/assets/audio": "audio" });
  eleventyConfig.addPassthroughCopy({ "src/assets/images/favicon/favicon.ico": "favicon.ico" });
  eleventyConfig.addPassthroughCopy({ "src/assets/images/favicon/site.webmanifest": "site.webmanifest" });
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
  eleventyConfig.addPassthroughCopy({ "src/sw.js": "sw.js" });
  eleventyConfig.addPassthroughCopy({ "src/.well-known": ".well-known" });

  // Support {#custom_id} anchor syntax in Markdown headings (e.g. ## Title {#my_id})
  eleventyConfig.addTransform("headingIds", function(content, outputPath) {
    if (!outputPath || !outputPath.endsWith(".html")) return content;
    return content.replace(/<h([1-6])([^>]*)>([\s\S]*?)\s*\{#([A-Za-z0-9_-]+)\}\s*<\/h\1>/g, (full, level, attrs, inner, id) => {
      if (/\bid\s*=/i.test(attrs)) return `<h${level}${attrs}>${inner}</h${level}>`;
      return `<h${level}${attrs} id="${id}">${inner}</h${level}>`;
    });
  });

  // Automatically add loading="lazy" and decoding="async" to below-the-fold images
  eleventyConfig.addTransform("lazyImages", function(content, outputPath) {
    if (!outputPath || !outputPath.endsWith(".html")) return content;
    return content.replace(/<img\b([^>]*)>/gi, (full, attrs) => {
      if (/\bfetchpriority\s*=\s*["']high["']/i.test(attrs)) return full;
      if (/\b(?:logo|brand|hero)\b/i.test(attrs) && /\bloading\s*=/i.test(attrs)) return full;
      let next = attrs;
      if (!/\bloading\s*=/i.test(next)) next += ' loading="lazy"';
      if (!/\bdecoding\s*=/i.test(next)) next += ' decoding="async"';
      return `<img${next}>`;
    });
  });

  // Minify copied portal CSS & JS in public/ using esbuild for faster 3G/mobile loads
  eleventyConfig.on("eleventy.after", () => {
    const esbuildBin = path.join(__dirname, "engine", "node_modules", ".bin", "esbuild");
    if (!fs.existsSync(esbuildBin)) return;
    const dirs = [
      { dir: path.join(__dirname, "public", "css"), ext: ".css" },
      { dir: path.join(__dirname, "public", "js"), ext: ".js" }
    ];
    for (const { dir, ext } of dirs) {
      if (!fs.existsSync(dir)) continue;
      for (const file of fs.readdirSync(dir)) {
        if (!file.endsWith(ext)) continue;
        const target = path.join(dir, file);
        try {
          execFileSync(esbuildBin, [target, "--minify", "--allow-overwrite", `--outfile=${target}`], {
            stdio: "ignore"
          });
        } catch {
          // Leave original file intact if minification fails
        }
      }
    }
  });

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
