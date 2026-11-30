// test_display.cpp  (Member 4) -- calls every display function with fake values.
// Build: VS Code task "build test" (name: test_display).
#include <iostream>
#include "display.h"
#include "wordbank.h"
#include "history.h"
using namespace std;

int main() {
    loadDefaultWords();
    clearHistory();
    addHistory("Does your word have 6 or more letters?", false);
    addHistory("Does any letter appear more than once?", true);

    showTitle();
    showMainMenu();
    showRules();
    showDictionary();

    showAttempts(1);
    showAttempts(5);
    showAttempts(MAX_ATTEMPTS);

    for (int stage = 0; stage <= MAX_ATTEMPTS; stage++) {
        drawHangman(stage);
    }

    showHistory();
    showQuestion("Does your word start with L or S?", 3);
    showGuess("apple", 4);
    showMessage("Please type y, n, or u");
    showContradiction();
    showWin(4);
    showLoss();
    return 0;
}
