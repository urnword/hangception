// history.h  (owner: Member 3, Person B) -- past questions + undo snapshots.
// Author: TASNIM AHMED RASHA (B152610483)
#ifndef HISTORY_H
#define HISTORY_H

#include "config.h"

void   clearHistory();                          // P3
void   addHistory(string text, bool answer);    // P3  store one question/guess + the answer
void   removeLastHistory();                     // P3
int    historyCount();                          // P3
string historyText(int i);                      // P3
bool   historyAnswer(int i);                    // P3  true = yes

void   saveSnapshot();                          // P3  save pool + poolSize under the current attempt
bool   restoreSnapshot(int turn);               // P3  copy that turn's pool back; false if none saved

#endif
