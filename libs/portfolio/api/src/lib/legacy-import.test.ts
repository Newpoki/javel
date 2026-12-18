import { richText } from '@javel/portfolio-utils/testing';

import { createInMemoryImageStorage } from './image-storage.ts';
import { createInMemoryPortfolioRepository } from './in-memory-repository.ts';
import { importLegacy } from './legacy-import.ts';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);

const legacyProject = {
  id: 'a',
  slug: 'engine',
  name: 'Analytical Engine',
  shortDesc_fr: 'Une machine.',
  shortDesc_en: 'A machine.',
  description_fr: 'Elle calcule.',
  description_en: 'It computes.',
  illustration: 'https://blob.example.com/engine.png',
  illustrationAlt: 'The engine',
  // Midnight in Paris, in summer.
  deployedAt: '2024-06-30T22:00:00.000Z',
  githubUrl: '',
  websiteUrl: 'https://engine.example.com',
  isFavorite: true,
  bundler: 'VITE',
  framework: 'REACT',
  userInterface: 'SHADCN',
  stateManagement: 'NONE',
};

const legacyExperience = {
  id: 'b',
  title: 'Babbage & Co',
  place: { city: 'London', country: 'UK' },
  startedAt: '2020-01-05T23:00:00.000Z',
  endedAt: null,
  content_fr: JSON.stringify(richText('Des cartes.')),
  content_en: JSON.stringify({
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'Cards',
            marks: [{ type: 'link', attrs: { href: 'https://example.com', target: '_blank' } }],
          },
        ],
      },
    ],
  }),
  hidden: null,
};

/** Runs the import against a previous portfolio made of `projects` and `experiences`. */
function setup(projects: object[], experiences: object[]) {
  vi.stubGlobal('fetch', async (url: URL) => {
    switch (url.pathname) {
      case '/api/projects':
        return Response.json(projects);
      case '/api/experiencies':
        return Response.json(experiences);
      case '/engine.png':
        return new Response(PNG);
      default:
        return new Response('<svg/>');
    }
  });
  const repository = createInMemoryPortfolioRepository();
  const images = createInMemoryImageStorage();
  const lines: string[] = [];
  const run = () =>
    importLegacy({
      url: 'http://localhost:3000',
      repository,
      images,
      log: (line) => lines.push(line),
    });
  return { repository, images, lines, run };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('importLegacy', () => {
  it('converts projects, downloading their image', async () => {
    const { repository, images, run } = setup([legacyProject], []);

    expect(await run()).toBe(0);

    const project = await repository.getProject({ slug: 'engine' });
    expect(project).toMatchObject({
      name: 'Analytical Engine',
      shortDescription: { fr: 'Une machine.', en: 'A machine.' },
      deployedOn: '2024-07-01',
      githubUrl: null,
      websiteUrl: 'https://engine.example.com',
      isFavorite: true,
    });
    expect([...images.files]).toEqual([[`${project?.imageId ?? ''}.png`, PNG]]);
  });

  it('converts experiences and their rich texts', async () => {
    const { repository, run } = setup([], [legacyExperience]);

    expect(await run()).toBe(0);

    const [experience] = await repository.listExperiences();
    expect(experience).toMatchObject({
      company: 'Babbage & Co',
      city: 'London',
      startedOn: '2020-01-06',
      endedOn: null,
    });
    expect(experience?.content.fr).toEqual(richText('Des cartes.'));
    expect(experience?.content.en.content?.[0]?.content?.[0]?.marks).toEqual([
      { type: 'link', attrs: { href: 'https://example.com' } },
    ]);
  });

  it('imports nothing twice', async () => {
    const { repository, images, lines, run } = setup([legacyProject], [legacyExperience]);

    await run();
    await run();

    expect(await repository.listProjects()).toHaveLength(1);
    expect(await repository.listExperiences()).toHaveLength(1);
    expect(images.files.size).toBe(1);
    expect(lines).toContain('= Babbage & Co is already there');
  });

  it('reports what it refuses and what was hidden, and goes on', async () => {
    const { repository, images, lines, run } = setup(
      [
        { ...legacyProject, illustration: '/drawing.svg' },
        { ...legacyProject, slug: 'loom' },
      ],
      [{ ...legacyExperience, hidden: true }],
    );

    expect(await run()).toBe(1);

    expect((await repository.listProjects()).map(({ slug }) => slug)).toEqual(['loom']);
    expect(images.files.size).toBe(1);
    expect(lines.join('\n')).toContain('x Analytical Engine: its image is neither PNG');
    expect(lines.join('\n')).toContain('! Babbage & Co was marked as hidden');
  });
});
