// display.cpp  -- terminal rendering and screen layout functions.
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
#include "display.h"
#include "history.h"     // historyCount(), historyText(i), historyAnswer(i)
#include "wordbank.h"    // getWordCount(), getName(i), getCategoryName(i), getAlphabeticalOrder()
#include <iostream>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <csignal>

#ifdef _WIN32
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#ifndef ENABLE_VIRTUAL_TERMINAL_PROCESSING
#define ENABLE_VIRTUAL_TERMINAL_PROCESSING 0x0004
#endif
#endif

static const int INNER = 74;              // content width inside "| " and " |"
static const int LEFT  = 17;              // width of the hangman column on the board
static const int RIGHT = INNER - LEFT;    // width of the text column on the board

static volatile std::sig_atomic_t colorOn = 0;   // 1 = ANSI colors are enabled

static const string RESET  = "\033[0m";
static const string BOLD   = "\033[1m";
static const string DIM    = "\033[2m";
static const string RED    = "\033[31m";
static const string GREEN  = "\033[32m";
static const string YELLOW = "\033[33m";
static const string CYAN   = "\033[36m";

// ---------------------------------------------------------------- colors and setup

// Windows 10+ consoles need "virtual terminal processing" switched on for ANSI colors.
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
static bool enableAnsiColors() {
#ifdef _WIN32
    HANDLE out = GetStdHandle(STD_OUTPUT_HANDLE);
    DWORD mode = 0;
    if (out == INVALID_HANDLE_VALUE || !GetConsoleMode(out, &mode)) return false;
    return SetConsoleMode(out, mode | ENABLE_VIRTUAL_TERMINAL_PROCESSING) != 0;
#else
    return true;
#endif
}

// At program exit: never leave the terminal in a colored state.
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
static void resetAtExit() {
    if (colorOn) cout << RESET;
    cout << "\n" << flush;
}

// Ctrl+C: reset the colors, then stop.
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
static void onInterrupt(int) {
    if (colorOn) fputs("\033[0m", stdout);
    fputs("\n", stdout);
    fflush(stdout);
    std::_Exit(130);
}

// Turn colors on if wanted and possible. Returns true if colors are on.
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
bool initDisplay(bool wantColor) {
    colorOn = (wantColor && enableAnsiColors()) ? 1 : 0;
    atexit(resetAtExit);
    signal(SIGINT, onInterrupt);
    return colorOn != 0;
}

// Wrap text in a color code (only when colors are on).
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
static string paint(string text, string color) {
    if (!colorOn || color == "") return text;
    return color + text + RESET;
}

// Clear the screen: ANSI "clear + home", or enough blank lines to push old text away.
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
void clearScreen() {
    if (colorOn) cout << "\033[2J\033[H";
    else cout << string(30, '\n');
}

// ---------------------------------------------------------------- layout helpers

// Cut or pad text with spaces to exactly 'width' characters.
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
static string fit(string text, int width) {
    if ((int)text.length() > width) return text.substr(0, width);
    return text + string(width - text.length(), ' ');
}

// Number as text.
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
static string num(int n) {
    return to_string(n);
}

// +----------...----------+  (78 characters)
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
static void printBorder() {
    cout << "+" << string(INNER + 2, '-') << "+\n";
}

// | text in one color                                                        |
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
static void printRow(string text, string color) {
    cout << "| " << paint(fit(text, INNER), color) << " |\n";
}

// | left text (color)                                         right text (color) |
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
static void printSplitRow(string left, string leftColor, string right, string rightColor) {
    int gap = INNER - (int)right.length();
    cout << "| " << paint(fit(left, gap), leftColor) << paint(right, rightColor) << " |\n";
}

// Split text into lines of at most widths[k] characters, breaking at spaces.
// Returns the number of lines (at most maxLines; the last line ends in "..." if cut).
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
static int wrapText(string text, const int widths[], int maxLines, string lines[]) {
    int count = 0;
    while (text.length() > 0 && count < maxLines) {
        int width = widths[count];
        if ((int)text.length() <= width) { lines[count++] = text; text = ""; break; }
        int cut = (int)text.rfind(' ', width);
        if (cut <= 0) cut = width;
        lines[count++] = text.substr(0, cut);
        text = text.substr(cut);
        while (text.length() > 0 && text[0] == ' ') text = text.substr(1);
    }
    if (text.length() > 0) {
        string last = fit(lines[count - 1], widths[count - 1] - 4);
        while (last.length() > 0 && last[last.length() - 1] == ' ') last = last.substr(0, last.length() - 1);
        lines[count - 1] = last + " ...";
    }
    return count;
}

