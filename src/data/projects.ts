import { getCollection, type CollectionEntry } from 'astro:content';
import { listPath, otherLocale, type Locale } from './site';

export type Project = CollectionEntry<'projects'>;
export const projectPath = (project: Project) => `${listPath(project.data.lang)}${project.data.slug}/`;

export async function getProjects(lang?: Locale, publishedOnly = !import.meta.env.DEV) {
  const projects = await getCollection('projects');
  const ids = new Set<string>();
  const paths = new Set<string>();
  for (const project of projects) {
    const key = `${project.data.lang}/${project.data.projectId}`;
    const path = projectPath(project);
    if (ids.has(key) || paths.has(path)) throw new Error(`Duplicate project identity or route: ${key}`);
    if (!project.id.startsWith(`${project.data.lang}/`))
      throw new Error(`Project language/folder mismatch: ${project.id}`);
    ids.add(key);
    paths.add(path);
  }
  return projects
    .filter(({ data }) => (!lang || data.lang === lang) && (!publishedOnly || data.published))
    .sort((a, b) => a.data.order - b.data.order || a.data.title.localeCompare(b.data.title));
}

export async function getTranslation(project: Project) {
  return (await getProjects(otherLocale(project.data.lang), true)).find(
    ({ data }) => data.projectId === project.data.projectId
  );
}

export function projectMediaThumbUrl(src: string) {
  const thumb = src.replace(/\.(png|jpg|jpeg|webp)$/, '-thumb.webp');
  return import.meta.env.DEV ? `${thumb}/` : thumb;
}

export function projectMediaUrl(src: string) {
  // A trailing slash lets Astro's dev router handle media paths before Vite's static-file middleware.
  return import.meta.env.DEV ? `${src}/` : src;
}
