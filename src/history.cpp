// history.cpp  -- question history (shown on screen) + one pool snapshot per turn (undo).
// Author: TASNIM AHMED RASHA (B152610483)
#include "history.h"
#include "state.h"      // pool, poolSize, attempt

// History of the turns already finished.
string histTexts[MAX_ATTEMPTS + 2];
bool   histAnswers[MAX_ATTEMPTS + 2];
int    histCount = 0;

// Undo: one saved copy of the pool per turn (row number = turn number).
int snapshots[MAX_ATTEMPTS + 2][MAX_WORDS];
int snapshotSizes[MAX_ATTEMPTS + 2];      // how many words each saved pool had (-1 = nothing saved)

// Empty the history and forget every snapshot.
// Author: TASNIM AHMED RASHA (B152610483)
void clearHistory() {
    histCount = 0;
    for (int i = 0; i < MAX_ATTEMPTS + 2; i++) snapshotSizes[i] = -1;
}

// Store one question/guess and the player's answer.
// Author: TASNIM AHMED RASHA (B152610483)
void addHistory(string text, bool answer) {
    if (histCount >= MAX_ATTEMPTS + 2) return;
    histTexts[histCount] = text;
    histAnswers[histCount] = answer;
    histCount++;
}

// Drop the newest entry (if there is one).
// Author: TASNIM AHMED RASHA (B152610483)
void removeLastHistory() {
    if (histCount > 0) histCount--;
}

// Number of entries.
// Author: TASNIM AHMED RASHA (B152610483)
int historyCount() {
    return histCount;
}

// The i-th text ("" if out of range).
// Author: TASNIM AHMED RASHA (B152610483)
string historyText(int i) {
    if (i < 0 || i >= histCount) return "";
    return histTexts[i];
}

// The i-th answer (false if out of range).
// Author: TASNIM AHMED RASHA (B152610483)
bool historyAnswer(int i) {
    if (i < 0 || i >= histCount) return false;
    return histAnswers[i];
}

// Save the pool under the current attempt number. Called at the START of every turn.
// Author: TASNIM AHMED RASHA (B152610483)
void saveSnapshot() {
    if (attempt < 1 || attempt > MAX_ATTEMPTS) return;
    for (int i = 0; i < poolSize; i++) snapshots[attempt][i] = pool[i];
    snapshotSizes[attempt] = poolSize;
}

// Copy the pool saved for 'turn' back. False if nothing was saved for that turn.
// Author: TASNIM AHMED RASHA (B152610483)
bool restoreSnapshot(int turn) {
    if (turn < 1 || turn > MAX_ATTEMPTS || snapshotSizes[turn] < 0) return false;
    poolSize = snapshotSizes[turn];
    for (int i = 0; i < poolSize; i++) pool[i] = snapshots[turn][i];
    return true;
}
