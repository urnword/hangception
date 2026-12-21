'use strict';

const assert = require('assert');
const { describeWord, cleanWord, isVowel } = require('../app/renderer/wordinfo.js');

let passed = 0;

function test(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

// 1. apple
test('apple: vowel start & end, double PP, repeated P', () => {
  const f = describeWord('apple');
  assert.strictEqual(f.isEmpty, false);
  assert.strictEqual(f.length, 5);
  assert.strictEqual(f.startsWith, 'A');
  assert.strictEqual(f.endsWith, 'E');
  assert.strictEqual(f.startsWithVowel, true);
  assert.strictEqual(f.endsWithVowel, true);
  assert.strictEqual(f.vowelCount, 2);
  assert.deepStrictEqual(f.vowels, ['A', 'E']);
  assert.deepStrictEqual(f.contains, ['A', 'E', 'L', 'P']);
  assert.strictEqual(f.hasDoubleLetters, true);
  assert.deepStrictEqual(f.doublePairs, ['PP']);
  assert.strictEqual(f.hasRepeatedLetters, true);
  assert.deepStrictEqual(f.repeatedLetters, ['P']);
});

// 2. cherry (ends in Y, double RR, Y is NOT a vowel)
test('cherry: ends in Y (not a vowel), double RR, 1 vowel', () => {
  const f = describeWord('cherry');
  assert.strictEqual(f.length, 6);
  assert.strictEqual(f.startsWith, 'C');
  assert.strictEqual(f.endsWith, 'Y');
  assert.strictEqual(f.startsWithVowel, false);
  assert.strictEqual(f.endsWithVowel, false);
  assert.strictEqual(f.vowelCount, 1);
  assert.deepStrictEqual(f.vowels, ['E']);
  assert.deepStrictEqual(f.contains, ['C', 'E', 'H', 'R', 'Y']);
  assert.strictEqual(f.hasDoubleLetters, true);
  assert.deepStrictEqual(f.doublePairs, ['RR']);
  assert.strictEqual(f.hasRepeatedLetters, true);
  assert.deepStrictEqual(f.repeatedLetters, ['R']);
});

// 3. banana (repeated letters A & N, NOT doubled)
test('banana: repeated but not doubled letters, 3 vowel occurrences', () => {
  const f = describeWord('banana');
  assert.strictEqual(f.length, 6);
  assert.strictEqual(f.startsWith, 'B');
  assert.strictEqual(f.endsWith, 'A');
  assert.strictEqual(f.startsWithVowel, false);
  assert.strictEqual(f.endsWithVowel, true);
  assert.strictEqual(f.vowelCount, 3);
  assert.deepStrictEqual(f.vowels, ['A']);
  assert.deepStrictEqual(f.contains, ['A', 'B', 'N']);
  assert.strictEqual(f.hasDoubleLetters, false);
  assert.deepStrictEqual(f.doublePairs, []);
  assert.strictEqual(f.hasRepeatedLetters, true);
  assert.deepStrictEqual(f.repeatedLetters, ['A', 'N']);
});

// 4. South Korea (multi-word country)
test('South Korea: multi-word country counts letters only', () => {
  const f = describeWord('South Korea');
  assert.strictEqual(f.letters, 'southkorea');
  assert.strictEqual(f.length, 10);
  assert.strictEqual(f.startsWith, 'S');
  assert.strictEqual(f.endsWith, 'A');
  assert.strictEqual(f.startsWithVowel, false);
  assert.strictEqual(f.endsWithVowel, true);
  assert.strictEqual(f.vowelCount, 5);
  assert.deepStrictEqual(f.vowels, ['A', 'E', 'O', 'U']);
  assert.deepStrictEqual(f.contains, ['A', 'E', 'H', 'K', 'O', 'R', 'S', 'T', 'U']);
  assert.strictEqual(f.hasDoubleLetters, false);
  assert.deepStrictEqual(f.doublePairs, []);
  assert.strictEqual(f.hasRepeatedLetters, true);
  assert.deepStrictEqual(f.repeatedLetters, ['O']);
});

// 5. italy (word ending in Y, starts with vowel)
test('italy: starts with vowel I, ends in Y (not a vowel)', () => {
  const f = describeWord('italy');
  assert.strictEqual(f.length, 5);
  assert.strictEqual(f.startsWith, 'I');
  assert.strictEqual(f.endsWith, 'Y');
  assert.strictEqual(f.startsWithVowel, true);
  assert.strictEqual(f.endsWithVowel, false);
  assert.strictEqual(f.vowelCount, 2);
  assert.deepStrictEqual(f.vowels, ['A', 'I']);
  assert.strictEqual(f.hasDoubleLetters, false);
  assert.strictEqual(f.hasRepeatedLetters, false);
});

// 6. empty string
test('empty string: returns empty state cleanly', () => {
  const f = describeWord('');
  assert.strictEqual(f.isEmpty, true);
  assert.strictEqual(f.length, 0);
  assert.strictEqual(f.startsWith, '');
  assert.strictEqual(f.endsWith, '');
  assert.strictEqual(f.startsWithVowel, false);
  assert.strictEqual(f.endsWithVowel, false);
  assert.strictEqual(f.vowelCount, 0);
  assert.deepStrictEqual(f.vowels, []);
  assert.deepStrictEqual(f.contains, []);
  assert.strictEqual(f.hasDoubleLetters, false);
  assert.deepStrictEqual(f.doublePairs, []);
  assert.strictEqual(f.hasRepeatedLetters, false);
  assert.deepStrictEqual(f.repeatedLetters, []);
});

// 7. whitespace and punctuation only
test('whitespace and punctuation only: treated as empty', () => {
  const f = describeWord('  --- 123 \t ');
  assert.strictEqual(f.isEmpty, true);
  assert.strictEqual(f.length, 0);
  assert.strictEqual(f.hasDoubleLetters, false);
  assert.strictEqual(f.hasRepeatedLetters, false);
});

// 8. lemon (all unique letters, no doubles, no repeats)
test('lemon: no repeated or doubled letters', () => {
  const f = describeWord('lemon');
  assert.strictEqual(f.length, 5);
  assert.strictEqual(f.startsWith, 'L');
  assert.strictEqual(f.endsWith, 'N');
  assert.strictEqual(f.startsWithVowel, false);
  assert.strictEqual(f.endsWithVowel, false);
  assert.strictEqual(f.vowelCount, 2);
  assert.deepStrictEqual(f.vowels, ['E', 'O']);
  assert.deepStrictEqual(f.contains, ['E', 'L', 'M', 'N', 'O']);
  assert.strictEqual(f.hasDoubleLetters, false);
  assert.strictEqual(f.hasRepeatedLetters, false);
});

// 9. mixed case and surrounding whitespace
test('mixed case and padding: "  OrAnGe\\r\\n " matches "orange"', () => {
  const f = describeWord('  OrAnGe\r\n ');
  assert.strictEqual(f.cleaned, 'orange');
  assert.strictEqual(f.length, 6);
  assert.strictEqual(f.startsWith, 'O');
  assert.strictEqual(f.endsWith, 'E');
  assert.strictEqual(f.startsWithVowel, true);
  assert.strictEqual(f.endsWithVowel, true);
  assert.strictEqual(f.vowelCount, 3);
  assert.deepStrictEqual(f.vowels, ['A', 'E', 'O']);
  assert.strictEqual(f.hasDoubleLetters, false);
  assert.strictEqual(f.hasRepeatedLetters, false);
});

// 10. rhythm (zero vowels, Y is not a vowel, H repeated)
test('rhythm: 0 vowels despite Y, H repeated', () => {
  const f = describeWord('rhythm');
  assert.strictEqual(f.length, 6);
  assert.strictEqual(f.vowelCount, 0);
  assert.deepStrictEqual(f.vowels, []);
  assert.strictEqual(f.startsWithVowel, false);
  assert.strictEqual(f.endsWithVowel, false);
  assert.strictEqual(f.hasDoubleLetters, false);
  assert.strictEqual(f.hasRepeatedLetters, true);
  assert.deepStrictEqual(f.repeatedLetters, ['H']);
});

// 11. yuzu (starts with Y -> not a vowel, ends with U -> vowel, U repeated)
test('yuzu: starts with Y (not vowel), ends with U (vowel)', () => {
  const f = describeWord('yuzu');
  assert.strictEqual(f.length, 4);
  assert.strictEqual(f.startsWith, 'Y');
  assert.strictEqual(f.endsWith, 'U');
  assert.strictEqual(f.startsWithVowel, false);
  assert.strictEqual(f.endsWithVowel, true);
  assert.strictEqual(f.vowelCount, 2);
  assert.deepStrictEqual(f.vowels, ['U']);
  assert.strictEqual(f.hasDoubleLetters, false);
  assert.strictEqual(f.hasRepeatedLetters, true);
  assert.deepStrictEqual(f.repeatedLetters, ['U']);
});

// 12. gooseberry (multiple double pairs: OO and RR)
test('gooseberry: multiple double letter pairs OO and RR', () => {
  const f = describeWord('gooseberry');
  assert.strictEqual(f.length, 10);
  assert.strictEqual(f.vowelCount, 4);
  assert.deepStrictEqual(f.vowels, ['E', 'O']);
  assert.strictEqual(f.hasDoubleLetters, true);
  assert.deepStrictEqual(f.doublePairs, ['OO', 'RR']);
  assert.strictEqual(f.hasRepeatedLetters, true);
  assert.deepStrictEqual(f.repeatedLetters, ['E', 'O', 'R']);
});

// 13. Timor-Leste (hyphenated country)
test('Timor-Leste: hyphenated entry counts letters only', () => {
  const f = describeWord('Timor-Leste');
  assert.strictEqual(f.letters, 'timorleste');
  assert.strictEqual(f.length, 10);
  assert.strictEqual(f.startsWith, 'T');
  assert.strictEqual(f.endsWith, 'E');
  assert.strictEqual(f.startsWithVowel, false);
  assert.strictEqual(f.endsWithVowel, true);
  assert.strictEqual(f.vowelCount, 4);
  assert.deepStrictEqual(f.vowels, ['E', 'I', 'O']);
  assert.strictEqual(f.hasDoubleLetters, false);
  assert.strictEqual(f.hasRepeatedLetters, true);
  assert.deepStrictEqual(f.repeatedLetters, ['E', 'T']);
});

// 14. co-op and red door (separator does not create phantom double letters)
test('co-op / red door: hyphen or space does not create phantom double letters', () => {
  const coop = describeWord('co-op');
  assert.strictEqual(coop.length, 4);
  assert.strictEqual(coop.hasDoubleLetters, false);
  assert.deepStrictEqual(coop.doublePairs, []);
  assert.strictEqual(coop.hasRepeatedLetters, true);
  assert.deepStrictEqual(coop.repeatedLetters, ['O']);

  const redDoor = describeWord('red  door');
  assert.strictEqual(redDoor.length, 7);
  assert.strictEqual(redDoor.hasDoubleLetters, true);
  assert.deepStrictEqual(redDoor.doublePairs, ['OO']);
  assert.strictEqual(redDoor.hasRepeatedLetters, true);
  assert.deepStrictEqual(redDoor.repeatedLetters, ['D', 'O', 'R']);
});

// 15. single letter vowel and consonant
test('single letter: "a" and "z"', () => {
  const a = describeWord('a');
  assert.strictEqual(a.length, 1);
  assert.strictEqual(a.startsWith, 'A');
  assert.strictEqual(a.endsWith, 'A');
  assert.strictEqual(a.startsWithVowel, true);
  assert.strictEqual(a.endsWithVowel, true);
  assert.strictEqual(a.vowelCount, 1);
  assert.deepStrictEqual(a.vowels, ['A']);
  assert.strictEqual(a.hasDoubleLetters, false);
  assert.strictEqual(a.hasRepeatedLetters, false);

  const z = describeWord('Z');
  assert.strictEqual(z.length, 1);
  assert.strictEqual(z.startsWith, 'Z');
  assert.strictEqual(z.endsWith, 'Z');
  assert.strictEqual(z.startsWithVowel, false);
  assert.strictEqual(z.endsWithVowel, false);
  assert.strictEqual(z.vowelCount, 0);
});

// 16. triple letter deduplication (e.g. "goddessss" -> DD, SS)
test('triple letters: deduplicates double pairs', () => {
  const f = describeWord('aaa');
  assert.strictEqual(f.length, 3);
  assert.strictEqual(f.vowelCount, 3);
  assert.deepStrictEqual(f.vowels, ['A']);
  assert.strictEqual(f.hasDoubleLetters, true);
  assert.deepStrictEqual(f.doublePairs, ['AA']);
  assert.strictEqual(f.hasRepeatedLetters, true);
  assert.deepStrictEqual(f.repeatedLetters, ['A']);
});

// 17. United Kingdom (multi-word country with repeated letters, no doubles)
test('United Kingdom: 13 letters, starts with vowel U, ends with M', () => {
  const f = describeWord('United Kingdom');
  assert.strictEqual(f.length, 13);
  assert.strictEqual(f.startsWith, 'U');
  assert.strictEqual(f.endsWith, 'M');
  assert.strictEqual(f.startsWithVowel, true);
  assert.strictEqual(f.endsWithVowel, false);
  assert.strictEqual(f.vowelCount, 5);
  assert.deepStrictEqual(f.vowels, ['E', 'I', 'O', 'U']);
  assert.strictEqual(f.hasDoubleLetters, false);
  assert.strictEqual(f.hasRepeatedLetters, true);
  assert.deepStrictEqual(f.repeatedLetters, ['D', 'I', 'N']);
});

// 18. direct helper checks: isVowel and cleanWord
test('isVowel & cleanWord mirror engine strictly', () => {
  assert.strictEqual(isVowel('a'), true);
  assert.strictEqual(isVowel('e'), true);
  assert.strictEqual(isVowel('i'), true);
  assert.strictEqual(isVowel('o'), true);
  assert.strictEqual(isVowel('u'), true);
  assert.strictEqual(isVowel('y'), false);
  assert.strictEqual(isVowel('A'), false); // expects lowercased char like C++
  assert.strictEqual(cleanWord('  \tHeLLo\r\n '), 'hello');
});

console.log(`\nAll ${passed} tests passed.`);
