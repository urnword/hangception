// test_ai.cpp  -- self-play simulation for AI quality control.
// Build: g++ -std=c++11 -O2 -Wall -Wextra -Isrc test/test_ai.cpp src/ai.cpp src/wordbank.cpp -o test_ai
#include <iostream>
#include "ai.h"
#include "ai_config.h"
#include "wordbank.h"
using namespace std;

// True if text matches the wide-range template "<FIRST>-<LAST> (<FIRST>,...,<LAST>)".
static bool isWideRangeQuestion(const string& text) {
    return text.find("Does your word start with ") == 0 && text.find(" (") != string::npos;
}

// Play one full game against secret word 'secretIndex' using ai.h only. Returns -1 on loss.
int simulateGame(int secretIndex, int& wideRangeSeen) {
    int pool[MAX_WORDS];
    int size = getWordCount();
    for (int i = 0; i < size; i++) pool[i] = i;

    aiStartGame();
    for (int turn = 1; turn <= MAX_ATTEMPTS; turn++) {
        aiNextMove(pool, size, turn);
        if (!aiIsGuess && isWideRangeQuestion(aiText)) wideRangeSeen++;
        if (aiIsGuess && aiGuessIndex == secretIndex) return turn;
        bool answer = aiAnswerFor(secretIndex);
        int kept = 0;
        for (int i = 0; i < size; i++) {
            if (aiAnswerFor(pool[i]) == answer) {
                pool[kept] = pool[i];
                kept++;
            }
        }
        size = kept;
        aiRecordTurn();
    }
    return -1;
}

// Run simulateGame for every loaded word and print win rate, average attempts and worst case.
int runAllSimulations(string label) {
    aiSeed(42);
    int wins = 0;
    int totalAttempts = 0;
    int worst = 0;
    int wideRangeSeen = 0;
    for (int i = 0; i < getWordCount(); i++) {
        int used = simulateGame(i, wideRangeSeen);
        if (used > 0) {
            wins++;
            totalAttempts += used;
            if (used > worst) worst = used;
        }
    }
    cout << label << " (" << getWordCount() << " words): wins = " << wins << "/" << getWordCount()
         << ", avg = " << (wins > 0 ? totalAttempts / (double)wins : 0.0)
         << ", worst = " << worst << ", wide_range_seen = " << wideRangeSeen << "\n";
    return wideRangeSeen;
}

// Test each shipped category and verify aiUndoTurn and kWideRangeQuestion work cleanly.
int main(int argc, char* argv[]) {
    if (argc > 0) setProgramPath(argv[0]);
    int failures = 0;
    int totalWideRange = 0;
    for (int c = 0; c < getCategoryCount(); c++) {
        loadCategory(c);
        aiInit(wordNames, wordTiers, wordCount);
        totalWideRange += runAllSimulations(getCategoryName(c));
    }

    if (kWideRangeQuestion) {
        if (totalWideRange == 0) {
            cout << "FAIL: kWideRangeQuestion is true, expected at least one wide-range question\n";
            failures++;
        }
    } else {
        if (totalWideRange != 0) {
            cout << "FAIL: kWideRangeQuestion is false, saw " << totalWideRange << " wide-range question(s)\n";
            failures++;
        }
    }

    int pool[4] = { 0, 1, 2, 3 };
    aiSeed(1);
    aiStartGame();
    aiNextMove(pool, 4, 1);
    string firstMove = aiText;
    aiRecordTurn();
    aiUndoTurn();
    aiNextMove(pool, 4, 1);
    bool undoOk = (aiText == firstMove);
    cout << "undo repeats turn-1 move: " << (undoOk ? "yes" : "no") << " (expect yes)\n";
    if (!undoOk) failures++;

    cout << "kWideRangeQuestion = " << (kWideRangeQuestion ? "true" : "false")
         << ", result = " << (failures == 0 ? "PASS" : "FAIL") << "\n";
    return failures == 0 ? 0 : 1;
}
