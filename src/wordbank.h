// wordbank.h  -- the game's dictionary: categories, words, tiers, and facts about each word.
// INDEX CONTRACT: a word is identified by its position (0 .. wordCount-1).
// Never re-sort the arrays. The order in the data file is the popularity order.
#ifndef WORDBANK_H
#define WORDBANK_H

#include "config.h"
#include <vector>

extern string wordNames[MAX_WORDS];   // the words of the loaded category
extern int    wordTiers[MAX_WORDS];   // 1 = most picked, 2 = familiar, 3 = niche
extern int    wordCount;              // how many words are loaded

// ---- categories ----
int    getCategoryCount();                 // how many categories exist
string getCategoryName(int category);      // "Fruits", "Countries", ...
int    findCategory(string name);          // "countries" -> 1, -1 if unknown
void   setProgramPath(string argv0);       // remember the exe folder (to find data/)
void   setDataDir(string path);            // override data/ directory ("" = default search)
bool   loadCategory(int category);         // false = file not found, built-in list loaded
int    countCategoryWords(int category);   // word count for a category without clobbering state
int    readCategoryWords(int category, string outNames[]); // copy words without clobbering state
string getLoadWarning();                   // problems from the last load ("" = none)

// ---- loading ----
void   loadDefaultWords();                 // built-in fallback list (20 fruits)
bool   loadWordFile(string path);          // read "name,tier" lines; false if missing/empty
string getNameFromLine(string line);       // "apple,1" -> "apple"
int    getTierFromLine(string line);       // "apple,1" -> 1   (0 if missing or not 1..3)
string cleanWord(string s);                // trim spaces/tabs/\r and make lowercase
bool   isValidWord(string name);           // not empty, letters a-z only
bool   isDuplicate(string name);           // already in the bank?

// ---- word facts (the AI depends on these) ----
bool   isVowel(char c);                    // a e i o u only (NOT y)
int    countVowels(string s);              // apple -> 2
bool   hasDoubleLetters(string s);         // same letter twice in a row (apple: pp)
bool   hasRepeatingLetters(string s);      // any letter 2+ times anywhere (banana)

// ---- dictionary and screen support ----
struct PoolHints {
    bool   valid;          // false when pool is empty
    int    minLength;
    int    maxLength;
    string fromStart;      // length = minLength; uppercase 'A'-'Z' if every word shares it, '_' else
    string fromEnd;        // length = minLength (left-to-right); uppercase 'A'-'Z' if shared, '_' else
    string alwaysLetters;  // sorted uppercase letters appearing in every pool word
    string neverLetters;   // sorted uppercase letters A-Z appearing in no pool word
};

const double LEAN_MIN_SHARE = 0.34;  // minimum share of surviving words to report a lean letter

struct LeanEntry {
    bool   hasLean;        // false -> null in JSON (below threshold, tie, or certain 1.0)
    char   letter;         // uppercase 'A'-'Z' when hasLean is true, '\0' otherwise
    double share;          // count(letter at pos) / poolSize when hasLean is true, 0.0 otherwise
};

int       getWordCount();
string    getName(int index);
void      getAlphabeticalOrder(int order[]);            // word indexes sorted a..z
string    buildWordPattern(int pool[], int poolSize);   // "k _ n _ _", or "?" if lengths differ
PoolHints computePoolHints(int pool[], int poolSize);   // display-only summary of remaining pool
std::vector<LeanEntry> computePoolLean(int pool[], int poolSize); // display-only positional lean
string    joinNames(int pool[], int poolSize);          // "kenya, ghana, chile"

#endif