// Print a paragraph wrapped over full-width rows, indented by two spaces.
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
static void printParagraph(string text, string color) {
    int widths[8] = { INNER - 2, INNER - 2, INNER - 2, INNER - 2, INNER - 2, INNER - 2, INNER - 2, INNER - 2 };
    string lines[8];
    int count = wrapText(text, widths, 8, lines);
    for (int i = 0; i < count; i++) printRow("  " + lines[i], color);
}

// ---------------------------------------------------------------- hangman

// Fill rows[0..6] with the gallows picture for 'stage' (0 = empty, 9 = complete).
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
static void buildHangman(int stage, string rows[7]) {
    for (int r = 0; r < 7; r++) rows[r] = "         ";
    if (stage >= 1) rows[6] = "=========";                       // ground
    if (stage >= 2) { for (int r = 1; r <= 5; r++) rows[r][6] = '|'; rows[0][6] = '+'; } // pole
    if (stage >= 3) { rows[0] = "  +---+  "; rows[1][2] = '|'; } // beam + rope
    if (stage >= 4) rows[2][2] = 'O';                            // head
    if (stage >= 5) rows[3][2] = '|';                            // body
    if (stage >= 6) rows[3][1] = '/';                            // left arm
    if (stage >= 7) rows[3][3] = '\\';                           // right arm
    if (stage >= 8) rows[4][1] = '/';                            // left leg
    if (stage >= 9) rows[4][3] = '\\';                           // right leg
}

// Print the hangman on its own (stage is clamped to 0..9).
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
void drawHangman(int stage) {
    string rows[7];
    buildHangman(stage < 0 ? 0 : (stage > 9 ? 9 : stage), rows);
    for (int r = 0; r < 7; r++) cout << "  " << rows[r] << "\n";
}

// ---------------------------------------------------------------- game screen sections

// Title bar: name of the game on the left, rightText on the right.
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
void showHeader(string rightText) {
    printBorder();
    printSplitRow("REVERSE HANGMAN", BOLD + CYAN, rightText, "");
    printBorder();
}

// "Attempt 4 of 9  [####.....]"
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
static string attemptBar(int attempt) {
    int filled = attempt > MAX_ATTEMPTS ? MAX_ATTEMPTS : attempt;
    return "Attempt " + num(attempt) + " of " + num(MAX_ATTEMPTS) + "  [" +
           string(filled, '#') + string(MAX_ATTEMPTS - filled, '.') + "]";
}

// Hangman on the left; attempts, word pattern and candidates on the right.
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
void showBoard(int stage, int attempt, string pattern, int candidates, string possible) {
    string art[7], text[7];
    buildHangman(stage < 0 ? 0 : (stage > 9 ? 9 : stage), art);
    text[0] = attemptBar(attempt);
    text[2] = "Word:  " + pattern;
    text[3] = "Candidates left: " + num(candidates);
    if (possible != "") {
        int widths[3] = { RIGHT - 16, RIGHT, RIGHT };
        string lines[3];
        int count = wrapText(possible, widths, 3, lines);
        text[4] = "Still possible: " + lines[0];
        for (int i = 1; i < count; i++) text[4 + i] = lines[i];
    }
    for (int r = 0; r < 7; r++) printRow("  " + fit(art[r], LEFT - 2) + text[r], "");
    printBorder();
}

// "History" and one line per finished turn: question (dim) and answer (green/red).
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
void showHistory() {
    printRow("History", BOLD);
    if (historyCount() == 0) printRow("  (nothing asked yet)", DIM);
    for (int i = 0; i < historyCount(); i++) {
        string number = (i + 1 < 10 ? " " : "") + num(i + 1) + ". ";
        string left = " " + number + fit(historyText(i), INNER - 9);
        bool yes = historyAnswer(i);
        printSplitRow(left, DIM, yes ? "yes " : "no  ", yes ? GREEN : RED);
    }
    printBorder();
}

// The keys the player can press during a turn.
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
static void printAnswerKeys() {
    printRow("  [y] yes   [n] no   [u] undo   [q] quit to menu", "");
}

// The current question (yellow) + keys.
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
void showQuestion(string text) {
    printRow("  " + text, BOLD + YELLOW);
    printAnswerKeys();
    printBorder();
}

// The current guess (yellow) + keys.
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
void showGuess(string name) {
    printRow("  Is it '" + name + "'?", BOLD + YELLOW);
    printAnswerKeys();
    printBorder();
}

// No word in the list fits every answer.
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
void showContradiction() {
    printRow("  No word fits your answers.", BOLD + RED);
    printRow("  Did you answer something by mistake?", "");
    printRow("  [u] undo my last answer   [q] quit to menu", "");
    printBorder();
}

