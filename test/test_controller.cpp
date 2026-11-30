// test_controller.cpp  (Member 3, Person A) -- check the pool functions without playing a full game.
// Build: VS Code task "build test" (name: test_controller).
#include <iostream>
#include "controller.h"
#include "state.h"
#include "ai.h"
#include "wordbank.h"
using namespace std;

int main() {
    loadDefaultWords();
    aiInit(wordNames, wordTiers, wordCount);

    initGame();
    cout << "after initGame: poolSize = " << poolSize << " (expect " << getWordCount() << "), attempt = " << attempt << " (expect 1)\n";
    cout << "isPoolEmpty = " << isPoolEmpty() << " (expect 0), attemptsLeft = " << attemptsLeft() << " (expect " << MAX_ATTEMPTS << ")\n";

    removeFromPool(3);
    cout << "after removeFromPool(3): poolSize = " << poolSize << " (expect " << getWordCount() - 1 << ")\n";

    aiNextMove(pool, poolSize, attempt);
    cout << "AI asks: " << aiText << "\n";
    filterPool(true);
    cout << "after filterPool(yes): poolSize = " << poolSize << "\n";
    for (int i = 0; i < poolSize; i++) cout << getName(pool[i]) << " ";
    cout << "\n";
    return 0;
}
