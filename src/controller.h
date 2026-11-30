// controller.h  (owner: Member 3, Person A - Game Controller)
// Runs the game: ask the AI, show it, read the answer, shrink the pool.
// Rule: the controller NEVER uses cout/cin. It calls Display and Input functions.
#ifndef CONTROLLER_H
#define CONTROLLER_H

#include "config.h"

const int CONTINUE = 0;   // turn finished, keep playing
const int WON      = 1;   // the AI guessed right
const int UNDONE   = 2;   // the player undid a turn, redo it

void runProgram();                    // P3  main menu loop (P1: just call playGame)
void playGame();                      // P1  one full game
void initGame();                      // P1  pool = all words, attempt = 1, reset AI + history
int  handleQuestionTurn();            // P1  show question, read answer, filter -> CONTINUE/UNDONE
int  handleGuessTurn();               // P1  show guess, read answer -> WON/CONTINUE/UNDONE
void filterPool(bool answer);         // P1  keep words where aiAnswerFor(i) == answer
void removeFromPool(int wordIndex);   // P1  drop one wrongly guessed word
bool isPoolEmpty();                   // P1
bool isOutOfAttempts();               // P1
int  attemptsLeft();                  // P1
bool handleContradiction();           // P3  true = player undid the bad answer, false = stop
void applyUndo();                     // P3  go back one turn

#endif
