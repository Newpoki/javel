import type { Experience, Project } from './lib/contract.ts';
import type { RichTextDocument } from './lib/rich-text.ts';

/** A rich text made of one paragraph, for tests. */
export function richText(text: string): RichTextDocument {
  return { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] };
}

/** A project for tests. */
export function testProject(overrides: Partial<Project> = {}): Project {
  return {
    id: 'project-1',
    slug: 'engine',
    name: 'Analytical Engine',
    shortDescription: { fr: 'Une machine à calculer.', en: 'A calculating machine.' },
    description: { fr: 'Calcule les nombres de Bernoulli.', en: 'Computes Bernoulli numbers.' },
    imageId: 'image-1',
    illustrationAlt: 'Screenshot of the engine',
    deployedOn: '2024-03-01',
    githubUrl: 'https://github.com/ada/engine',
    websiteUrl: null,
    isFavorite: false,
    bundler: 'VITE',
    framework: 'TANSTACK_START',
    userInterface: 'SHADCN',
    stateManagement: 'JOTAI',
    ...overrides,
  };
}

/** An experience for tests. */
export function testExperience(overrides: Partial<Experience> = {}): Experience {
  return {
    id: 'experience-1',
    company: 'Babbage & Co',
    city: 'London',
    country: 'GB',
    startedOn: '2020-01-06',
    endedOn: '2023-06-30',
    content: { fr: richText('Des cartes perforées.'), en: richText('Punched cards.') },
    ...overrides,
  };
}
