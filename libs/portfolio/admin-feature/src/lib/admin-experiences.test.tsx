import { richText, testExperience } from '@javel/portfolio-utils/testing';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { setupServer } from 'msw/node';

import fr from '../i18n/fr.json';
import { renderAdminPage } from '../testing.tsx';
import { AdminExperiencesPage } from './admin-experiences-page.tsx';
import { EditExperiencePage, NewExperiencePage } from './experience-form-page.tsx';

const server = setupServer();
const { fields } = fr.experiences;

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
const editorOf = (name: string) => screen.findByRole('textbox', { name });

/** Pastes into an editor: jsdom does not let ProseMirror follow what is typed. */
async function paste(name: string, text: string) {
  const editor = await editorOf(name);
  fireEvent.paste(editor, {
    clipboardData: { getData: (type: string) => (type === 'text/plain' ? text : ''), files: [] },
  });
}

describe('AdminExperiencesPage', () => {
  it('lists the experiences, and deletes one once confirmed', async () => {
    const { experiences } = renderAdminPage(<AdminExperiencesPage />, server, {
      experiences: [testExperience({ endedOn: null })],
    });

    expect(await screen.findByText(`6 janvier 2020 – ${fr.experiences.today}`)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Modifier Babbage & Co' })).toHaveAttribute(
      'href',
      '/admin/experiences/experience-1',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer Babbage & Co' }));
    await userEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: fr.delete.confirm }),
    );

    expect(await screen.findByText(fr.experiences.empty)).toBeInTheDocument();
    expect(experiences).toEqual([]);
  });
});

describe('NewExperiencePage', () => {
  it('creates an experience, still going on without an end date', async () => {
    const { experiences, router } = renderAdminPage(<NewExperiencePage />, server);

    await userEvent.type(await screen.findByLabelText(fields.company), 'Loom Ltd');
    await userEvent.type(screen.getByLabelText(fields.city), 'Lyon');
    await userEvent.type(screen.getByLabelText(fields.country), 'France');
    await userEvent.type(screen.getByLabelText(fields.startedOn), '2023-09-01');
    await paste(fields.contentFr, 'Des métiers.');
    await paste(fields.contentEn, 'Looms.');
    await save();

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/admin/experiences');
    });
    expect(experiences).toEqual([
      expect.objectContaining({
        company: 'Loom Ltd',
        endedOn: null,
        content: { fr: richText('Des métiers.'), en: richText('Looms.') },
      }),
    ]);
  });

  it('refuses empty texts', async () => {
    const { adminCalls } = renderAdminPage(<NewExperiencePage />, server);
    await editorOf(fields.contentFr);

    await save();

    expect(await screen.findByText(fr.form.invalid)).toBeInTheDocument();
    expect(await editorOf(fields.contentFr)).toBeInvalid();
    expect(adminCalls).toEqual([]);
  });
});

describe('EditExperiencePage', () => {
  it('keeps the end date of the experience, and refuses one before its start', async () => {
    const { adminCalls } = renderAdminPage(<EditExperiencePage id="experience-1" />, server, {
      experiences: [testExperience()],
    });
    const endedOn = await screen.findByLabelText(fields.endedOn);
    expect(endedOn).toHaveValue('2023-06-30');
    const before = adminCalls.length;

    await userEvent.clear(endedOn);
    await userEvent.type(endedOn, '2019-01-01');
    await save();

    expect(await screen.findByText(fr.form.errors.endBeforeStart)).toBeInTheDocument();
    expect(adminCalls).toHaveLength(before);
  });

  it('previews the text and saves what changed', async () => {
    const { experiences, router } = renderAdminPage(
      <EditExperiencePage id="experience-1" />,
      server,
      { experiences: [testExperience()] },
    );
    await editorOf(fields.contentFr);

    const [bulletList] = screen.getAllByRole('button', { name: fr.editor.bulletList });
    const [preview] = screen.getAllByRole('button', { name: fr.editor.preview });
    if (bulletList === undefined || preview === undefined) {
      throw new Error('The editor has no toolbar');
    }
    await userEvent.click(bulletList);
    expect(bulletList).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(preview);
    expect(screen.queryByRole('textbox', { name: fields.contentFr })).not.toBeInTheDocument();
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toContain(
      'Des cartes perforées.',
    );
    await save();

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/admin/experiences');
    });
    expect(experiences[0]?.content.fr.content?.[0]?.type).toBe('bulletList');
    expect(experiences[0]?.content.en).toEqual(richText('Punched cards.'));
  });

  it('only links to safe addresses', async () => {
    renderAdminPage(<EditExperiencePage id="experience-1" />, server, {
      experiences: [testExperience()],
    });
    await editorOf(fields.contentFr);

    const [link] = screen.getAllByRole('button', { name: fr.editor.link });
    if (link === undefined) {
      throw new Error('The editor has no link button');
    }
    await userEvent.click(link);
    await userEvent.type(screen.getByLabelText(fr.editor.linkAddress), 'javascript:alert(1)');
    await userEvent.click(screen.getByRole('button', { name: fr.editor.linkApply }));

    expect(await screen.findByText(fr.editor.linkInvalid)).toBeInTheDocument();
  });
});
