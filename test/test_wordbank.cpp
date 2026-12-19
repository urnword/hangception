// test_wordbank.cpp  -- checks word facts, line parsing, patterns and category loading.
// Build: g++ -std=c++11 -O2 -Wall -Wextra -Isrc test/test_wordbank.cpp src/wordbank.cpp -o test_wordbank
#include <iostream>
#include "wordbank.h"
using namespace std;

// Run checks on built-in words, helper functions and category files.
int main(int argc, char* argv[]) {
    if (argc > 0) setProgramPath(argv[0]);
    loadDefaultWords();
    cout << "default words loaded: " << getWordCount() << " (expect 20)\n\n";
    cout << "name        tier len vowels double repeat\n";
    for (int i = 0; i < getWordCount(); i++) {
        string w = getName(i);
        cout << w << "\t" << wordTiers[i] << "    " << w.length() << "   "
             << countVowels(w) << "      "
             << (hasDoubleLetters(w) ? "yes" : "no") << "    "
             << (hasRepeatingLetters(w) ? "yes" : "no") << "\n";
    }
    cout << "\nisVowel('a') = " << isVowel('a') << "  (expect 1)\n";
    cout << "isVowel('y') = " << isVowel('y') << "  (expect 0)\n";

    cout << "\ncleanWord(\"  Apple\\r \") = [" << cleanWord("  Apple\r ") << "]  (expect [apple])\n";
    cout << "getNameFromLine(\"apple,1\") = [" << getNameFromLine("apple,1") << "]  (expect [apple])\n";
    cout << "getTierFromLine(\"apple,1\") = " << getTierFromLine("apple,1") << "  (expect 1)\n";
    cout << "getTierFromLine(\"grape,5\") = " << getTierFromLine("grape,5") << "  (expect 0)\n";
    cout << "isValidWord(\"ap1e\") = " << isValidWord("ap1e") << "  (expect 0)\n";
    cout << "isValidWord(\"apple\") = " << isValidWord("apple") << "  (expect 1)\n";
    cout << "isDuplicate(\"apple\") = " << isDuplicate("apple") << "  (expect 1)\n";

    int sample[2] = { 10, 12 }; // peach (5), pear (4) -> different lengths -> "?"
    cout << "pattern(peach, pear) = [" << buildWordPattern(sample, 2) << "]  (expect [?])\n";
    int sameLen[2] = { 4, 0 }; // grape (5), apple (5) -> "_ _ _ _ e"
    cout << "pattern(grape, apple) = [" << buildWordPattern(sameLen, 2) << "]  (expect [_ _ _ _ e])\n";

    for (int c = 0; c < getCategoryCount(); c++) {
        bool ok = loadCategory(c);
        cout << "category " << getCategoryName(c) << ": loaded=" << ok
             << " count=" << getWordCount() << "\n";
    }
    return 0;
}
