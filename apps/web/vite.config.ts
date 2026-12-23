import { defineConfig, type Connect, type HtmlTagDescriptor, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { designSystem } from './src/design-system/server.ts';
import { gameplayInfluences } from './src/constants/server.ts';
import { BOOTSTRAP_MESSAGE_IDS } from './src/presentation/bootstrapMessages.ts';
import { sourceMessages } from '../../packages/contracts/src/source-messages.ts';

const page = (name: string) => fileURLToPath(new URL(name, import.meta.url));

/** Watch shared source directories so Git replacing an imported file does not lose its watch. */
const sharedSourceWatch = (): Plugin => ({
  name: 'haeram-shared-source-watch',
  configureServer(server) {
    server.watcher.add([page('../../packages/engine/src'), page('../../packages/contracts/src')]);
  },
});

/** Standalone tools use the same addresses in development, preview and deployment. */
const rewriteLab: Connect.NextHandleFunction = (req, _res, next) => {
  if (req.url && /^\/(lab|constants)\/?(?:[?#]|$)/.test(req.url))
    req.url = req.url.replace(/^\/(lab|constants)\/?/, '/$1.html');
  next();
};
const labAddress = (): Plugin => ({
  name: 'haeram-lab-address',
  configureServer: (server) => void server.middlewares.use(rewriteLab),
  configurePreviewServer: (server) => void server.middlewares.use(rewriteLab),
});

const SOURCE_MESSAGES = page('../../packages/contracts/src/source-messages.ts');
/** The module each built page imports once its source text is installed. */
const SCREENS = [
  'src/app/ui/Game.tsx',
  'src/lab/LabPage.tsx',
  'src/constants/ConstantsPage.tsx',
].map(page);
/** The global base rules: the theme stylesheets a page declares itself override them. */
const BASE_STYLES = page('src/shared/ui/styles/App.module.css');
/** What a page may evaluate before its source text arrives: nothing here reads a message early. */
const BEFORE_SCREEN =
  /\/apps\/web\/(?:[^/]+\.html$|src\/(?:main|lab\/main|constants\/main)\.tsx$|src\/presentation\/(?:LocalizedMessage|react|startPresentation|text|localeFormatters|controller|locale|registry|contracts|theme|themeTokens|fonts)\.tsx?$|src\/adapters\/(?:themeTransition|motionPreference|presentationResources|presentationPreferences|themeResources)\.ts$)|\/packages\/contracts\/src\/(?:messages|source-messages|message-parameters)\.ts$|\/node_modules\/|\.css$|^\0|^vite\//;
interface BuiltChunk {
  type: 'chunk';
  fileName: string;
  facadeModuleId: string | null;
  isEntry: boolean;
  imports: string[];
  dynamicImports: string[];
  moduleIds: string[];
  viteMetadata?: { importedCss: Set<string> };
}
type Built = Record<string, BuiltChunk | { type: 'asset' }>;
const isScreen = (chunk: BuiltChunk) => SCREENS.includes(chunk.facadeModuleId ?? '');
/** What `roots` load before a screen: every static and dynamic import up to the screen chunks. */
function beforeScreens(bundle: Built, roots: BuiltChunk[]) {
  const chunks = new Set<BuiltChunk>();
  const screens = new Set<BuiltChunk>();
  const visit = (chunk: BuiltChunk) => {
    if (chunks.has(chunk)) return;
    chunks.add(chunk);
    for (const name of [...chunk.imports, ...chunk.dynamicImports]) {
      const next = bundle[name];
      if (next?.type !== 'chunk') continue;
      if (isScreen(next)) screens.add(next);
      else visit(next);
    }
  };
  roots.forEach(visit);
  return { chunks: [...chunks], screens: [...screens] };
}
/**
 * The browser pages download the source text once (→ARCH-28, ARCH-32). The engine worker bundles
 * keep the canonical resource (`worker.plugins` does not include this plugin); the page bundle
 * compiles in the bootstrap messages alone and receives the rest with the default locale pack,
 * which `validate:i18n` keeps equal to the source resource (→`installSourceMessages`). The build
 * fails when a page would evaluate another module before that text is installed, and each page
 * declares its screen's chunks so they download beside the pack instead of after it.
 */
const browserSourceMessages = (): Plugin => {
  let base = '/';
  return {
    name: 'haeram-browser-source-messages',
    apply: 'build',
    configResolved(config) {
      base = config.base;
    },
    load(id) {
      if (id !== SOURCE_MESSAGES) return;
      const bootstrap = Object.fromEntries(
        BOOTSTRAP_MESSAGE_IDS.map((message) => [message, sourceMessages[message]]),
      );
      return `export const sourceMessages = ${JSON.stringify(bootstrap)};`;
    },
    generateBundle(_options, bundle) {
      const built = bundle as unknown as Built;
      const entries = Object.values(built).filter(
        (chunk): chunk is BuiltChunk => chunk.type === 'chunk' && chunk.isEntry,
      );
      const early = beforeScreens(built, entries)
        .chunks.flatMap((chunk) => chunk.moduleIds)
        .filter((id) => !BEFORE_SCREEN.test(id));
      if (early.length)
        this.error(
          `Evaluated before the source messages are installed (import it from a screen instead): ${[...new Set(early)].join(', ')}`,
        );
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, context) {
        const built = context.bundle as unknown as Built | undefined;
        const entry = context.chunk as unknown as BuiltChunk | undefined;
        if (!built || !entry) return;
        const tags: HtmlTagDescriptor[] = [];
        const declare = (file: string, attrs: Record<string, string>, first = false) => {
          const href = base + file;
          if (!html.includes(`"${href}"`) && !tags.some((tag) => tag.attrs?.href === href))
            tags.push({
              tag: 'link',
              attrs: { ...attrs, crossorigin: true, href },
              injectTo: first ? 'head-prepend' : 'head',
            });
        };
        // A chunk's stylesheets follow those of the chunks it imports, as for a static import.
        const declared = new Set<BuiltChunk>();
        const declareChunk = (chunk: BuiltChunk) => {
          if (declared.has(chunk)) return;
          declared.add(chunk);
          for (const name of chunk.imports) {
            const next = built[name];
            if (next?.type === 'chunk') declareChunk(next);
          }
          declare(chunk.fileName, { rel: 'modulepreload' });
          // The base rules stay ahead of the page's own theme stylesheet, as when it imported them.
          for (const css of chunk.viteMetadata?.importedCss ?? [])
            declare(css, { rel: 'stylesheet' }, chunk.moduleIds.includes(BASE_STYLES));
        };
        beforeScreens(built, [entry]).screens.forEach(declareChunk);
        return tags;
      },
    },
  };
};

export default defineConfig({
  root: page('.'),
  plugins: [
    react(),
    sharedSourceWatch(),
    labAddress(),
    gameplayInfluences(),
    designSystem(),
    browserSourceMessages(),
  ],
  // The SQLite build finds its wasm beside its module (`new URL(..., import.meta.url)`); prebundling
  // would move the module away from it (→ARCH-11).
  optimizeDeps: { exclude: ['@sqlite.org/sqlite-wasm'] },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    // Standalone tools keep their code and inventory outside the game entry.
    rolldownOptions: {
      input: { main: page('index.html'), lab: page('lab.html'), constants: page('constants.html') },
      // A feature-sliced module joins a chunk only when the chunk uses one of its exports (→ARCH-4):
      // a slice index re-exports many modules, and this keeps each lazy screen in its own chunk.
      treeshake: {
        moduleSideEffects: (id) =>
          /\/apps\/web\/src\/(app|pages|widgets|features|entities|shared)\/.*\.tsx?$/.test(id)
            ? false
            : undefined,
      },
    },
  },
  // The project's own dev port (1950, the founding year, plus a zero), kept fixed so a busy port
  // fails loudly instead of moving the game to another address.
  server: { host: '0.0.0.0', port: 19500, strictPort: true },
});
