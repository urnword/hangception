// test_hints.cpp  -- checks computePoolHints across mixed lengths, uniform lengths, single word and empty pool.
// Build: g++ -std=c++11 -O2 -Wall -Wextra -Isrc test/test_hints.cpp src/wordbank.cpp -o test_hints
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

    cout << "\nResult: " << (failures == 0 ? "ALL PASSED" : "FAILED") << " (" << failures << " failures)\n";
    return failures == 0 ? 0 : 1;
}
