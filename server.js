import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Fastify from 'fastify';
import helmet from '@fastify/helmet';
import staticFiles from '@fastify/static';
import { fetchOpenMovies } from './src/blender-feed.js';
import { normalizeCatalog } from './src/catalog.js';
import { CATALOG_REFRESH_MS, catalogFeedUrl, combineCatalogs, fetchCatalogFeed } from './src/catalog-feed.js';
import { directives } from './security-policy.js';

export async function createServer({
  dist = fileURLToPath(new URL('./dist/', import.meta.url)),
  dataPath = new URL('./public/data/catalog.json', import.meta.url),
  logger = false,
  feedUrl = process.env.KADR_CATALOG_URL,
  includeBlender = false,
} = {}) {
  const server = Fastify({ logger, bodyLimit: 8192 });
  const readLocal = async () => {
    const next = normalizeCatalog(JSON.parse(await readFile(dataPath, 'utf8')));
    if (!next.titles.length) throw new Error('The catalog contains no playable titles');
    return next;
  };
  if (feedUrl && !catalogFeedUrl(feedUrl)) throw new Error('KADR_CATALOG_URL must use HTTPS');
  let base = await readLocal();
  let provider;
  let blender;
  let checkedAt = 0;
  let inFlight;

  async function getCatalog() {
    if (Date.now() - checkedAt >= CATALOG_REFRESH_MS) {
      inFlight ??= (async () => {
        try { base = await readLocal(); }
        catch (error) { server.log.warn({ err: error }, 'Keeping the last valid local catalog'); }
        await Promise.all([
          feedUrl && fetchCatalogFeed(feedUrl).then((value) => { provider = value; })
            .catch((error) => server.log.warn({ err: error }, 'Provider catalog refresh failed')),
          includeBlender && fetchOpenMovies(base).then((value) => { blender = value; })
            .catch((error) => server.log.warn({ err: error }, 'Blender catalog refresh failed')),
        ]);
        checkedAt = Date.now();
      })().finally(() => { inFlight = undefined; });
      await inFlight;
    }
    return [provider, blender].filter(Boolean).reduce(combineCatalogs, base);
  }

  await server.register(helmet, {
    contentSecurityPolicy: {
      useDefaults: false,
      directives,
    },
    crossOriginEmbedderPolicy: false,
  });
  server.get('/health', async () => ({ status: 'ok' }));
  server.get('/api/catalog', async (_, reply) => reply
    .header('Cache-Control', 'public, max-age=60')
    .send(await getCatalog()));
  server.get('/api/titles/:id', async (request, reply) => {
    const title = (await getCatalog()).titles.find((item) => item.id === request.params.id);
    if (!title) return reply.code(404).send({ error: 'Title not found' });
    return title;
  });
  await server.register(staticFiles, {
    root: dist,
    cacheControl: false,
    dotfiles: 'deny',
    setHeaders(reply, filePath) {
      const policy = filePath.includes('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
      reply.header('Cache-Control', policy);
    },
  });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = await createServer({ logger: true, includeBlender: true });
  try {
    await server.listen({ port: Number(process.env.PORT || '4173'), host: process.env.HOST || '0.0.0.0' });
  } catch (error) {
    server.log.error(error);
    process.exitCode = 1;
  }
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { void server.close(); });
}
