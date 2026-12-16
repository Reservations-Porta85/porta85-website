import { describe, it, expect, vi } from 'vitest';
vi.mock('../src/lib/env', () => ({ ENV: {} }));
import { publicAddress } from '../src/lib/data';
describe('publicAddress', () => {
  it('removes floor and flat, keeps street, number and postcode', () => {
    expect(publicAddress('Rua Morais Soares 12, 3º Esq, 1900-341 Lisboa, Portugal')).toBe('Rua Morais Soares 12, 1900-341 Lisboa');
    expect(publicAddress('Largo Casal Vistoso 2 2º Dto, 1900-128 Lisboa')).toBe('Largo Casal Vistoso 2, 1900-128 Lisboa');
    expect(publicAddress('Av. Almirante Reis, 45, R/C, Lisboa')).toBe('Av. Almirante Reis, 45, Lisboa');
    expect(publicAddress(null)).toBe(null);
  });
});
