// test_ai.cpp  (Member 1) -- self-play simulation for quality control.
// The AI plays against a pretend player who has a secret word in mind.
// Build: VS Code task "build test" (name: test_ai).
#include <iostream>
#include "ai.h"
#include "wordbank.h"
using namespace std;

// TODO (Member 1): play one full game against secret word 'secretIndex' using ai.h only.
// Return the attempts used, or -1 if the AI runs out of attempts.
// Hint: the pretend player answers a question with  aiAnswerFor(secretIndex).
int simulateGame(int secretIndex) {
    return -1;
}

// TODO (Member 1): run simulateGame for every word, print win rate, average attempts, worst case.
void runAllSimulations() {
}

int main() {
    loadDefaultWords();
    aiInit(wordNames, wordTiers, wordCount);
    runAllSimulations();
    return 0;
}
