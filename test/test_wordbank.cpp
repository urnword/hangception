// test_wordbank.cpp  (Member 2) -- prints every word's facts. Compare with the answer key in your guide.
// Build: VS Code task "build test" (name: test_wordbank), or see README.
#include <iostream>
#include "wordbank.h"
using namespace std;

int main() {
    loadDefaultWords();
    cout << "words loaded: " << getWordCount() << "\n\n";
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

    // P3 checks (file loading)
    cout << "\ncleanWord(\"  Apple \") = [" << cleanWord("  Apple ") << "]  (expect [apple])\n";
    cout << "getNameFromLine(\"apple,1\") = [" << getNameFromLine("apple,1") << "]\n";
    cout << "getTierFromLine(\"apple,1\") = " << getTierFromLine("apple,1") << "\n";
    cout << "getTierFromLine(\"grape,5\") = " << getTierFromLine("grape,5") << "  (expect 0)\n";
    cout << "isValidWord(\"ap1e\") = " << isValidWord("ap1e") << "  (expect 0)\n";
    return 0;
}
