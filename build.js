/**
 * @file Build, watch, package, and sign script for the Durendal WebExtension.
 * Delegates to `plugins/build.js` when present unless `DURENDAL_NO_PLUGINS` is set.
 */

import esbuild from "esbuild";
import fs from "fs";
import path from "path";
import { execSync } from "child_process";

if (typeof process.loadEnvFile === "function") {
  if (fs.existsSync(".env")) {
    process.loadEnvFile(".env");
  }
}

if (
  !process.env.DURENDAL_NO_PLUGINS &&
  fs.existsSync(path.resolve("plugins/build.js"))
) {
  await import("./plugins/build.js");
} else {
  const AMIS_BASE_URL = process.env.AMIS_BASE_URL;
  const AMIS_API_BASE_URL = process.env.AMIS_API_BASE_URL;
  const AMIS_DOMAIN = process.env.AMIS_DOMAIN;

  const requiredEnv = {
    AMIS_BASE_URL,
    AMIS_API_BASE_URL,
    AMIS_DOMAIN,
  };
  for (const [key, val] of Object.entries(requiredEnv)) {
    if (!val) {
      console.error(
        `Missing required environment variable: ${key}. Please set it in .env or environment.`
      );
      process.exit(1);
    }
  }

  const pkg = JSON.parse(fs.readFileSync("./package.json", "utf8"));
  const version = pkg.version;

  /**
   * Returns the short Git commit hash for the current HEAD, or `"unknown"` on failure.
   *
   * @returns {string} Short commit SHA or `"unknown"`.
   */
  function getGitCommit() {
    try {
      return execSync("git rev-parse --short HEAD", {
        encoding: "utf8",
      }).trim();
    } catch (e) {
      return "unknown";
    }
  }

  /**
   * Builds the shared esbuild `define` map containing environment URLs, version,
   * commit hash, build timestamp, license text, and embedded logo data URL.
   *
   * @returns {Record<string, string>} Map of compile-time constant replacements.
   */
  function getSharedDefines() {
    const licenseText = fs.existsSync("./LICENSE")
      ? fs.readFileSync("./LICENSE", "utf8").trim()
      : "";

    let logoDataUrl = "";
    const logoPath = "./src/extension/logo.svg";
    if (fs.existsSync(logoPath)) {
      const logoSvgBase64 = fs.readFileSync(logoPath).toString("base64");
      logoDataUrl = `data:image/svg+xml;base64,${logoSvgBase64}`;
    }

    return {
      __AMIS_BASE_URL__: JSON.stringify(AMIS_BASE_URL),
      __AMIS_API_BASE_URL__: JSON.stringify(AMIS_API_BASE_URL),
      __AMIS_DOMAIN__: JSON.stringify(AMIS_DOMAIN),
      __DURENDAL_VERSION__: JSON.stringify(version),
      __DURENDAL_COMMIT__: JSON.stringify(getGitCommit()),
      __DURENDAL_REPO_URL__: JSON.stringify(
        (process.env.DURENDAL_REPO_URL || "").replace(/\/+$/, "")
      ),
      __DURENDAL_BUILD_TIME__: JSON.stringify(new Date().toISOString()),
      __DURENDAL_LICENSE__: JSON.stringify(licenseText),
      __DURENDAL_LOGO_DATA_URL__: JSON.stringify(logoDataUrl),
    };
  }

  /**
   * Bundles a single entry point with esbuild into an IIFE output file.
   *
   * @param {string} entryPoint - Source entry file path.
   * @param {string} outfile - Destination output file path.
   * @param {Record<string, string>} define - Additional compile-time constant definitions.
   * @returns {Promise<void>}
   */
  async function compileFile(entryPoint, outfile, define) {
    const fullDefines = Object.assign({}, getSharedDefines(), define);

    let result = await esbuild.build({
      entryPoints: [entryPoint],
      bundle: true,
      format: "iife",
      write: false,
      define: fullDefines,
      loader: { ".css": "text" },
    });

    let code = result.outputFiles[0].text;
    code = code.trim();

    fs.mkdirSync(path.dirname(outfile), { recursive: true });
    fs.writeFileSync(outfile, code + "\n");
    const stats = fs.statSync(outfile);
    const sizeKb = (stats.size / 1024).toFixed(1);
    console.log(`✓ ${outfile} (${sizeKb} kB)`);
  }

  /**
   * Compiles the extension content script and copies/generates extension assets
   * (including the templated `manifest.json`) into the output directory.
   *
   * @param {string} outDir - Destination directory for the built extension.
   * @returns {Promise<void>}
   */
  async function buildExtension(outDir) {
    fs.mkdirSync(outDir, { recursive: true });

    await compileFile("src/index.ts", path.join(outDir, "content.js"), {
      __IS_WEB_EXTENSION__: "true",
    });

    const extSrcDir = path.resolve("src/extension");
    if (fs.existsSync(extSrcDir)) {
      const files = fs.readdirSync(extSrcDir);
      for (const file of files) {
        const srcPath = path.join(extSrcDir, file);
        const destPath = path.join(outDir, file);
        if (file === "manifest.json") {
          const manifestData = JSON.parse(fs.readFileSync(srcPath, "utf8"));
          manifestData.version = version;
          manifestData.description = pkg.description;
          delete manifestData.background;
          manifestData.host_permissions = [
            `*://${AMIS_DOMAIN}/*`,
            `${AMIS_API_BASE_URL}/*`,
          ];
          manifestData.content_scripts = [
            {
              matches: [`*://${AMIS_DOMAIN}/*`],
              js: ["loader.js"],
              run_at: "document_start",
            },
          ];
          manifestData.web_accessible_resources = [
            {
              resources: ["content.js"],
              matches: [`*://${AMIS_DOMAIN}/*`],
            },
          ];
          fs.writeFileSync(
            destPath,
            JSON.stringify(manifestData, null, 2) + "\n"
          );
        } else {
          fs.copyFileSync(srcPath, destPath);
        }
        console.log(`✓ ${destPath}`);
      }
    }
  }

  /**
   * Runs a full WebExtension build into `dist/extension` and logs elapsed time.
   *
   * @returns {Promise<void>}
   */
  async function build() {
    console.log(`\n  Durendal for AMIS\n`);
    const startTime = Date.now();
    try {
      await buildExtension("dist/extension");

      const elapsed = Date.now() - startTime;
      console.log(`\n✓ Built in ${elapsed}ms`);
    } catch (e) {
      console.error("Build failed:", e);
      if (!process.argv.includes("--watch")) {
        process.exit(1);
      }
    }
  }

  /**
   * Zips the built extension from `dist/extension` into `dist/artifacts`.
   */
  function packageExtension() {
    console.log("\n  Packaging WebExtension...\n");

    const artifactsDir = path.resolve("dist/artifacts");
    fs.mkdirSync(artifactsDir, { recursive: true });

    const extDir = path.resolve("dist/extension");
    if (!fs.existsSync(extDir)) {
      console.error("dist/extension does not exist. Skipping package.");
      return;
    }

    const zipName = `durendal-for-amis-v${version}.zip`;
    const zipPath = path.join(artifactsDir, zipName);

    if (fs.existsSync(zipPath)) {
      fs.unlinkSync(zipPath);
    }

    execSync(`cd "${extDir}" && zip -r "${zipPath}" ./*`, { stdio: "inherit" });

    const stats = fs.statSync(zipPath);
    const sizeKb = (stats.size / 1024).toFixed(1);
    console.log(`\n✓ dist/artifacts/${zipName} (${sizeKb} kB)\n`);
  }

  if (process.argv.includes("--watch")) {
    let building = false;
    let pending = false;

    /**
     * Triggers a serialized rebuild in watch mode, queuing at most one follow-up
     * build if changes arrive while a build is already running.
     *
     * @returns {Promise<void>}
     */
    async function triggerBuild() {
      if (building) {
        pending = true;
        return;
      }
      building = true;
      try {
        await build();
      } catch (e) {
        console.error("Watch build error:", e);
      } finally {
        building = false;
        if (pending) {
          pending = false;
          triggerBuild();
        }
      }
    }

    await triggerBuild();
    console.log("Watching for changes in src/ and .env...\n");

    let debounceTimer = null;
    const watchPaths = [path.resolve("src"), path.resolve(".env")];

    for (const wp of watchPaths) {
      if (fs.existsSync(wp)) {
        fs.watch(wp, { recursive: true }, function () {
          if (debounceTimer) {
            clearTimeout(debounceTimer);
          }
          debounceTimer = setTimeout(triggerBuild, 100);
        });
      }
    }
  } else if (process.argv.includes("--package")) {
    await build();
    packageExtension();
  } else if (process.argv.includes("--sign")) {
    execSync(
      "web-ext sign --source-dir dist/extension --artifacts-dir dist/artifacts --channel unlisted",
      {
        stdio: "inherit",
      }
    );
  } else if (process.argv.includes("--run-xpi")) {
    execSync(
      "web-ext run --source-dir dist/extension --artifacts-dir dist/artifacts",
      {
        stdio: "inherit",
      }
    );
  } else if (process.argv.includes("--run-crx")) {
    execSync(
      "web-ext run --source-dir dist/extension --artifacts-dir dist/artifacts --target chromium",
      {
        stdio: "inherit",
      }
    );
  } else {
    build();
  }
}
