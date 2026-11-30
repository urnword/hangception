// wordbank.cpp  (owner: Member 2 - Word Bank)
// Fill in every function marked TODO. Keep the signatures from wordbank.h unchanged.
#include "wordbank.h"
// #include <fstream>   // you will need this for loadWordFile (P3)

string wordNames[MAX_WORDS];
int    wordTiers[MAX_WORDS];
int    wordCount = 0;

// ---------------------------------------------------------------- loading

// PROVIDED as starter data. Keep this ORDER (earlier = more popular inside each tier).
// The category is a placeholder, the team can swap in another word list later.
void loadDefaultWords() {
    string names[20] = {
        "apple", "banana", "orange", "strawberry", "grape", "mango", "watermelon", "pineapple",
        "lemon", "cherry", "peach", "blueberry", "pear", "coconut", "kiwi", "plum",
        "papaya", "lychee", "guava", "apricot"
    };
    int tiers[20] = { 1,1,1,1,1,1,1,1, 2,2,2,2,2,2,2,2, 3,3,3,3 };

    wordCount = 20;
    for (int i = 0; i < wordCount; i++) {
        wordNames[i] = names[i];
        wordTiers[i] = tiers[i];
    }
}

// TODO (P3): open the file, read each line, fill the arrays.
// Steps: open file -> if it will not open, return false
//        for each line: name = cleanWord(getNameFromLine(line)), tier = getTierFromLine(line)
//        skip the line if !isValidWord(name) or tier == 0 or isDuplicate(name)
//        otherwise store at index wordCount, then wordCount++
//        stop at MAX_WORDS. Return true only if wordCount > 0.
bool loadWordFile(string path) {
    return false;
}

// TODO (P3): "apple,1" -> "apple". If there is no comma, return the whole line. Hint: line.find(',')
string getNameFromLine(string line) {
    return "";
}

// TODO (P3): "apple,1" -> 1. Return 0 if the comma or tier is missing, or the tier is not 1, 2 or 3.
int getTierFromLine(string line) {
    return 0;
}

// TODO (P3): remove spaces/tabs/'\r' at both ends, make every letter lowercase. Hint: tolower()
string cleanWord(string s) {
    return s;
}

// TODO (P3): false if empty or contains anything that is not a letter.
bool isValidWord(string name) {
    return false;
}

// TODO (P3): true if 'name' equals any of wordNames[0 .. wordCount-1].
bool isDuplicate(string name) {
    return false;
}

// ---------------------------------------------------------------- word facts

// TODO (P1): true for a, e, i, o, u (lowercase). NOT y.
bool isVowel(char c) {
    return false;
}

// TODO (P1): count the vowels. apple -> 2, cherry -> 1.
int countVowels(string s) {
    return 0;
}

// TODO (P1): true if the same letter appears twice IN A ROW. apple -> true (pp), banana -> false.
bool hasDoubleLetters(string s) {
    return false;
}

// TODO (P1): true if ANY letter appears 2+ times anywhere. banana -> true, lemon -> false.
// Hint: an int seen[26] array, seen[c - 'a'], or two nested loops.
bool hasRepeatingLetters(string s) {
    return false;
}

// ---------------------------------------------------------------- dictionary support

// TODO (P1): return wordCount.
int getWordCount() {
    return 0;
}

// TODO (P1): return wordNames[index]. Return "" if index is out of range.
string getName(int index) {
    return "";
}
