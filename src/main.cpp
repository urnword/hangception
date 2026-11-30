// main.cpp  (owner: Member 1) -- start-up only. Do not add game logic here.
#include <iostream>
#include <cstdlib>
#include <ctime>
#include "config.h"
#include "wordbank.h"
#include "ai.h"
#include "controller.h"
using namespace std;

int main() {
    srand((unsigned)time(0));                 // random tie-break in the real AI

    if (!loadWordFile("data/words.txt")) {    // file missing? use the built-in list
        loadDefaultWords();
    }
    if (wordCount == 0) {
        cout << "No words loaded.\n";
        return 1;
    }

    aiInit(wordNames, wordTiers, wordCount);  // the AI builds its own data
    runProgram();                             // menu loop (Person A's controller)
    return 0;
}
