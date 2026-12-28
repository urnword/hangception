// display.h  -- terminal rendering and screen layout functions.
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
// Every screen is a box 78 columns wide (74 columns of content) and at most 30 rows tall.
// A screen is built from sections: showHeader() first, then any of the other show* sections.
#ifndef DISPLAY_H
#define DISPLAY_H

#include "config.h"

bool initDisplay(bool wantColor);          // turn ANSI colors on (false = plain text mode)
void clearScreen();                        // ANSI clear, or blank lines in plain mode

// ---- sections of a screen ----
void showHeader(string rightText);         // title bar, e.g. "Category: Fruits"
void showBoard(int stage, int attempt, string pattern, int candidates, string possible);
void showHistory();                        // uses historyCount() / historyText(i) / historyAnswer(i)
void showQuestion(string text);            // the current question + the answer keys
void showGuess(string name);               // "Is it 'kenya'?" + the answer keys
void showContradiction();                  // no word fits the answers
void showWin(int attemptsUsed, string word);
void showLoss();                           // "You beat me!"
void showEndChoices();                     // 1 play again, 2 main menu

// ---- whole screens (header included) ----
void showMainMenu();                       // 1 Play, 2 Dictionary, 3 Rules, 4 Exit
void showCategoryMenu(string purpose);     // categories + Back
void showRules();
void showDictionaryPage(string categoryName, int page, int pageCount);
void showNotice(string title, string text);
void showGoodbye();

// ---- lines under the box ----
void showMessage(string msg);              // a notice ("" prints an empty line)
void showError(string msg);                // a problem with what the player typed (red)
void showPrompt();                         // "  > " (no newline)

void drawHangman(int stage);               // stage 0 (empty) .. MAX_ATTEMPTS (complete)

#endif
