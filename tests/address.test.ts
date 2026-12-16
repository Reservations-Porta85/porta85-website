import { describe, it, expect, vi } from 'vitest';
vi.mock('../src/lib/env', () => ({ ENV: {} }));
import { publicAddress, publicStreet, fuzz } from '../src/lib/data';
describe('publicAddress', () => {
  it('removes floor and flat, keeps street, number and postcode', () => {
    expect(publicAddress('Rua Morais Soares 12, 3º Esq, 1900-341 Lisboa, Portugal')).toBe('Rua Morais Soares 12, 1900-341 Lisboa');
    expect(publicAddress('Largo Casal Vistoso 2 2º Dto, 1900-128 Lisboa')).toBe('Largo Casal Vistoso 2, 1900-128 Lisboa');
    expect(publicAddress('Av. Almirante Reis, 45, R/C, Lisboa')).toBe('Av. Almirante Reis, 45, Lisboa');
    expect(publicAddress(null)).toBe(null);
  });
  it('website shows street and town only', () => {
    expect(publicStreet('Rua Morais Soares 12, 3º Esq, 1900-341 Lisboa, Portugal')).toBe('Rua Morais Soares, Lisboa');
    expect(publicStreet('Av. Almirante Reis, 45, R/C, Lisboa')).toBe('Av. Almirante Reis, Lisboa');
    expect(publicStreet('Largo Casal Vistoso 2 2º Dto, 1900-128 Lisboa')).toBe('Largo Casal Vistoso, Lisboa');
  });
  it('fuzz moves 60–120 m, always the same for a house', () => {
    const f = fuzz('abc'); const m = Math.hypot(f.dLat * 111320, f.dLng * 111320 * Math.cos((38.72 * Math.PI) / 180));
    expect(m).toBeGreaterThanOrEqual(59); expect(m).toBeLessThanOrEqual(121);
    expect(fuzz('abc')).toEqual(f);
  });
});
