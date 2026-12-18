import test from 'node:test';
import assert from 'node:assert/strict';
import { codeValide, pseudoValide, salleComplete } from '../src/regles.js';

test('pseudo de 2 à 20 caractères', () => {
  assert.equal(pseudoValide(' Camille '), true);
  assert.equal(pseudoValide('A'), false);
  assert.equal(pseudoValide('a'.repeat(21)), false);
  assert.equal(pseudoValide('a\nb'), false);
});
test('code de quatre lettres majuscules', () => {
  assert.equal(codeValide('ABCD'), true);
  for (const code of ['abcD', 'ABC', 'AB12', 'ABCDE']) assert.equal(codeValide(code), false);
});
test('validation uniquement si les équipes sont complètes et prêtes', () => {
  const a = { team: 'A', ready: true };
  const b = { team: 'B', ready: true };
  assert.equal(salleComplete([a, b], 1), true);
  assert.equal(salleComplete([a, a], 1), false);
  assert.equal(salleComplete([a, { ...b, ready: false }], 1), false);
  assert.equal(salleComplete([a, b], 2), false);
});
