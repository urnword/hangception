// test_hints.cpp  -- checks computePoolHints across mixed lengths, uniform lengths, single word and empty pool.
// Build: g++ -std=c++11 -O2 -Wall -Wextra -Isrc test/test_hints.cpp src/wordbank.cpp -o test_hints
#include <cmath>
#include <iostream>
#include "wordbank.h"
using namespace std;

static int failures = 0;

static void checkBool(const string& label, bool actual, bool expected) {
    cout << label << " = " << actual << " (expect " << expected << ")\n";
    if (actual != expected) {
        cout << "  FAIL!\n";
        failures++;
    }
}

static void checkInt(const string& label, int actual, int expected) {
    cout << label << " = " << actual << " (expect " << expected << ")\n";
    if (actual != expected) {
        cout << "  FAIL!\n";
        failures++;
    }
}

static void checkStr(const string& label, const string& actual, const string& expected) {
    cout << label << " = [" << actual << "] (expect [" << expected << "])\n";
    if (actual != expected) {
        cout << "  FAIL!\n";
        failures++;
    }
}

static void checkLeanNull(const string& label, const LeanEntry& entry) {
    cout << label << " = " << (entry.hasLean ? string(1, entry.letter) : "null") << " (expect null)\n";
    if (entry.hasLean) {
        cout << "  FAIL!\n";
        failures++;
    }
}

static void checkLeanVal(const string& label, const LeanEntry& entry, char expectedLetter, double expectedShare) {
    cout << label << " = ";
    if (entry.hasLean) cout << entry.letter << "@" << entry.share;
    else cout << "null";
    cout << " (expect " << expectedLetter << "@" << expectedShare << ")\n";
    if (!entry.hasLean || entry.letter != expectedLetter || fabs(entry.share - expectedShare) > 1e-6) {
        cout << "  FAIL!\n";
        failures++;
    }
}

