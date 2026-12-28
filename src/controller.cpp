// controller.cpp  -- program flow: menus, games, turns, and undo.
// Author: NURUL ADJEERAH BINTI MOHD ZAWAWI (B152610315)
#include "controller.h"
#include "state.h"
#include "ai.h"
#include "input.h"
#include "history.h"
#include "display.h"
#include "wordbank.h"

static string turnNotice = "";   // shown once on the next turn screen (e.g. after an undo)

// ---------------------------------------------------------------- menus

// Main menu loop: 1 Play, 2 Dictionary, 3 Rules, 4 Exit.
// Author: NURUL ADJEERAH BINTI MOHD ZAWAWI (B152610315)
void runProgram() {
    string error = "";
    while (true) {
        clearScreen();
        showMainMenu();
        showError(error);
        showPrompt();
        int choice = readMenuChoice(1, 4);
        error = "";
        switch (choice) {
            case 1:
            case 2: {
                int cat = chooseCategory(choice == 1 ? "Play" : "Dictionary");
                if (cat < 0) continue;
                prepareCategory(cat);
                if (choice == 1) playCategory();
                else browseDictionary();
                break;
            }
            case 3:
                showRulesScreen();
                break;
            case 4:
                clearScreen();
                showGoodbye();
                return;
            default:
                error = "Please type a number from 1 to 4.";
                break;
        }
    }
}

// Ask for a category. Returns its index, or -1 for Back.
// Author: NURUL ADJEERAH BINTI MOHD ZAWAWI (B152610315)
int chooseCategory(string purpose) {
    int count = getCategoryCount();
    string error = "";
    while (true) {
        clearScreen();
        showCategoryMenu(purpose);
        showError(error);
        showPrompt();
        int choice = readMenuChoice(1, count + 1);
        if (choice == count + 1) return -1;
        if (choice > 0) return choice - 1;
        error = "Please type a number from 1 to " + to_string(count + 1) + ".";
    }
}

// Load the category's words and give them to the AI (no UI).
// Author: NURUL ADJEERAH BINTI MOHD ZAWAWI (B152610315)
bool startCategory(int cat) {
    category = cat;
    bool ok = loadCategory(cat);
    aiInit(wordNames, wordTiers, wordCount);
    return ok;
}

// Load the category's words (showing any warning) and give them to the AI.
// Author: NURUL ADJEERAH BINTI MOHD ZAWAWI (B152610315)
void prepareCategory(int cat) {
    startCategory(cat);
    if (getLoadWarning() != "") {
        clearScreen();
        showNotice("Warning", getLoadWarning());
        showMessage("Press Enter to continue.");
        showPrompt();
        waitForEnter();
    }
}

// Keep playing games in the current category until the player picks Menu.
// Author: NURUL ADJEERAH BINTI MOHD ZAWAWI (B152610315)
void playCategory() {
    int endChoice = 0;
    do {
        int result = playGame();
        if (result == QUIT) return;
        endChoice = askEndChoice(result);
    } while (endChoice == 1);
}

// ---------------------------------------------------------------- one game

// Pool = every word, attempt = 1, fresh AI memory and history.
// Author: NURUL ADJEERAH BINTI MOHD ZAWAWI (B152610315)
void initGame() {
    poolSize = getWordCount();
    for (int i = 0; i < poolSize; i++) pool[i] = i;
    attempt = 1;
    turnNotice = "";
    aiStartGame();
    clearHistory();
}

// Compute the AI's move for the current turn and save an undo snapshot.
// Author: NURUL ADJEERAH BINTI MOHD ZAWAWI (B152610315)
void prepareTurn() {
    aiNextMove(pool, poolSize, attempt);
    saveSnapshot();
}

// One full game. Returns WON, LOST or QUIT.
// Author: NURUL ADJEERAH BINTI MOHD ZAWAWI (B152610315)
int playGame() {
    initGame();
    while (!isOutOfAttempts()) {
        prepareTurn();
        int result = playTurn();
        if (result == WON || result == LOST || result == QUIT) return result;
        if (result == UNDONE) continue;
    }
    return LOST;
}

// Draw the whole game screen for the current turn.
// Author: NURUL ADJEERAH BINTI MOHD ZAWAWI (B152610315)
static void drawTurnScreen(string error) {
    clearScreen();
    showHeader("Category: " + getCategoryName(category));
    string possible = poolSize <= 10 ? joinNames(pool, poolSize) : "";
    showBoard(attempt - 1, attempt, buildWordPattern(pool, poolSize), poolSize, possible);
    showHistory();
    if (aiIsGuess) showGuess(aiText);
    else showQuestion(aiText);
    if (error != "") showError(error);
    else showMessage(turnNotice);
    showPrompt();
}

// Show the AI's move and read the answer until it is valid.
// Author: NURUL ADJEERAH BINTI MOHD ZAWAWI (B152610315)
int playTurn() {
    string error = "";
    while (true) {
        drawTurnScreen(error);
        char answer = readAnswer();
        if (answer == 'q') return QUIT;
        if (answer == 'y' || answer == 'n') {
            turnNotice = "";
            return applyAnswer(answer == 'y');
        }
        if (answer == 'u' && attempt > 1) {
            applyUndo();
            return UNDONE;
        }
        if (answer == 'u') error = "Nothing to undo yet.";
        else error = "Please type y (yes), n (no), u (undo) or q (quit to menu).";
    }
}

