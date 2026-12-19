// test_display.cpp  -- renders every display function and hangman stage in plain-text mode.
// Build: g++ -std=c++11 -O2 -Wall -Wextra -Isrc test/test_display.cpp src/display.cpp src/wordbank.cpp src/history.cpp src/state.cpp -o test_display
#include "display.h"
#include "wordbank.h"
#include "history.h"

// Render each screen and board state once so layout and width can be inspected.
int main() {
    initDisplay(false);
    loadDefaultWords();
    clearHistory();
    addHistory("Does your word have 6 or more letters?", false);
    addHistory("Does any letter appear more than once in your word?", true);

    showMainMenu();
    showCategoryMenu("Play");
    showRules();
    showDictionaryPage("Fruits", 0, 1);

    for (int stage = 0; stage <= MAX_ATTEMPTS; stage++) {
        drawHangman(stage);
    }

    showHeader("Category: Fruits");
    showBoard(3, 4, "_ _ _ _ e", 3, "apple, grape, peach");
    showHistory();
    showQuestion("Does your word start with A or G?");
    showMessage("Sample notice line.");
    showError("Sample error line.");

    showHeader("Category: Fruits");
    showBoard(4, 5, "a p p l e", 1, "apple");
    showHistory();
    showGuess("apple");

    showHeader("Category: Fruits");
    showBoard(5, 5, "-", 0, "");
    showHistory();
    showContradiction();

    showHeader("Category: Fruits");
    showBoard(4, 5, "a p p l e", 1, "");
    showHistory();
    showWin(5, "apple");
    showEndChoices();

    showHeader("Category: Fruits");
    showBoard(MAX_ATTEMPTS, MAX_ATTEMPTS, "_ _ _ _", 2, "pear, plum");
    showHistory();
    showLoss();
    showEndChoices();

    showNotice("Warning", "Could not find data/fruits.txt. Using built-in list instead.");
    showGoodbye();
    return 0;
}
