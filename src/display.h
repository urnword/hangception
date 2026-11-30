// display.h  (owner: Member 4 - Interface & Presentation)
// Display functions ONLY PRINT. They never read input and never decide game logic.
#ifndef DISPLAY_H
#define DISPLAY_H

#include "config.h"

void clearScreen();                        // P1  blank lines (avoid system("cls"))
void showQuestion(string text, int attempt);   // P1
void showGuess(string name, int attempt);      // P1
void showAttempts(int attempt);            // P1  "Attempt 3 of 9" + bar
void showWin(int attemptsUsed);            // P1
void showLoss();                           // P1
void showMessage(string msg);              // P1  any notice or error

void showTitle();                          // P3
void showMainMenu();                       // P3  1 Play, 2 Dictionary, 3 Rules, 4 Exit
void showRules();                          // P3
void showDictionary();                     // P3  uses getWordCount() / getName(i)
void showHistory();                        // P3  uses historyCount() / historyText(i) / historyAnswer(i)
void drawHangman(int stage);               // P3  stage 0 .. MAX_ATTEMPTS
void showContradiction();                  // P3

#endif
