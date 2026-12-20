import { renderWithI18n } from '@javel/shared-i18n/testing';
import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';

import fr from '../i18n/fr.json';
import { installComboboxStubs } from '../testing.ts';
import { Combobox, MultiCombobox } from './combobox.tsx';

const OPTIONS = [
  { value: 'bedroom', label: 'Chambre' },
  { value: 'office', label: 'Bureau' },
  { value: 'entrance', label: 'Entrée' },
];

beforeAll(installComboboxStubs);

function Single() {
  const [value, setValue] = useState<string | null>(null);
  return (
    <label>
      Pièce
      <Combobox
        options={OPTIONS}
        value={value}
        onValueChange={setValue}
        placeholder="Choisir une pièce"
      />
    </label>
  );
}

function Multiple() {
  const [values, setValues] = useState<string[]>(['office']);
  return <MultiCombobox options={OPTIONS} values={values} onValuesChange={setValues} />;
}

describe('Combobox', () => {
  it('finds an option without its accents, then closes', async () => {
    renderWithI18n(<Single />, { resources: { common: fr } });
    expect(screen.getByText('Choisir une pièce')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('combobox'));
    await userEvent.keyboard('entree');
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Entrée']);
    await userEvent.click(screen.getByRole('option', { name: 'Entrée' }));

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByRole('combobox')).toHaveTextContent('Entrée');
  });

  it('says when nothing matches', async () => {
    renderWithI18n(<Single />, { resources: { common: fr } });

    await userEvent.click(screen.getByRole('combobox'));
    await userEvent.keyboard('zzz');

    expect(screen.getByText(fr.combobox.empty)).toBeInTheDocument();
  });
});

function Creating({ onCreate }: { onCreate: (label: string) => void }) {
  return (
    <MultiCombobox
      aria-label="Pièces"
      options={OPTIONS}
      values={[]}
      onValuesChange={() => undefined}
      creation={{ maxLength: 10, onCreate }}
    />
  );
}

describe('MultiCombobox', () => {
  it('offers to create what no option is named', async () => {
    const onCreate = vi.fn();
    renderWithI18n(<Creating onCreate={onCreate} />, { resources: { common: fr } });
    await userEvent.click(screen.getByRole('combobox', { name: 'Pièces' }));
    expect(screen.getAllByRole('option')).toHaveLength(OPTIONS.length);

    // A part of a name is not that name, whose case does not matter.
    await userEvent.keyboard('bureau');
    expect(screen.queryByRole('option', { name: /^Créer/u })).not.toBeInTheDocument();
    await userEvent.keyboard('{Backspace}');
    expect(screen.getByRole('option', { name: 'Bureau' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('option', { name: 'Créer « burea »' }));

    expect(onCreate).toHaveBeenCalledExactlyOnceWith('burea');
    expect(screen.getAllByRole('option')).toHaveLength(OPTIONS.length);
  });

  it('adds and removes options without closing', async () => {
    renderWithI18n(<Multiple />, { resources: { common: fr } });
    const trigger = screen.getByRole('combobox');

    await userEvent.click(trigger);
    await userEvent.click(screen.getByRole('option', { name: 'Chambre' }));
    await userEvent.click(screen.getByRole('option', { name: /Bureau/u }));

    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(trigger).toHaveTextContent('Chambre');
    expect(trigger).not.toHaveTextContent('Bureau');

    await userEvent.keyboard('entr');
    expect(screen.getAllByRole('option')).toHaveLength(1);
  });
});
