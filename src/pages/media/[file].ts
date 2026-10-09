import type { APIRoute } from 'astro';
import { readFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import { getProjects } from '~/data/projects';

export async function getStaticPaths() {
  const media = new Set<string>();
  for (const { data } of await getProjects()) {
    if (data.cover) media.add(data.cover.src);
    for (const image of data.gallery) media.add(image.src);
  }
  return [...media].map((src) => ({ params: { file: src.slice('/media/'.length) } }));
}

export const GET: APIRoute = async ({ params }) => {
  const file = params.file || '';
  if (!/^[a-z0-9][a-z0-9._-]*\.(png|jpg|jpeg|webp)$/.test(file)) return new Response(null, { status: 404 });
  try {
    const root = await realpath('src/data/project-media');
    const resolved = await realpath(path.join(root, file));
    if (path.dirname(resolved) !== root) throw new Error('Project media must not escape its storage directory');
    const bytes = await readFile(resolved);
    const extension = path.extname(file).slice(1);
    return new Response(new Uint8Array(bytes), {
      headers: {
        'Content-Type': `image/${extension === 'jpg' ? 'jpeg' : extension}`,
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    if (import.meta.env.DEV && error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return new Response(null, { status: 404 });
    }
    // A published reference to missing media must fail the static build.
    throw error;
  }
};
