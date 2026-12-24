import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import type { Connect, Logger, Plugin } from 'vite';
import { readListing } from './trackLibrary.ts';

const ENDPOINT = '/api/tracks';
const DEFAULT_DIR = 'tracks';

function isInside(dir: string, candidate: string): boolean {
  const relative = path.relative(dir, candidate);
  return !path.isAbsolute(relative) && relative !== '..' && !relative.startsWith(`..${path.sep}`);
}

/**
 * Serves one folder's listing at GET /api/tracks?folder=<path> in the dev and preview servers.
 * There is no route to a file. `dir` is relative to the project root; the default is "tracks".
 */
export function trackLibrary(options: { dir?: string }): Plugin {
  let tracksDir = '';
  let label = '';

  function resolveDir(projectRoot: string) {
    return path.resolve(projectRoot, options.dir || DEFAULT_DIR);
  }

  function middleware(logger: Logger): Connect.NextHandleFunction {
    return (req: IncomingMessage, res: ServerResponse, next) => {
      // Split by hand: new URL() can throw on a path that starts with "//".
      const url = req.url ?? '';
      const query = url.indexOf('?');
      if ((query < 0 ? url : url.slice(0, query)) !== ENDPOINT) {
        next();
        return;
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { Allow: 'GET, HEAD' }).end();
        return;
      }
      const params = new URLSearchParams(query < 0 ? '' : url.slice(query + 1));
      function reply(status: number, body: unknown) {
        // Before the headers: a listing too long for one string throws, and can still get a 500.
        const text = JSON.stringify(body);
        res
          .writeHead(status, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
            'Cross-Origin-Resource-Policy': 'same-origin',
            'X-Content-Type-Options': 'nosniff',
          })
          .end(text);
      }
      readListing(tracksDir, label, params.get('folder') ?? '')
        .then((listing) => reply(200, listing))
        .catch((error: unknown) => {
          logger.error(`Could not list the track folder: ${String(error)}`);
          reply(500, { status: 'error' });
        });
    };
  }

  return {
    name: 'offtab:track-library',
    config(userConfig) {
      const dir = resolveDir(path.resolve(userConfig.root ?? process.cwd()));
      return {
        server: {
          // Files added there are data: they must not reload the page or be held open.
          watch: { ignored: [(candidate: string) => isInside(dir, candidate)] },
        },
        // The default scan is every HTML file under the root, which would read the track folder.
        optimizeDeps: { entries: ['index.html'] },
      };
    },
    configResolved(config) {
      tracksDir = resolveDir(config.root);
      label = path.relative(config.root, tracksDir).replaceAll('\\', '/');
    },
    // Added in the hook itself, so it runs after Vite's host check and CORS but before the static
    // files and the SPA fallback.
    configureServer(server) {
      server.middlewares.use(middleware(server.config.logger));
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware(server.config.logger));
    },
  };
}
