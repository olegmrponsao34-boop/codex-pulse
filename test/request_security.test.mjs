import assert from 'node:assert/strict';
import test from 'node:test';
import { isAllowedMutationOrigin, parseAllowedMutationOrigins } from '../src/request_security.mjs';

const allowed = parseAllowedMutationOrigins([
  'https://pulse.example.com/',
  'http://127.0.0.1:9876',
  'http://localhost:9876',
]);

test('нормализует и разрешает только точные HTTP origins', () => {
  assert.equal(isAllowedMutationOrigin('https://pulse.example.com', allowed), true);
  assert.equal(isAllowedMutationOrigin('http://127.0.0.1:9876', allowed), true);
  assert.equal(isAllowedMutationOrigin('http://localhost:9876/', allowed), true);
});

test('отклоняет отсутствующий и посторонний origin', () => {
  assert.equal(isAllowedMutationOrigin(undefined, allowed), false);
  assert.equal(isAllowedMutationOrigin('null', allowed), false);
  assert.equal(isAllowedMutationOrigin('https://evil.example', allowed), false);
  assert.equal(isAllowedMutationOrigin('http://localhost:8765', allowed), false);
  assert.equal(isAllowedMutationOrigin('ftp://localhost:9876', allowed), false);
});

test('не принимает credentials внутри origin', () => {
  assert.equal(isAllowedMutationOrigin('http://user:pass@localhost:9876', allowed), false);
});
