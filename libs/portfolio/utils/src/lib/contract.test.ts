import { testExperience, testProject } from '../testing.ts';
import { experienceInputSchema, projectInputSchema } from './contract.ts';

describe('project contract', () => {
  it('turns links left empty into none', () => {
    const input = projectInputSchema.parse({ ...testProject(), githubUrl: '', websiteUrl: '' });

    expect(input).toMatchObject({ githubUrl: null, websiteUrl: null });
  });

  it('rejects slugs and links that cannot make an address', () => {
    for (const slug of ['', 'My App', 'my--app', '-app', 'app/1']) {
      expect(projectInputSchema.safeParse({ ...testProject(), slug }).success).toBe(false);
    }
    for (const websiteUrl of ['example', 'javascript:alert(1)', 'ftp://example.com']) {
      expect(projectInputSchema.safeParse({ ...testProject(), websiteUrl }).success).toBe(false);
    }
  });

  it('requires every text in both languages', () => {
    const description = { fr: 'Oui', en: ' ' };

    expect(projectInputSchema.safeParse({ ...testProject(), description }).success).toBe(false);
  });
});

describe('experience contract', () => {
  it('has no end date for the current job', () => {
    expect(experienceInputSchema.parse({ ...testExperience(), endedOn: '' }).endedOn).toBeNull();
  });

  it('rejects a job ending before it started', () => {
    const experience = testExperience({ startedOn: '2024-01-02', endedOn: '2024-01-01' });

    expect(experienceInputSchema.safeParse(experience).error?.issues[0]?.path).toEqual(['endedOn']);
  });
});
