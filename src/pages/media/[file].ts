import type { APIRoute } from 'astro';
import { readFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import { getProjects } from '~/data/projects';
import sharp from 'sharp';

export async function getStaticPaths() {
  const media = new Set<string>();
  for (const { data } of await getProjects()) {
    for (const image of data.gallery) {
      media.add(image.src);
      media.add(image.src.replace(/\.(png|jpg|jpeg|webp)$/, '-thumb.webp'));
    }
  }
  return [...media].map((src) => ({ params: { file: src.slice('/media/'.length) } }));
}

export const GET: APIRoute = async ({ params }) => {
  const file = params.file || '';
  if (!/^[a-z0-9][a-z0-9._-]*\.(png|jpg|jpeg|webp)$/.test(file)) return new Response(null, { status: 404 });
  try {
    const galleryFiles = new Set(
      (await getProjects()).flatMap(({ data }) => data.gallery.map(({ src }) => src.slice('/media/'.length)))
    );
    const root = await realpath('src/data/project-media');
    const isThumb = file.endsWith('-thumb.webp');
    const originalFile = isThumb
      ? [...galleryFiles].find(
          (candidate) => candidate.replace(/\.(png|jpg|jpeg|webp)$/, '') === file.slice(0, -'-thumb.webp'.length)
        )
      : file;

    if (!originalFile || !galleryFiles.has(originalFile)) return new Response(null, { status: 404 });

    const resolved = await realpath(path.join(root, originalFile));

    if (path.dirname(resolved) !== root) throw new Error('Project media must not escape its storage directory');

    let bytes = await readFile(resolved);
    let contentType = '';

    if (isThumb) {
      bytes = await sharp(bytes).resize(240).webp().toBuffer();
      contentType = 'image/webp';
    } else {
      const extension = path.extname(resolved).slice(1);
      contentType = `image/${extension === 'jpg' ? 'jpeg' : extension}`;
    }

    return new Response(new Uint8Array(bytes), {
      headers: {
        'Content-Type': contentType,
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
