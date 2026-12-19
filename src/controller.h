// controller.h  -- runs the program: menus, one game, turns, undo.
// Rule: the controller NEVER uses cout/cin. It calls Display and Input functions.
#ifndef CONTROLLER_H
#define CONTROLLER_H

#include "config.h"

const int CONTINUE = 0;   // turn finished, keep playing
const int WON      = 1;   // the AI guessed right
const int UNDONE   = 2;   // a turn was taken back, play the current turn again
const int QUIT     = 3;   // the player went back to the menu
const int LOST     = 4;   // the AI ran out of attempts (the player wins)

void runProgram();                    // main menu loop
int  chooseCategory(string purpose);  // category index, or -1 for Back
void prepareCategory(int cat);        // load the words (show warnings) and set up the AI
void playCategory();                  // play games in the current category until Menu
int  playGame();                      // one full game -> WON / LOST / QUIT
void initGame();                      // pool = all words, attempt = 1, reset AI + history
int  playTurn();                      // show the move, read the answer -> CONTINUE/WON/UNDONE/QUIT
int  applyAnswer(bool yes);           // use a y/n answer -> CONTINUE/WON/UNDONE/QUIT
void filterPool(bool answer);         // keep words where aiAnswerFor(i) == answer
void removeFromPool(int wordIndex);   // drop one wrongly guessed word
bool isPoolEmpty();
bool isOutOfAttempts();
int  attemptsLeft();
bool handleContradiction();           // true = player undid the bad answer, false = quit
void applyUndo();                     // go back one turn
int  askEndChoice(int result);        // win/loss screen -> 1 play again, 2 menu
void browseDictionary();              // paged word list of the current category
void showRulesScreen();               // rules, then wait for Enter

#endif