// "I got it in N attempts!" + the word.
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
void showWin(int attemptsUsed, string word) {
    char line[80];
    strncpy(line, "  I got it in ", sizeof(line) - 1);
    line[sizeof(line) - 1] = '\0';
    strncat(line, num(attemptsUsed).c_str(), sizeof(line) - strlen(line) - 1);
    strncat(line, attemptsUsed == 1 ? " attempt!" : " attempts!", sizeof(line) - strlen(line) - 1);
    printRow(line, BOLD + GREEN);
    printRow("  Your word was: " + word, GREEN);
    printBorder();
}

// "You beat me!" (the board above still lists the words that were left).
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
void showLoss() {
    printRow("  You beat me! I could not find your word in " + num(MAX_ATTEMPTS) + " attempts.",
             BOLD + RED);
    printBorder();
}

// What to do after a game.
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
void showEndChoices() {
    printRow("  1  Play again (same category)     2  Main menu", "");
    printBorder();
}

// ---------------------------------------------------------------- whole screens

// Main menu: hangman on the left, the choices on the right.
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
void showMainMenu() {
    showHeader("Main menu");
    string art[7];
    buildHangman(9, art);
    string text[7] = {
        "Think of a secret word. I will try to find it",
        "in " + num(MAX_ATTEMPTS) + " attempts or less, asking about its spelling.",
        "",
        "1  Play",
        "2  Dictionary",
        "3  Rules",
        "4  Exit"
    };
    for (int r = 0; r < 7; r++) printRow("  " + fit(art[r], LEFT - 2) + text[r], r >= 3 ? BOLD : "");
    printBorder();
}

// List the categories, plus Back.
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
void showCategoryMenu(string purpose) {
    showHeader(purpose);
    printRow("", "");
    printRow("  Choose a category:", "");
    printRow("", "");
    int count = getCategoryCount();
    for (int i = 0; i < count; i++) printRow("    " + num(i + 1) + "  " + getCategoryName(i), BOLD);
    printRow("    " + num(count + 1) + "  Back", "");
    printRow("", "");
    printBorder();
}

// How to play.
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
void showRules() {
    showHeader("Rules");
    printRow("HOW TO PLAY", BOLD);
    printRow(" 1. Pick a category, then secretly think of ONE word from it.", "");
    printRow("    Not sure which words count? Look in the Dictionary.", "");
    printRow(" 2. I ask yes/no questions about how your word is SPELLED:", "");
    printRow("    its length, its vowels, its letters and its first letter.", "");
    printRow(" 3. Sometimes I guess a word. Answer y if I got it right.", "");
    printRow(" 4. Every question or guess costs me 1 attempt. I have " + num(MAX_ATTEMPTS) + ".", "");
    printRow(" 5. If I name your word within " + num(MAX_ATTEMPTS) + " attempts, I win.", "");
    printRow("    If I run out of attempts, YOU win!", "");
    printRow("", "");
    printRow("KEYS", BOLD);
    printRow(" y = yes    n = no    u = undo your previous answer    q = quit to menu", "");
    printRow("", "");
    printRow("TIPS", BOLD);
    printRow(" - Vowels are A, E, I, O and U. Y does not count as a vowel.", "");
    printRow(" - Never type your word. I only need your yes/no answers.", "");
    printBorder();
}

// One page (up to 40 words) of the dictionary, sorted A-Z, in 4 columns of 10.
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
void showDictionaryPage(string categoryName, int page, int pageCount) {
    showHeader("Dictionary: " + categoryName);
    int order[MAX_WORDS];
    getAlphabeticalOrder(order);
    int total = getWordCount();
    printRow(num(total) + " words, sorted A-Z.  Page " + num(page + 1) + " of " + num(pageCount), DIM);
    printRow("", "");
    int first = page * 40;
    for (int row = 0; row < 10; row++) {
        string line = "";
        for (int col = 0; col < 4; col++) {
            int k = first + col * 10 + row;
            if (k < total) line += fit((k + 1 < 100 ? " " : "") + num(k + 1) + ". " + getName(order[k]), 18);
        }
        printRow(line, "");
    }
    printBorder();
}

// A box with a title and a wrapped notice text (yellow).
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
void showNotice(string title, string text) {
    showHeader(title);
    printRow("", "");
    printParagraph(text, YELLOW);
    printRow("", "");
    printBorder();
}

// Shown when the player chooses Exit.
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
void showGoodbye() {
    showHeader("");
    printRow("  Thanks for playing Reverse Hangman. Bye!", BOLD + GREEN);
    printBorder();
}

// ---------------------------------------------------------------- lines under the box

// A notice line ("" = empty line, keeps the layout steady).
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
void showMessage(string msg) {
    cout << "  " << msg << "\n";
}

// A red line about bad input.
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
void showError(string msg) {
    cout << "  " << paint(msg, RED) << "\n";
}

// The input prompt.
// Author: MUHAMMAD AIMAN DANIAL BIN MANTASAN (B152610361)
void showPrompt() {
    cout << "  > " << flush;
}
