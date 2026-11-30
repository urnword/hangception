// controller.cpp  (owner: Member 3, Person A) -- the game loop.
// Rule: NEVER cout/cin here. Call Display functions to show, Input functions to read.
#include "controller.h"
#include "state.h"
#include "ai.h"
#include "input.h"
#include "history.h"
#include "display.h"
#include "wordbank.h"

// P1: for now just call playGame(). P3: replace with the full menu loop (below).
// TODO (P3) menu loop:
//   showTitle()
//   LOOP: showMainMenu(); choice = readMenuChoice(1, 4)
//         1 -> playGame(), then while (readPlayAgain()) playGame()
//         2 -> showDictionary(); waitForEnter()
//         3 -> showRules();      waitForEnter()
//         4 -> return
void runProgram() {
    showMessage("[scaffold] runProgram: project builds. Fill in the TODO functions.");
    playGame();
}

// TODO (P1): pool = every word index 0 .. getWordCount()-1, poolSize = getWordCount(),
// attempt = 1, then call aiStartGame() and clearHistory().
void initGame() {
}

// TODO (P1): one full game.
//   initGame()
//   LOOP:
//     if isOutOfAttempts(): showLoss(); return
//     aiNextMove(pool, poolSize, attempt)
//     clearScreen(); drawHangman(attempt - 1); showAttempts(attempt); showHistory()   (hangman + history are P3)
//     saveSnapshot()                                                                    (P3, before the answer)
//     result = aiIsGuess ? handleGuessTurn() : handleQuestionTurn()
//     if result == WON:    showWin(attempt); return
//     if result == UNDONE: continue
//     if isPoolEmpty():    if handleContradiction() continue; else return     (P3)
//     aiRecordTurn()       (once per finished turn)
//     attempt++
void playGame() {
}

// TODO (P1): showQuestion(aiText, attempt); c = readAnswer().
//   'u' (P3): if attempt <= 1 -> showMessage("Nothing to undo yet.") and ask again
//             else applyUndo(); return UNDONE
//   'y' or 'n': filterPool(c == 'y'); addHistory(aiText, c == 'y'); return CONTINUE
// IMPORTANT: filterPool must run BEFORE aiRecordTurn().
int handleQuestionTurn() {
    return CONTINUE;
}

// TODO (P1): showGuess(aiText, attempt); c = readAnswer().
//   'u' (P3): same as above.
//   'y': addHistory("Is it " + aiText + "?", true); return WON
//   'n': removeFromPool(aiGuessIndex); addHistory("Is it " + aiText + "?", false); return CONTINUE
int handleGuessTurn() {
    return CONTINUE;
}

// TODO (P1): keep only the words where aiAnswerFor(word) == answer. Do it IN PLACE:
// newSize = 0; for each word in pool: if it matches, pool[newSize] = word, newSize++. Then poolSize = newSize.
void filterPool(bool answer) {
}

// TODO (P1): same idea: keep every word except wordIndex.
void removeFromPool(int wordIndex) {
}

// TODO (P1): true if poolSize == 0.
bool isPoolEmpty() {
    return false;
}

// TODO (P1): true if attempt > MAX_ATTEMPTS.
bool isOutOfAttempts() {
    return false;
}

// TODO (P1): MAX_ATTEMPTS - attempt + 1.
int attemptsLeft() {
    return 0;
}

// TODO (P3): the player's CURRENT answer caused an empty pool.
//   showContradiction(); showMessage("Type u to undo your last answer, or n to stop.");
//   if readAnswer() == 'u': restoreSnapshot(attempt); removeLastHistory(); return true
//   otherwise return false
bool handleContradiction() {
    return false;
}

// TODO (P3): take back the PREVIOUS turn's answer. Called when the player presses u on turn 2 or later.
//   attempt--; restoreSnapshot(attempt); removeLastHistory(); aiUndoTurn();
void applyUndo() {
}
