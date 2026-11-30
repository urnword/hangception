// display.cpp  (owner: Member 4 - Interface & Presentation)
// ONLY printing here. Never read input. Never decide game logic.
// Every stub below prints a "[TODO]" line so the scaffold visibly runs. Replace each one.
#include "display.h"
#include "history.h"     // historyCount(), historyText(i), historyAnswer(i)
#include "wordbank.h"    // getWordCount(), getName(i)
#include <iostream>

// TODO (P1): print ~25 blank lines. (No system("cls"), it only works on some computers.)
void clearScreen() {
    cout << "[TODO] clearScreen\n";
}

// TODO (P1): show "Attempt n of 9", the question, and the choices (y / n / u = undo).
void showQuestion(string text, int attempt) {
    cout << "[TODO] showQuestion: " << text << " (attempt " << attempt << ")\n";
}

// TODO (P1): show "Is it <name>?" and the choices.
void showGuess(string name, int attempt) {
    cout << "[TODO] showGuess: " << name << " (attempt " << attempt << ")\n";
}

// TODO (P1): "Attempt 3 of 9" plus a bar like [###......] (one # per attempt, MAX_ATTEMPTS slots).
void showAttempts(int attempt) {
    cout << "[TODO] showAttempts: " << attempt << "\n";
}

// TODO (P1): win screen with how many attempts the AI used.
void showWin(int attemptsUsed) {
    cout << "[TODO] showWin: " << attemptsUsed << "\n";
}

// TODO (P1): "you beat me" screen.
void showLoss() {
    cout << "[TODO] showLoss\n";
}

// TODO (P1): print the message on its own line.
void showMessage(string msg) {
    cout << msg << "\n";
}

// TODO (P3)
void showTitle() {
    cout << "[TODO] showTitle\n";
}

// TODO (P3): 1 Play, 2 Dictionary, 3 Rules, 4 Exit.
void showMainMenu() {
    cout << "[TODO] showMainMenu\n";
}

// TODO (P3): short explanation of how the game works.
void showRules() {
    cout << "[TODO] showRules\n";
}

// TODO (P3): list every word using getWordCount() and getName(i).
void showDictionary() {
    cout << "[TODO] showDictionary\n";
}

// TODO (P3): print nothing if empty, else "History:" then "1. <text>  yes/no" for each entry.
void showHistory() {
    cout << "[TODO] showHistory\n";
}

// TODO (P3): ASCII art, stage 0 (empty) up to MAX_ATTEMPTS (complete).
// Hint: string stages[10]; each string is one whole picture with \n between lines; print stages[stage].
void drawHangman(int stage) {
    cout << "[TODO] drawHangman: stage " << stage << "\n";
}

// TODO (P3): "No word fits your answers. Did you answer something by mistake?"
void showContradiction() {
    cout << "[TODO] showContradiction\n";
}
