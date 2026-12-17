import { describe, it, expect } from 'vitest';
import { ptTitle } from '../src/lib/i18n';
describe('ptTitle', () => {
  const cases: [string, string][] = [
    ['Double bedroom with private bathroom and balcony in a 3-bedroom apartment in Martim Moniz', 'Quarto duplo com casa de banho privada e varanda num apartamento com 3 quartos em Martim Moniz'],
    ['Room in a shared 7-bedroom apartment for rent in Lisbon, professionals welcome, students welcome', 'Quarto num apartamento partilhado com 7 quartos em Lisboa'],
    ['Room in a shared 6-bedroom apartment for rent in Lisbon, professionals only', 'Quarto num apartamento partilhado com 6 quartos em Lisboa'],
    ['Single bedroom in Lumiar close to ULHT', 'Quarto individual em Lumiar perto de ULHT'],
    ['Luminous double bedroom in Areeiro', 'Quarto duplo luminoso em Areeiro'],
    ['Comfortable Room on Avenida da Igreja', 'Quarto confortável na Avenida da Igreja'],
    ['Confortable Sunny Room with Balcony on Avenida da Igreja', 'Quarto confortável e soalheiro com varanda na Avenida da Igreja'],
    ['Luminous studio with balcony in Olaias', 'Estúdio luminoso com varanda em Olaias'],
    ['Cozy single interior bedroom with private bathroom in Marquês de Pombal', 'Quarto individual interior acolhedor com casa de banho privada em Marquês de Pombal'],
  ];
  for (const [en, pt] of cases) it(en, () => expect(ptTitle(en)).toBe(pt));
});
