import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const args = process.argv.slice(2);
const targetArg = args.find((a) => a.startsWith("--target="))?.split("=")[1];
const targets = targetArg ? [targetArg] : ["chrome", "firefox"];

const pkg = JSON.parse(
  fs.readFileSync(path.join(rootDir, "package.json"), "utf8")
);

const CHROME_PUBLIC_KEY =
  "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEArmb7cn01FhT5+jMSAUxdExgWAI2uoUntqv9yvYSUTQChU7Gkn3+v3qi9TBMbEat7j92xZMojI1dHo0pWuhm6ojEW3AWtbysqRVuTfdiNhEPwT5iH53LX4XEU3XfwbR86PN9i6T5/dn6ruqDvMYDFBgrYiL0cVAhD9QdJwsCuJ7ygOwwmRckyM6h9xBNJlfIsUErEgrcuh1zVoqFei6KMDbDYAF9P/uHNp5wj2pGVDI4gQkFOGUt3JZjKzlT5gCSX07KMUqZVoopmTBclZZLqVZlh6XDLaBqzhKY3YJ++VVBOTbJUbehjrLqupJfsWFCli680bSkZrPAlEQpxbJa1DwIDAQAB";

function createManifest(target) {
  const base = {
    manifest_version: 3,
    name: "x-helper-translator",
    version: process.env.EXTENSION_VERSION || pkg.version,
    description:
      "Translate text inside any web input, textarea, or rich text field with a floating corner icon.",
    icons: {
      16: "icons/icon-16.png",
      32: "icons/icon-32.png",
      48: "icons/icon-48.png",
      128: "icons/icon-128.png",
    },
    action: {
      default_title: "x-helper-translator",
      default_popup: "popup/popup.html",
      default_icon: {
        16: "icons/icon-16.png",
        32: "icons/icon-32.png",
        48: "icons/icon-48.png",
      },
    },
    options_ui: {
      page: "options/options.html",
      open_in_tab: true,
    },
    permissions: ["storage", "activeTab", "identity"],
    host_permissions: [
      "https://translate.googleapis.com/*",
      "https://*/*",
      "http://*/*",
    ],
    content_scripts: [
      {
        matches: ["<all_urls>"],
        js: ["content.js"],
        run_at: "document_idle",
        all_frames: true,
      },
    ],
  };

  if (target === "chrome" || target === "chrome-store") {
    return {
      ...base,
      // Public half of the extension's identity. It keeps the same extension ID
      // (and so the saved settings) when a new version is unzipped elsewhere.
      // The Chrome Web Store gives its own ID and refuses this field.
      ...(target === "chrome" && { key: CHROME_PUBLIC_KEY }),
      background: {
        service_worker: "background.js",
      },
    };
  }

  if (target === "firefox") {
    return {
      ...base,
      background: {
        scripts: ["background.js"],
      },
      browser_specific_settings: {
        gecko: {
          id: "x-helper-translator@chalist.dev",
          // The first version with Firefox's built-in data consent
          strict_min_version: "140.0",
          // What leaves the browser, only to the translation service the user
          // picks: the text of the field, which can be an email or a chat
          // message, and the user's own API key for that service.
          data_collection_permissions: {
            required: [
              "websiteContent",
              "personalCommunications",
              "authenticationInfo",
            ],
          },
        },
        // Lists the extension for Firefox on Android as well
        gecko_android: {
          strict_min_version: "142.0",
        },
      },
    };
  }

  throw new Error(`Unknown build target: ${target}`);
}

function copyFile(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

async function buildTarget(target) {
  const outDir = path.join(rootDir, "dist", target);
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  await build({
    entryPoints: {
      background: path.join(rootDir, "src/background/index.ts"),
      content: path.join(rootDir, "src/content/index.ts"),
      "popup/popup": path.join(rootDir, "src/popup/popup.ts"),
      "options/options": path.join(rootDir, "src/options/options.ts"),
    },
    outdir: outDir,
    bundle: true,
    format: "iife",
    target: ["chrome114", "firefox140"],
    minify: false,
    sourcemap: false,
    define: {
      __BUILD_TARGET__: JSON.stringify(target),
      __GOOGLE_CLIENT_ID__: JSON.stringify(pkg.googleClientId),
    },
  });

  // Static UI files
  copyFile(
    path.join(rootDir, "src/popup/popup.html"),
    path.join(outDir, "popup/popup.html")
  );
  copyFile(
    path.join(rootDir, "src/popup/popup.css"),
    path.join(outDir, "popup/popup.css")
  );
  copyFile(
    path.join(rootDir, "src/options/options.html"),
    path.join(outDir, "options/options.html")
  );
  copyFile(
    path.join(rootDir, "src/options/options.css"),
    path.join(outDir, "options/options.css")
  );

  // Icons
  for (const size of [16, 32, 48, 128]) {
    const iconName = `icon-${size}.png`;
    copyFile(
      path.join(rootDir, "assets/icons", iconName),
      path.join(outDir, "icons", iconName)
    );
  }

  fs.cpSync(path.join(rootDir, "assets/donate"), path.join(outDir, "donate"), {
    recursive: true,
  });

  // Manifest
  const manifest = createManifest(target);
  fs.writeFileSync(
    path.join(outDir, "manifest.json"),
    JSON.stringify(manifest, null, 2) + "\n",
    "utf8"
  );

  console.log(`Built ${target} extension -> ${path.relative(rootDir, outDir)}`);
}

for (const target of targets) {
  await buildTarget(target);
}
