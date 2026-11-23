/**
 * ==============================================================================
 * Lightweight Low-Memory Production Frontend Builder (Zero Vite / Zero Rollup)
 * ==============================================================================
 * Compiles src/main.tsx + src/index.css + public/ -> dist/
 * Uses esbuild + pure-JS Tailwind v4 compiler (no @tailwindcss/oxide or Rollup)
 * so production builds succeed on low-RAM VPS servers without Bus errors.
 */

import * as esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';
import { compile as compileTailwind } from 'tailwindcss';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, '..');

const copyDirRecursive = (srcDir, destDir) => {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
};

const collectTailwindCandidates = (rootDir) => {
  const candidates = new Set();
  const scanFile = (filePath) => {
    if (!fs.existsSync(filePath)) return;
    const content = fs.readFileSync(filePath, 'utf8');
    // Preserve bracketed arbitrary classes such as bg-[rgba(0,0,0,0.5)]
    const primaryMatches = content.match(/[^\s"'`<>{}]+/g);
    if (primaryMatches) {
      for (const token of primaryMatches) {
        candidates.add(token);
      }
    }
    // Also split on JSX/expression punctuation to catch tokens inside ternary/object literals
    const splitMatches = content.match(/[^\s"'`<>{}()=;:,]+/g);
    if (splitMatches) {
      for (const token of splitMatches) {
        candidates.add(token);
      }
    }
  };

  const walkSrc = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walkSrc(full);
      } else if (/\.(tsx?|jsx?|html|css)$/i.test(entry.name)) {
        scanFile(full);
      }
    }
  };

  walkSrc(path.join(rootDir, 'src'));
  scanFile(path.join(rootDir, 'index.html'));
  return Array.from(candidates);
};

export const buildLite = async ({ rootDir = DEFAULT_ROOT, outDir = path.join(DEFAULT_ROOT, 'dist') } = {}) => {
  const startedAt = Date.now();
  const assetsDir = path.join(outDir, 'assets');

  // Clean previous output cleanly without wiping anything outside dist/
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(assetsDir, { recursive: true });

  // 1. Copy public/ static assets (favicon.svg, product images, avatars, etc.)
  copyDirRecursive(path.join(rootDir, 'public'), outDir);

  // 2. Compile Tailwind + custom CSS in pure JS (zero @tailwindcss/oxide native binary)
  const inputCssPath = path.join(rootDir, 'src', 'index.css');
  const cssSource = fs.existsSync(inputCssPath) ? fs.readFileSync(inputCssPath, 'utf8') : '@import "tailwindcss";';
  const twCompiler = await compileTailwind(cssSource, {
    loadStylesheet: async (id, base) => {
      if (id === 'tailwindcss') {
        const twCss = path.join(rootDir, 'node_modules', 'tailwindcss', 'index.css');
        return {
          path: twCss,
          base: path.dirname(twCss),
          content: fs.readFileSync(twCss, 'utf8'),
        };
      }
      const resolved = path.resolve(base || path.join(rootDir, 'src'), id);
      return {
        path: resolved,
        base: path.dirname(resolved),
        content: fs.readFileSync(resolved, 'utf8'),
      };
    },
  });

  const candidates = collectTailwindCandidates(rootDir);
  const rawCompiledCss = twCompiler.build(candidates);
  const minifiedCss = await esbuild.transform(rawCompiledCss, {
    loader: 'css',
    minify: true,
  });

  const cssOutPath = path.join(assetsDir, 'index.css');
  fs.writeFileSync(cssOutPath, minifiedCss.code, 'utf8');

  // 3. Bundle React/TypeScript application via esbuild
  const jsOutPath = path.join(assetsDir, 'index.js');
  const ignoreCssPlugin = {
    name: 'ignore-css-imports',
    setup(build) {
      build.onLoad({ filter: /\.css$/ }, () => ({
        contents: '',
        loader: 'js',
      }));
    },
  };

  await esbuild.build({
    entryPoints: [path.join(rootDir, 'src', 'main.tsx')],
    bundle: true,
    minify: true,
    format: 'esm',
    platform: 'browser',
    target: ['es2020'],
    jsx: 'automatic',
    outfile: jsOutPath,
    alias: {
      '@': rootDir,
    },
    define: {
      'process.env.NODE_ENV': '"production"',
      'import.meta.env': JSON.stringify({
        MODE: 'production',
        PROD: true,
        DEV: false,
        VITE_API_BASE_URL: process.env.VITE_API_BASE_URL || '',
      }),
    },
    plugins: [ignoreCssPlugin],
    logLevel: 'silent',
  });

  // 4. Generate dist/index.html wired to compiled assets
  const versionStamp = Date.now().toString(36);
  const indexTemplatePath = path.join(rootDir, 'index.html');
  let html = fs.readFileSync(indexTemplatePath, 'utf8');

  // Remove Vite dev entry script
  html = html.replace(/<script\s+type="module"\s+src="\/src\/main\.tsx"\s*><\/script>\s*/i, '');

  // Inject compiled stylesheet before </head>
  const cssTag = `    <link rel="stylesheet" href="/assets/index.css?v=${versionStamp}" />\n  </head>`;
  html = html.includes('</head>') ? html.replace('</head>', cssTag) : `${cssTag}\n${html}`;

  // Inject compiled bundle before </body>
  const jsTag = `    <script type="module" src="/assets/index.js?v=${versionStamp}"></script>\n  </body>`;
  html = html.includes('</body>') ? html.replace('</body>', jsTag) : `${html}\n${jsTag}`;

  fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');

  const elapsedMs = Date.now() - startedAt;
  const jsSizeKb = Math.round(fs.statSync(jsOutPath).size / 1024);
  const cssSizeKb = Math.round(fs.statSync(cssOutPath).size / 1024);
  console.log(
    `[build-lite] Built dist/ cleanly in ${elapsedMs}ms (index.js: ${jsSizeKb}KB, index.css: ${cssSizeKb}KB)`
  );
  return { outDir, jsOutPath, cssOutPath, elapsedMs };
};

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMainModule) {
  buildLite().catch((err) => {
    console.error('[build-lite] Build failed:', err);
    process.exit(1);
  });
}
