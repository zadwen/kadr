import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Fastify from 'fastify';
import helmet from '@fastify/helmet';
import staticFiles from '@fastify/static';
import { normalizeCatalog } from './src/catalog.js';
import { directives } from './security-policy.js';

export async function createServer({
  dist = fileURLToPath(new URL('./dist/', import.meta.url)),
  dataPath = new URL('./public/data/catalog.json', import.meta.url),
  logger = false,
} = {}) {
  const catalog = normalizeCatalog(JSON.parse(await readFile(dataPath, 'utf8')));
  if (!catalog.titles.length) throw new Error('The catalog contains no playable titles');
  const server = Fastify({ logger, bodyLimit: 8192 });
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
    .send(catalog));
  server.get('/api/titles/:id', async (request, reply) => {
    const title = catalog.titles.find((item) => item.id === request.params.id);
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
  const server = await createServer({ logger: true });
  try {
    await server.listen({ port: Number(process.env.PORT || '4173'), host: process.env.HOST || '0.0.0.0' });
  } catch (error) {
    server.log.error(error);
    process.exitCode = 1;
  }
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { void server.close(); });
}
