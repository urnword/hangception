// test_controller.cpp  -- checks pool filtering, removal, snapshots and undo without interactive play.
// Build: g++ -std=c++11 -O2 -Wall -Wextra -Isrc test/test_controller.cpp src/controller.cpp src/state.cpp src/ai.cpp src/wordbank.cpp src/history.cpp src/display.cpp src/input.cpp -o test_controller
#include <iostream>
#include "controller.h"
#include "state.h"
#include "ai.h"
#include "history.h"
#include "wordbank.h"
using namespace std;

// Verify initGame, removeFromPool, filterPool and applyUndo.
int main() {
    loadDefaultWords();
    aiSeed(42);
    aiInit(wordNames, wordTiers, wordCount);

    initGame();
    cout << "after initGame: poolSize = " << poolSize << " (expect " << getWordCount()
         << "), attempt = " << attempt << " (expect 1)\n";
    cout << "isPoolEmpty = " << isPoolEmpty() << " (expect 0), attemptsLeft = "
         << attemptsLeft() << " (expect " << MAX_ATTEMPTS << ")\n";

    removeFromPool(3);
    int sizeBeforeTurn = poolSize;
    cout << "after removeFromPool(3): poolSize = " << poolSize
         << " (expect " << getWordCount() - 1 << ")\n";

    aiNextMove(pool, poolSize, attempt);
    saveSnapshot();
    cout << "AI asks: " << aiText << "\n";
    addHistory(aiText, true);
    filterPool(true);
    aiRecordTurn();
    attempt++;
    cout << "after filterPool(yes): poolSize = " << poolSize << ", attempt = " << attempt << "\n";

    applyUndo();
    cout << "after applyUndo: poolSize = " << poolSize << " (expect " << sizeBeforeTurn
         << "), attempt = " << attempt << " (expect 1), historyCount = "
         << historyCount() << " (expect 0)\n";
    return 0;
}
