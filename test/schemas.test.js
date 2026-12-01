'use strict';

const test = require('node:test');
const assert = require('node:assert');

const {
  SCHEMAS,
  schemaFor,
  PLAN,
  RANK,
  GLOSS,
  TRANSLATIONS,
  TRANSLATION,
} = require('../src/schemas.js');

/** Every required name must exist in properties, or a grammar fails to build. */
function assertRequiredNamesExist(schema, label) {
  assert.strictEqual(schema.type, 'object', `${label}: type should be 'object'`);
  assert.ok(Array.isArray(schema.required), `${label}: required should be an array`);
  assert.ok(schema.required.length > 0, `${label}: required should not be empty`);
  assert.ok(
    schema.properties && typeof schema.properties === 'object',
    `${label}: properties should be an object`
  );
  for (const name of schema.required) {
    assert.ok(
      Object.prototype.hasOwnProperty.call(schema.properties, name),
      `${label}: required "${name}" is not a key of properties`
    );
  }
}

test('schemaFor returns the exported schema for each task', () => {
  assert.strictEqual(schemaFor('plan'), PLAN);
  assert.strictEqual(schemaFor('rank'), RANK);
  assert.strictEqual(schemaFor('gloss'), GLOSS);
  assert.strictEqual(schemaFor('translate'), TRANSLATIONS);
  assert.strictEqual(schemaFor('translate.selection'), TRANSLATION);
});

test('schemaFor returns null for tasks without a schema', () => {
  assert.strictEqual(schemaFor('nope'), null);
  assert.strictEqual(schemaFor(undefined), null);
  assert.strictEqual(schemaFor(''), null);
});

test('every schema is an object with required names that exist in properties', () => {
  const tasks = Object.keys(SCHEMAS);
  assert.ok(tasks.length > 0, 'SCHEMAS should not be empty');
  for (const task of tasks) {
    assertRequiredNamesExist(SCHEMAS[task], `SCHEMAS.${task}`);
  }
});

test('the nested sources item schema names only properties it defines', () => {
  assertRequiredNamesExist(
    RANK.properties.sources.items,
    'RANK.properties.sources.items'
  );
});

test('RANK confidence is one of high, medium or low', () => {
  assert.deepStrictEqual(RANK.properties.confidence.enum, ['high', 'medium', 'low']);
});
