// controller.h  -- runs the program: menus, one game, turns, undo.
// Rule: the controller NEVER uses cout/cin. It calls Display and Input functions.
#ifndef CONTROLLER_H
#define CONTROLLER_H

#include "config.h"

const int CONTINUE     = 0;   // turn finished, keep playing
const int WON          = 1;   // the AI guessed right
const int UNDONE       = 2;   // a turn was taken back, play the current turn again
const int QUIT         = 3;   // the player went back to the menu
const int LOST         = 4;   // the AI ran out of attempts (the player wins)
const int NO_WORD_FITS = 5;   // no word in the pool matches all answers so far

void runProgram();                    // main menu loop
int  chooseCategory(string purpose);  // category index, or -1 for Back
bool startCategory(int cat);          // load the words and set up the AI (no UI)
void prepareCategory(int cat);        // load the words (show warnings) and set up the AI
void playCategory();                  // play games in the current category until Menu
int  playGame();                      // one full game -> WON / LOST / QUIT
void initGame();                      // pool = all words, attempt = 1, reset AI + history
void prepareTurn();                   // ask the AI for the next move and save an undo snapshot
int  submitAnswer(bool yes);          // apply a y/n answer (no UI) -> CONTINUE/WON/LOST/NO_WORD_FITS
int  playTurn();                      // show the move, read the answer -> CONTINUE/WON/LOST/UNDONE/QUIT
int  applyAnswer(bool yes);           // use a y/n answer -> CONTINUE/WON/LOST/UNDONE/QUIT
void filterPool(bool answer);         // keep words where aiAnswerFor(i) == answer
void removeFromPool(int wordIndex);   // drop one wrongly guessed word
bool isPoolEmpty();
bool isOutOfAttempts();
int  attemptsLeft();
bool handleContradiction();           // true = player undid the bad answer, false = quit
void undoContradiction();             // restore pool & history for the current contradicted turn (no UI)
void applyUndo();                     // go back one turn
int  askEndChoice(int result);        // win/loss screen -> 1 play again, 2 menu
void browseDictionary();              // paged word list of the current category
void showRulesScreen();               // rules, then wait for Enter

#endif
