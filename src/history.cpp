// history.cpp  (owner: Member 3, Person B) -- question history + undo snapshots.
#include "history.h"
#include "state.h"      // pool, poolSize, attempt

// History of the turns already finished (shown on screen).
string histTexts[MAX_ATTEMPTS + 2];
bool   histAnswers[MAX_ATTEMPTS + 2];
int    histCount = 0;

// Undo: one saved copy of the pool per turn (row number = turn number).
int snapshots[MAX_ATTEMPTS + 2][MAX_WORDS];
int snapshotSizes[MAX_ATTEMPTS + 2];      // how many words each saved pool had (-1 = nothing saved)

// TODO (P3): histCount = 0, and set every snapshotSizes[i] to -1.
void clearHistory() {
}

// TODO (P3): store text and answer at position histCount, then histCount++.
void addHistory(string text, bool answer) {
}

// TODO (P3): histCount-- if there is at least one entry.
void removeLastHistory() {
}

// TODO (P3): return histCount.
int historyCount() {
    return 0;
}

// TODO (P3): return the i-th text ("" if i is out of range).
string historyText(int i) {
    return "";
}

// TODO (P3): return the i-th answer (false if i is out of range).
bool historyAnswer(int i) {
    return false;
}

// TODO (P3): copy pool[0 .. poolSize-1] into snapshots[attempt], and store poolSize in snapshotSizes[attempt].
// Called at the START of every turn, before the player answers.
void saveSnapshot() {
}

// TODO (P3): if turn is outside 1..MAX_ATTEMPTS, or snapshotSizes[turn] < 0, return false.
// Otherwise copy snapshots[turn] back into pool, set poolSize = snapshotSizes[turn], return true.
bool restoreSnapshot(int turn) {
    return false;
}
