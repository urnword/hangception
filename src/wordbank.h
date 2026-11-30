// wordbank.h  (owner: Member 2 - Word Bank)
// The game's dictionary: the words, their popularity tiers, and facts about each word.
// INDEX CONTRACT: a word is identified by its position (0 .. wordCount-1).
// Never re-sort the arrays. The order in data/words.txt is final.
#ifndef WORDBANK_H
#define WORDBANK_H

#include "config.h"

extern string wordNames[MAX_WORDS];   // the whole bank
extern int    wordTiers[MAX_WORDS];   // 1 = common, 2 = familiar, 3 = rare
extern int    wordCount;              // how many words are loaded

// ---- loading ----
void   loadDefaultWords();                 // P1  built-in word list (provided as starter data)
bool   loadWordFile(string path);          // P3  read "name,tier" lines; false if missing/empty
string getNameFromLine(string line);       // P3  "apple,1" -> "apple"
int    getTierFromLine(string line);       // P3  "apple,1" -> 1   (0 if missing or not 1..3)
string cleanWord(string s);                // P3  trim spaces/tabs/\r and make lowercase
bool   isValidWord(string name);           // P3  not empty, letters only
bool   isDuplicate(string name);           // P3  already in the bank?

// ---- word facts (the AI depends on these) ----
bool   isVowel(char c);                    // P1  a e i o u only (NOT y)
int    countVowels(string s);              // P1  apple -> 2
bool   hasDoubleLetters(string s);         // P1  same letter twice in a row (apple: pp)
bool   hasRepeatingLetters(string s);      // P1  any letter 2+ times anywhere (banana)

// ---- dictionary viewer support ----
int    getWordCount();                     // P1
string getName(int index);                 // P1

#endif