// Apply a yes/no answer without UI: returns WON, NO_WORD_FITS, LOST, or CONTINUE.
// Author: NURUL ADJEERAH BINTI MOHD ZAWAWI (B152610315)
int submitAnswer(bool yes) {
    string line = aiIsGuess ? "Is it '" + aiText + "'?" : aiText;
    addHistory(line, yes);
    if (aiIsGuess && yes) return WON;
    if (aiIsGuess) removeFromPool(aiGuessIndex);
    else filterPool(yes);
    if (isPoolEmpty()) return NO_WORD_FITS;
    aiRecordTurn();
    attempt++;
    if (isOutOfAttempts()) return LOST;
    return CONTINUE;
}

// Use a yes/no answer: win, or shrink the pool and remember the turn.
// Author: NURUL ADJEERAH BINTI MOHD ZAWAWI (B152610315)
int applyAnswer(bool yes) {
    int result = submitAnswer(yes);
    if (result == NO_WORD_FITS) return handleContradiction() ? UNDONE : QUIT;
    return result;
}

// Keep only the words that give the same answer as the player. Done in place.
// Author: NURUL ADJEERAH BINTI MOHD ZAWAWI (B152610315)
void filterPool(bool answer) {
    int newSize = 0;
    for (int i = 0; i < poolSize; i++) {
        if (aiAnswerFor(pool[i]) == answer) {
            pool[newSize] = pool[i];
            newSize++;
        }
    }
    poolSize = newSize;
}

// Keep every word except wordIndex.
// Author: NURUL ADJEERAH BINTI MOHD ZAWAWI (B152610315)
void removeFromPool(int wordIndex) {
    int newSize = 0;
    for (int i = 0; i < poolSize; i++) {
        if (pool[i] != wordIndex) {
            pool[newSize] = pool[i];
            newSize++;
        }
    }
    poolSize = newSize;
}

// True if no word is left.
// Author: NURUL ADJEERAH BINTI MOHD ZAWAWI (B152610315)
bool isPoolEmpty() {
    return poolSize == 0;
}

// True once every attempt has been used.
// Author: NURUL ADJEERAH BINTI MOHD ZAWAWI (B152610315)
bool isOutOfAttempts() {
    return attempt > MAX_ATTEMPTS;
}

// Attempts the AI still has, counting the current one.
// Author: NURUL ADJEERAH BINTI MOHD ZAWAWI (B152610315)
int attemptsLeft() {
    return MAX_ATTEMPTS - attempt + 1;
}

// ---------------------------------------------------------------- undo

// Restore pool and history after a contradiction on the current turn (no UI).
// Author: NURUL ADJEERAH BINTI MOHD ZAWAWI (B152610315)
void undoContradiction() {
    restoreSnapshot(attempt);
    removeLastHistory();
}

// The answer just given left no word. Undo it (true) or quit to the menu (false).
// Author: NURUL ADJEERAH BINTI MOHD ZAWAWI (B152610315)
bool handleContradiction() {
    string error = "";
    while (true) {
        clearScreen();
        showHeader("Category: " + getCategoryName(category));
        showBoard(attempt, attempt, "-", 0, "");
        showHistory();
        showContradiction();
        showError(error);
        showPrompt();
        char answer = readAnswer();
        if (answer == 'q') return false;
        if (answer == 'u') {
            undoContradiction();
            turnNotice = "Your last answer was taken back.";
            return true;
        }
        error = "Please type u (undo) or q (quit to menu).";
    }
}

// Take back the PREVIOUS turn: pool, history and the AI's memory go back one step.
// Author: NURUL ADJEERAH BINTI MOHD ZAWAWI (B152610315)
void applyUndo() {
    attempt--;
    restoreSnapshot(attempt);
    removeLastHistory();
    aiUndoTurn();
    turnNotice = "Took back your answer to turn " + to_string(attempt) + ".";
}

// ---------------------------------------------------------------- end of game

// Win or loss screen. Returns 1 (play again) or 2 (main menu).
// Author: NURUL ADJEERAH BINTI MOHD ZAWAWI (B152610315)
int askEndChoice(int result) {
    string error = "";
    while (true) {
        clearScreen();
        showHeader("Category: " + getCategoryName(category));
        if (result == WON) {
            int winner[1] = { aiGuessIndex };
            showBoard(attempt - 1, attempt, buildWordPattern(winner, 1), 1, "");
        } else {
            string possible = poolSize <= 10 ? joinNames(pool, poolSize) : "";
            showBoard(MAX_ATTEMPTS, MAX_ATTEMPTS, buildWordPattern(pool, poolSize), poolSize, possible);
        }
        showHistory();
        if (result == WON) showWin(attempt, aiText);
        else showLoss();
        showEndChoices();
        if (error != "") showError(error);
        showPrompt();
        int choice = readMenuChoice(1, 2);
        if (choice > 0) return choice;
        error = "Please type 1 or 2.";
    }
}

// ---------------------------------------------------------------- dictionary and rules

// Show the current category's words, 40 per page. Enter = next page, b = back.
// Author: NURUL ADJEERAH BINTI MOHD ZAWAWI (B152610315)
void browseDictionary() {
    int pageCount = (getWordCount() + 39) / 40;
    for (int page = 0; page < pageCount; page++) {
        clearScreen();
        showDictionaryPage(getCategoryName(category), page, pageCount);
        if (page + 1 < pageCount) showMessage("Press Enter for the next page, or type b to go back.");
        else showMessage("Press Enter to go back to the menu.");
        showPrompt();
        string command = readCommand();
        if (command == "b" || command == "q") return;
    }
}

// Rules screen.
// Author: NURUL ADJEERAH BINTI MOHD ZAWAWI (B152610315)
void showRulesScreen() {
    clearScreen();
    showRules();
    showMessage("Press Enter to go back to the menu.");
    showPrompt();
    waitForEnter();
}
