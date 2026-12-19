import { testProject } from '@javel/portfolio-utils/testing';
import commonFr from '@javel/shared-ui/i18n/fr.json';
import { screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { setupServer } from 'msw/node';

import fr from '../i18n/fr.json';
import { renderAdminPage } from '../testing.tsx';
import { AdminProjectsPage } from './admin-projects-page.tsx';
import { EditProjectPage, NewProjectPage } from './project-form-page.tsx';

const server = setupServer();
const { fields } = fr.projects;

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

const save = () => userEvent.click(screen.getByRole('button', { name: fr.actions.save }));

describe('AdminProjectsPage', () => {
  it('links to the forms', async () => {
    renderAdminPage(<AdminProjectsPage />, server, { projects: [testProject()] });

    expect(await screen.findByRole('link', { name: 'Modifier Analytical Engine' })).toHaveAttribute(
      'href',
      '/admin/projects/project-1',
    );
    expect(screen.getByRole('link', { name: fr.actions.add })).toHaveAttribute(
      'href',
      '/admin/projects/new',
    );
  });

  it('deletes a project once confirmed', async () => {
    const { projects } = renderAdminPage(<AdminProjectsPage />, server, {
      projects: [testProject()],
    });

    await userEvent.click(
      await screen.findByRole('button', { name: 'Supprimer Analytical Engine' }),
    );
    const dialog = screen.getByRole('alertdialog');
    expect(projects).toHaveLength(1);
    await userEvent.click(within(dialog).getByRole('button', { name: fr.delete.confirm }));

    expect(await screen.findByText(fr.projects.empty)).toBeInTheDocument();
    expect(await screen.findByText(fr.delete.deleted)).toBeInTheDocument();
    expect(projects).toEqual([]);
  });
});

describe('NewProjectPage', () => {
  it('points out what is missing instead of saving', async () => {
    const { adminCalls } = renderAdminPage(<NewProjectPage />, server);
    await screen.findByRole('heading', { level: 1, name: fr.projects.new });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    await save();

    expect(await screen.findByText(fr.form.invalid)).toBeInTheDocument();
    expect(screen.getByLabelText(fields.name)).toBeInvalid();
    // The links are optional.
    expect(screen.getByLabelText(fields.websiteUrl)).toBeValid();
    expect(adminCalls).toEqual([]);
  });

  it('uploads the image and creates the project', async () => {
    const { projects, router } = renderAdminPage(<NewProjectPage />, server);

    await userEvent.type(await screen.findByLabelText(fields.name), 'Loom');
    await userEvent.type(screen.getByLabelText(fields.slug), 'loom');
    await userEvent.type(screen.getByLabelText(fields.shortDescriptionFr), 'Un métier.');
    await userEvent.type(screen.getByLabelText(fields.shortDescriptionEn), 'A loom.');
    await userEvent.type(screen.getByLabelText(fields.descriptionFr), 'Il tisse.');
    await userEvent.type(screen.getByLabelText(fields.descriptionEn), 'It weaves.');
    await userEvent.type(screen.getByLabelText(fields.illustrationAlt), 'A loom at work');
    await userEvent.type(screen.getByLabelText(fields.deployedOn), '2025-05-01');
    await userEvent.upload(
      screen.getByLabelText(fields.image),
      new File(['pixels'], 'loom.webp', { type: 'image/webp' }),
    );
    expect(await screen.findByRole('img', { name: commonFr.imagePicker.preview })).toHaveAttribute(
      'src',
      '/api/portfolio/images/image-mock-1',
    );
    await save();

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/admin/projects');
    });
    expect(projects).toEqual([
      expect.objectContaining({
        slug: 'loom',
        imageId: 'image-mock-1',
        shortDescription: { fr: 'Un métier.', en: 'A loom.' },
        deployedOn: '2025-05-01',
        websiteUrl: null,
      }),
    ]);
  });

  it('refuses files that are not images, without sending them', async () => {
    const { adminCalls } = renderAdminPage(<NewProjectPage />, server);

    await userEvent.upload(
      await screen.findByLabelText(fields.image),
      new File(['text'], 'notes.txt', { type: 'text/plain' }),
      { applyAccept: false },
    );

    expect(await screen.findByText(commonFr.imagePicker.invalidType)).toBeInTheDocument();
    expect(adminCalls).toEqual([]);
  });
});

describe('EditProjectPage', () => {
  it('starts from the project and saves the changes', async () => {
    const { projects, router } = renderAdminPage(<EditProjectPage id="project-1" />, server, {
      projects: [testProject()],
    });

    const name = await screen.findByLabelText(fields.name);
    expect(name).toHaveValue('Analytical Engine');
    expect(screen.getByLabelText(fields.deployedOn)).toHaveValue('2024-03-01');
    await userEvent.clear(name);
    await userEvent.type(name, 'Difference Engine');
    await userEvent.click(screen.getByLabelText(fields.isFavorite));
    await save();

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/admin/projects');
    });
    expect(projects).toEqual([testProject({ name: 'Difference Engine', isFavorite: true })]);
  });
});

describe('the address of a project', () => {
  it('cannot be the one of another project', async () => {
    const { projects } = renderAdminPage(<NewProjectPage />, server, {
      projects: [testProject()],
    });
    const typed = testProject({ slug: 'engine' });

    await userEvent.type(await screen.findByLabelText(fields.name), typed.name);
    await userEvent.type(screen.getByLabelText(fields.slug), typed.slug);
    for (const label of [
      fields.shortDescriptionFr,
      fields.shortDescriptionEn,
      fields.descriptionFr,
      fields.descriptionEn,
      fields.illustrationAlt,
    ]) {
      // oxlint-disable-next-line no-await-in-loop -- a user fills in one field at a time.
      await userEvent.type(screen.getByLabelText(label), 'x');
    }
    await userEvent.type(screen.getByLabelText(fields.deployedOn), typed.deployedOn);
    await userEvent.upload(
      screen.getByLabelText(fields.image),
      new File(['pixels'], 'engine.png', { type: 'image/png' }),
    );
    await screen.findByRole('img', { name: commonFr.imagePicker.preview });
    await save();

    expect(await screen.findByText(fr.form.errors.slugTaken)).toBeInTheDocument();
    expect(projects).toHaveLength(1);

    await userEvent.type(screen.getByLabelText(fields.slug), '-2');
    expect(screen.queryByText(fr.form.errors.slugTaken)).not.toBeInTheDocument();
  });
});
