// test_ai.cpp  -- self-play simulation for AI quality control.
// Build: g++ -std=c++11 -O2 -Wall -Wextra -Isrc test/test_ai.cpp src/ai.cpp src/wordbank.cpp -o test_ai
#include <iostream>
#include "ai.h"
#include "wordbank.h"
using namespace std;

// Play one full game against secret word 'secretIndex' using ai.h only. Returns -1 on loss.
int simulateGame(int secretIndex) {
    int pool[MAX_WORDS];
    int size = getWordCount();
    for (int i = 0; i < size; i++) pool[i] = i;

    aiStartGame();
    for (int turn = 1; turn <= MAX_ATTEMPTS; turn++) {
        aiNextMove(pool, size, turn);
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
void runAllSimulations(string label) {
    aiSeed(42);
    int wins = 0;
    int totalAttempts = 0;
    int worst = 0;
    for (int i = 0; i < getWordCount(); i++) {
        int used = simulateGame(i);
        if (used > 0) {
            wins++;
            totalAttempts += used;
            if (used > worst) worst = used;
        }
    }
    cout << label << " (" << getWordCount() << " words): wins = " << wins << "/" << getWordCount()
         << ", avg = " << (wins > 0 ? totalAttempts / (double)wins : 0.0)
         << ", worst = " << worst << "\n";
}

// Test each shipped category and verify aiUndoTurn works cleanly.
int main(int argc, char* argv[]) {
    if (argc > 0) setProgramPath(argv[0]);
    for (int c = 0; c < getCategoryCount(); c++) {
        loadCategory(c);
        aiInit(wordNames, wordTiers, wordCount);
        runAllSimulations(getCategoryName(c));
    }

    int pool[4] = { 0, 1, 2, 3 };
    aiSeed(1);
    aiStartGame();
    aiNextMove(pool, 4, 1);
    string firstMove = aiText;
    aiRecordTurn();
    aiUndoTurn();
    aiNextMove(pool, 4, 1);
    cout << "undo repeats turn-1 move: " << (aiText == firstMove ? "yes" : "no") << " (expect yes)\n";
    return 0;
}
