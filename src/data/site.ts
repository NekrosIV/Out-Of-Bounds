import { z } from 'astro/zod';
import fr from './editorial/fr.json';
import en from './editorial/en.json';
import contactData from './contact.json';

export const locales = ['fr', 'en'] as const;
export type Locale = (typeof locales)[number];
const text = z.string().min(1);
const section = z.object({ title: text, description: text });
const legal = z.object({
  title: text,
  description: text,
  notice: text,
  sections: z.array(z.object({ title: text, text })).min(1),
});
const editorialSchema = z.object({
  hero: z.object({ eyebrow: text, title: text, description: text, cta: text }),
  about: section.extend({ eyebrow: text }),
  approach: z.object({ title: text, items: z.array(section).length(3) }),
  projects: section.extend({ empty: text, viewAll: text, readMore: text }),
  contact: section.extend({ empty: text }),
  nav: z.object({ home: text, about: text, approach: text, projects: text, contact: text }),
  footer: z.object({ tagline: text, legal: text, privacy: text }),
  labels: z.object({
    draft: text,
    context: text,
    need: text,
    features: text,
    gallery: text,
    technology: text,
    challenges: text,
    back: text,
    otherProjects: text,
    noImages: text,
    skip: text,
    menu: text,
    navigation: text,
    language: text,
    preview: text,
    galleryOpen: text,
    galleryClose: text,
    galleryPrev: text,
    galleryNext: text,
    galleryImageOf: text,
  }),
  seo: section,
  legal,
  privacy: legal,
});
const editorial = { fr: editorialSchema.parse(fr), en: editorialSchema.parse(en) };
export const getEditorial = (lang: Locale) => editorial[lang];
export const otherLocale = (lang: Locale): Locale => (lang === 'fr' ? 'en' : 'fr');
export const listPath = (lang: Locale) => (lang === 'fr' ? '/fr/projets/' : '/en/projects/');
export const legalPath = (lang: Locale, kind: 'legal' | 'privacy') =>
  `/${lang}/${kind === 'legal' ? (lang === 'fr' ? 'mentions-legales' : 'legal-notice') : lang === 'fr' ? 'confidentialite' : 'privacy'}/`;
export const contact = z
  .object({
    email: z.union([z.literal(''), z.email()]),
    socials: z.array(
      z.object({ label: text, url: z.url().refine((url) => url.startsWith('https://'), 'HTTPS required') })
    ),
  })
  .parse(contactData);