int main() {
    // Set up a small controlled word bank for deterministic hint checks.
    string sample[5] = { "apple", "grape", "banana", "bandana", "pineapple" };
    wordCount = 5;
    for (int i = 0; i < wordCount; i++) {
        wordNames[i] = sample[i];
        wordTiers[i] = 1;
    }

    // 1. Mixed lengths: banana (6) & bandana (7) -> shared prefix "BAN", shared suffix "ANA"
    cout << "--- mixed lengths (banana, bandana) ---\n";
    int mixed1[2] = { 2, 3 };
    PoolHints h = computePoolHints(mixed1, 2);
    checkBool("valid", h.valid, true);
    checkInt("minLength", h.minLength, 6);
    checkInt("maxLength", h.maxLength, 7);
    checkStr("fromStart", h.fromStart, "BAN___");
    checkStr("fromEnd", h.fromEnd, "___ANA");
    checkStr("alwaysLetters", h.alwaysLetters, "ABN");
    checkStr("neverLetters", h.neverLetters, "CEFGHIJKLMOPQRSTUVWXYZ");

    // Mixed lengths: apple (5) & pineapple (9) -> suffix of length 5 is full "APPLE"
    cout << "\n--- mixed lengths (apple, pineapple) ---\n";
    int mixed2[2] = { 0, 4 };
    h = computePoolHints(mixed2, 2);
    checkBool("valid", h.valid, true);
    checkInt("minLength", h.minLength, 5);
    checkInt("maxLength", h.maxLength, 9);
    checkStr("fromStart", h.fromStart, "_____");
    checkStr("fromEnd", h.fromEnd, "APPLE");
    checkStr("alwaysLetters", h.alwaysLetters, "AELP");
    checkStr("neverLetters", h.neverLetters, "BCDFGHJKMOQRSTUVWXYZ");

    // 2. Uniform lengths: apple (5) & grape (5)
    cout << "\n--- uniform lengths (apple, grape) ---\n";
    int uniform[2] = { 0, 1 };
    h = computePoolHints(uniform, 2);
    checkBool("valid", h.valid, true);
    checkInt("minLength", h.minLength, 5);
    checkInt("maxLength", h.maxLength, 5);
    checkStr("fromStart", h.fromStart, "____E");
    checkStr("fromEnd", h.fromEnd, "____E");
    checkStr("alwaysLetters", h.alwaysLetters, "AEP");
    checkStr("neverLetters", h.neverLetters, "BCDFHIJKMNOQSTUVWXYZ");

    // 3. Single remaining word: banana (6)
    cout << "\n--- single word (banana) ---\n";
    int single[1] = { 2 };
    h = computePoolHints(single, 1);
    checkBool("valid", h.valid, true);
    checkInt("minLength", h.minLength, 6);
    checkInt("maxLength", h.maxLength, 6);
    checkStr("fromStart", h.fromStart, "BANANA");
    checkStr("fromEnd", h.fromEnd, "BANANA");
    checkStr("alwaysLetters", h.alwaysLetters, "ABN");
    checkStr("neverLetters", h.neverLetters, "CDEFGHIJKLMOPQRSTUVWXYZ");

    // 4. Empty pool
    cout << "\n--- empty pool ---\n";
    int empty[1] = { 0 };
    h = computePoolHints(empty, 0);
    checkBool("valid", h.valid, false);
    checkInt("minLength", h.minLength, 0);
    checkInt("maxLength", h.maxLength, 0);
    checkStr("fromStart", h.fromStart, "");
    checkStr("fromEnd", h.fromEnd, "");
    checkStr("alwaysLetters", h.alwaysLetters, "");
    checkStr("neverLetters", h.neverLetters, "");

    // ---- computePoolLean tests ----
    string leanSample[14] = {
        "plum", "pear", "peach", "peaches",
        "apple", "apricot", "banana", "berry",
        "cat", "cow", "dog", "elk", "fox", "gnu"
    };
    wordCount = 14;
    for (int i = 0; i < wordCount; i++) {
        wordNames[i] = leanSample[i];
        wordTiers[i] = 1;
    }

    // 5. Lean: mixed lengths (plum, pear, peach, peaches) -> maxLength = 7
    cout << "\n--- lean: mixed lengths (plum, pear, peach, peaches) ---\n";
    int leanMixed[4] = { 0, 1, 2, 3 };
    vector<LeanEntry> lean = computePoolLean(leanMixed, 4);
    checkInt("lean.size", (int)lean.size(), 7);
    checkLeanNull("lean[0] (1.0 covered by fromStart)", lean[0]);
    checkLeanVal("lean[1]", lean[1], 'E', 0.75);
    checkLeanVal("lean[2]", lean[2], 'A', 0.75);
    checkLeanVal("lean[3]", lean[3], 'C', 0.50);
    checkLeanVal("lean[4] (ghost pos, share=2/4)", lean[4], 'H', 0.50);
    checkLeanNull("lean[5] (1/4 < 0.34)", lean[5]);
    checkLeanNull("lean[6] (1/4 < 0.34)", lean[6]);

    // 6. Lean: tie (apple, apricot, banana, berry -> pos 0 is 2 A vs 2 B)
    cout << "\n--- lean: tie (apple, apricot, banana, berry) ---\n";
    int leanTie[4] = { 4, 5, 6, 7 };
    lean = computePoolLean(leanTie, 4);
    checkInt("lean.size", (int)lean.size(), 7);
    checkLeanNull("lean[0] (tie 2 A vs 2 B)", lean[0]);
    checkLeanVal("lean[1] (2 P out of 4, beats A=1, E=1)", lean[1], 'P', 0.50);
    checkLeanVal("lean[2] (2 R out of 4, beats P=1, N=1)", lean[2], 'R', 0.50);

    // 7. Lean: below 0.34 threshold without a tie (cat, cow, dog, elk, fox, gnu -> 2/6 = 0.333...)
    cout << "\n--- lean: below threshold without tie (2/6 = 0.333) ---\n";
    int leanBelow[6] = { 8, 9, 10, 11, 12, 13 };
    lean = computePoolLean(leanBelow, 6);
    checkInt("lean.size", (int)lean.size(), 3);
    checkLeanNull("lean[0] (2/6 < 0.34)", lean[0]);

    // 8. Lean: single remaining word (banana) -> all null (share 1.0)
    cout << "\n--- lean: single word (banana) ---\n";
    int leanSingle[1] = { 6 };
    lean = computePoolLean(leanSingle, 1);
    checkInt("lean.size", (int)lean.size(), 6);
    for (int i = 0; i < 6; i++) {
        checkLeanNull("lean[" + to_string(i) + "]", lean[i]);
    }

    // 9. Lean: empty pool -> empty vector
    cout << "\n--- lean: empty pool ---\n";
    lean = computePoolLean(leanSingle, 0);
    checkInt("lean.size", (int)lean.size(), 0);

    cout << "\nResult: " << (failures == 0 ? "ALL PASSED" : "FAILED") << " (" << failures << " failures)\n";
    return failures == 0 ? 0 : 1;
}
