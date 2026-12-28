// main.cpp  -- start-up only: command-line flags, then the menu (or the --sim report).
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
#include <iostream>
#include <cstdio>
#include <cstdlib>
#include <ctime>
#include "config.h"
#include "wordbank.h"
#include "ai.h"
#include "display.h"
#include "controller.h"
#include "json_mode.h"
using namespace std;

const int SIM_RUNS = 5;   // --sim plays every word this many times (seeds base .. base+4)

// Print the command-line help.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static void printHelp() {
    cout << "Reverse Hangman - think of a word, the computer finds it.\n\n"
         << "Usage: game [options]\n"
         << "  --json            JSON Lines protocol over stdin/stdout (for UI frontends)\n"
         << "  --data-dir <path> path to the data directory containing category word lists\n"
         << "  --sim <category>  AI plays every word of the category " << SIM_RUNS
         << " times, prints stats\n"
         << "  --seed N          fixed random seed (repeatable games / simulations)\n"
         << "  --no-color        plain text, no ANSI colors (also: NO_COLOR=1)\n"
         << "  --help            show this help\n\n"
         << "Categories:";
    for (int i = 0; i < getCategoryCount(); i++) cout << " " << getCategoryName(i);
    cout << "\n";
}

// "8.25" style number with 2 decimals.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static string twoDecimals(double value) {
    char text[32];
    snprintf(text, sizeof(text), "%.2f", value);
    return text;
}

// Add spaces until the text is 'width' characters long.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static string padRight(string text, int width) {
    while ((int)text.length() < width) text += ' ';
    return text;
}

// Print the attempts distribution (1..MAX, then lost games).
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static void printDistribution(int counts[], int lost) {
    cout << "Distribution:";
    for (int a = 1; a <= MAX_ATTEMPTS; a++) cout << "  " << a << ":" << counts[a];
    cout << "  lost:" << lost << "\n";
}

// Print the 10 words with the highest average attempts (a loss counts as MAX_ATTEMPTS + 1).
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static void printHardest(int totals[], int losses[]) {
    bool used[MAX_WORDS] = { false };
    cout << "Hardest words (average attempts, a loss counts as " << MAX_ATTEMPTS + 1 << "):\n";
    for (int rank = 1; rank <= 10 && rank <= wordCount; rank++) {
        int best = -1;
        for (int i = 0; i < wordCount; i++) {
            if (!used[i] && (best < 0 || totals[i] > totals[best])) best = i;
        }
        used[best] = true;
        cout << "  " << (rank < 10 ? " " : "") << rank << ". " << padRight(wordNames[best], 14)
             << "tier " << wordTiers[best] << "  avg " << twoDecimals(totals[best] / (double)SIM_RUNS)
             << "  lost " << losses[best] << "/" << SIM_RUNS << "\n";
    }
}

// --sim: the AI plays every word SIM_RUNS times with seeds base .. base+SIM_RUNS-1.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static int runSimulation(string name, unsigned int baseSeed) {
    int cat = findCategory(name);
    if (cat < 0) { cout << "Unknown category: " << name << "\n"; return 1; }
    loadCategory(cat);
    if (getLoadWarning() != "") cout << "Warning: " << getLoadWarning() << "\n";
    aiInit(wordNames, wordTiers, wordCount);

    int counts[MAX_ATTEMPTS + 1] = { 0 };
    int totals[MAX_WORDS] = { 0 }, losses[MAX_WORDS] = { 0 };
    int wins = 0, lost = 0, winAttempts = 0, worst = 0;
    for (int run = 0; run < SIM_RUNS; run++) {
        for (int w = 0; w < wordCount; w++) {
            aiSeed(baseSeed + (unsigned int)run);
            int used = aiSimulateGame(w);
            if (used < 0) { lost++; losses[w]++; totals[w] += MAX_ATTEMPTS + 1; continue; }
            wins++; winAttempts += used; counts[used]++; totals[w] += used;
            if (used > worst) worst = used;
        }
    }
    int games = wins + lost;
    cout << "Category: " << getCategoryName(cat) << " (" << wordCount << " words x " << SIM_RUNS
         << " seeds = " << games << " games, MAX_ATTEMPTS = " << MAX_ATTEMPTS
         << ", seeds " << baseSeed << ".." << baseSeed + SIM_RUNS - 1 << ")\n";
    cout << "Win rate:       " << twoDecimals(100.0 * wins / games) << "% (" << wins << "/" << games << ")\n";
    cout << "Average (wins): " << (wins > 0 ? twoDecimals(winAttempts / (double)wins) : "-") << " attempts\n";
    cout << "Worst case:     " << (lost > 0 ? "lost " + to_string(lost) + " game(s)"
                                            : to_string(worst) + " attempts") << "\n";
    printDistribution(counts, lost);
    printHardest(totals, losses);
    return 0;
}

// Parse a non-negative integer seed from text. False if empty or not digits.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static bool parseSeed(string text, unsigned int& out) {
    if (text.length() == 0 || text.length() > 10) return false;
    for (int i = 0; i < (int)text.length(); i++) {
        if (text[i] < '0' || text[i] > '9') return false;
    }
    unsigned long value = strtoul(text.c_str(), 0, 10);
    out = (unsigned int)value;
    return true;
}

// True if the NO_COLOR environment variable is set to something.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static bool noColorEnv() {
    const char* value = getenv("NO_COLOR");
    return value != 0 && value[0] != '\0';
}

// Read the flags, then start the simulation or the game.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
int main(int argc, char* argv[]) {
    if (argc > 0) setProgramPath(argv[0]);
    bool color = !noColorEnv();
    bool jsonMode = false;
    bool haveSeed = false;
    unsigned int seed = 0;
    string simCategory = "";
    string dataDir = "";

    for (int i = 1; i < argc; i++) {
        string arg = argv[i];
        if (arg == "--help" || arg == "-h") { printHelp(); return 0; }
        else if (arg == "--no-color") color = false;
        else if (arg == "--json") jsonMode = true;
        else if (arg == "--data-dir" && i + 1 < argc) dataDir = argv[++i];
        else if (arg == "--seed" && i + 1 < argc && parseSeed(argv[i + 1], seed)) { i++; haveSeed = true; }
        else if (arg == "--sim" && i + 1 < argc) simCategory = argv[++i];
        else { cout << "Unknown or invalid option: " << arg << "\n\n"; printHelp(); return 1; }
    }

    if (dataDir != "") setDataDir(dataDir);

    if (jsonMode) {
        aiSeed(haveSeed ? seed : (unsigned int)time(0));
        return runJsonMode();
    }

    if (simCategory != "") return runSimulation(simCategory, haveSeed ? seed : 1);

    aiSeed(haveSeed ? seed : (unsigned int)time(0));   // random tie-break between equal questions
    initDisplay(color);
    runProgram();
    return 0;
}
