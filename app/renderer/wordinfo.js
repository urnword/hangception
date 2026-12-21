'use strict';

/**
 * Pure word-fact helper mirroring the C++ engine's exact definitions.
 *
 * Mirrors:
 * - src/wordbank.cpp: cleanWord(), isValidWord(), isVowel(), countVowels(),
 *                     hasDoubleLetters(), hasRepeatingLetters()
 * - src/ai.cpp:       makeWord(), evaluate() (LEN_GE, LEN_EQ, STARTS_VOWEL,
 *                     ENDS_VOWEL, VOWELS_GE, DOUBLE, REPEAT, CONTAINS, INITIAL_IN)
 *
 * Engine rules copied here:
 * - Normalization & case (cleanWord): trims ASCII ' ', '\t', '\r', '\n' at both ends
 *   and folds ASCII 'A'-'Z' to 'a'-'z'. No Unicode accent folding.
 * - Valid characters & length (isValidWord / makeWord): the engine only loads words
 *   made exclusively of ASCII 'a'-'z' (multi-word and hyphenated lines are rejected at
 *   load time) and uses name.length(). For arbitrary typed input, we extract ASCII
 *   'a'-'z' letters for length, start/end, vowels, contains, and repeated letters.
 * - Vowels (isVowel / countVowels): strictly a, e, i, o, u (Y is NOT a vowel).
 *   countVowels counts every occurrence of a vowel (e.g. "banana" -> 3).
 * - Double letters (hasDoubleLetters): same letter twice in a row (back-to-back).
 *   Checked on adjacent identical ASCII 'a'-'z' characters in the cleaned string so
 *   spaces/hyphens neither self-match nor bridge separate words.
 * - Repeated letters (hasRepeatingLetters): any ASCII letter 'a'-'z' appearing 2+
 *   times anywhere in the word (independent of double letters; non-a-z ignored).
 */
(function (root) {
  function isSpaceChar(ch) {
    return ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n';
  }

  function isAsciiLower(ch) {
    const code = ch.charCodeAt(0);
    return code >= 97 && code <= 122; // 'a'..'z'
  }

  // Exact mirror of cleanWord() in src/wordbank.cpp
  function cleanWord(input) {
    const s = typeof input === 'string' ? input : '';
    let start = 0;
    let end = s.length - 1;
    while (start <= end && isSpaceChar(s[start])) start += 1;
    while (end >= start && isSpaceChar(s[end])) end -= 1;

    let out = '';
    for (let i = start; i <= end; i += 1) {
      const code = s.charCodeAt(i);
      if (code >= 65 && code <= 90) {
        out += String.fromCharCode(code + 32);
      } else {
        out += s[i];
      }
    }
    return out;
  }

  // Exact mirror of isVowel() in src/wordbank.cpp: a, e, i, o, u only (NOT y)
  function isVowel(ch) {
    return ch === 'a' || ch === 'e' || ch === 'i' || ch === 'o' || ch === 'u';
  }

  function describeWord(word) {
    const raw = typeof word === 'string' ? word : '';
    const cleaned = cleanWord(raw);

    let letters = '';
    for (let i = 0; i < cleaned.length; i += 1) {
      if (isAsciiLower(cleaned[i])) {
        letters += cleaned[i];
      }
    }

    if (letters.length === 0) {
      return {
        raw,
        cleaned,
        letters: '',
        isEmpty: true,
        length: 0,
        startsWith: '',
        endsWith: '',
        startsWithVowel: false,
        endsWithVowel: false,
        vowelCount: 0,
        vowels: [],
        contains: [],
        hasDoubleLetters: false,
        doublePairs: [],
        hasRepeatedLetters: false,
        repeatedLetters: [],
      };
    }

    const first = letters[0];
    const last = letters[letters.length - 1];

    // Mirror countVowels(), CONTAINS, and hasRepeatingLetters() in src/wordbank.cpp & src/ai.cpp
    const counts = new Array(26).fill(0);
    let vowelCount = 0;
    const vowelSeen = Object.create(null);

    for (let i = 0; i < letters.length; i += 1) {
      const ch = letters[i];
      const idx = ch.charCodeAt(0) - 97;
      counts[idx] += 1;
      if (isVowel(ch)) {
        vowelCount += 1;
        vowelSeen[ch] = true;
      }
    }

    const vowels = [];
    const vowelOrder = ['a', 'e', 'i', 'o', 'u'];
    for (let i = 0; i < vowelOrder.length; i += 1) {
      if (vowelSeen[vowelOrder[i]]) {
        vowels.push(vowelOrder[i].toUpperCase());
      }
    }

    const contains = [];
    const repeatedLetters = [];
    for (let c = 0; c < 26; c += 1) {
      if (counts[c] > 0) {
        const upper = String.fromCharCode(65 + c);
        contains.push(upper);
        if (counts[c] > 1) {
          repeatedLetters.push(upper);
        }
      }
    }

    // Mirror hasDoubleLetters() in src/wordbank.cpp (back-to-back identical letters)
    const doublePairs = [];
    const doubleSeen = Object.create(null);
    for (let i = 0; i + 1 < cleaned.length; i += 1) {
      const ch = cleaned[i];
      if (isAsciiLower(ch) && ch === cleaned[i + 1]) {
        const pair = (ch + ch).toUpperCase();
        if (!doubleSeen[pair]) {
          doubleSeen[pair] = true;
          doublePairs.push(pair);
        }
      }
    }

    return {
      raw,
      cleaned,
      letters,
      isEmpty: false,
      length: letters.length,
      startsWith: first.toUpperCase(),
      endsWith: last.toUpperCase(),
      startsWithVowel: isVowel(first),
      endsWithVowel: isVowel(last),
      vowelCount,
      vowels,
      contains,
      hasDoubleLetters: doublePairs.length > 0,
      doublePairs,
      hasRepeatedLetters: repeatedLetters.length > 0,
      repeatedLetters,
    };
  }

  const api = {
    cleanWord,
    isVowel,
    describeWord,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root && typeof root === 'object') {
    root.WordInfo = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
