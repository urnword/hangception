// ai.h  (owner: Member 1 - Algorithm & QC)
// The AI is a BLACK BOX. Teammates only use the functions below.
// Until the real AI is ready, ai.cpp is a simple DUMMY that asks a fixed list of questions.
#ifndef AI_H
#define AI_H

#include "config.h"

void aiInit(string names[], int tiers[], int count);   // once at startup
void aiStartGame();                                    // clear AI memory for a new game
void aiNextMove(int pool[], int poolSize, int attempt);// think; fills the 4 variables below
bool aiAnswerFor(int wordIndex);   // would this word answer YES to the question just asked?
void aiRecordTurn();               // call ONCE at the end of every finished turn
void aiUndoTurn();                 // forget the last recorded turn (undo)

extern bool   aiIsGuess;    // true = guessing a word, false = asking a question
extern string aiText;       // the question sentence, or the guessed word's name
extern int    aiGuessIndex; // index of the guessed word (only when aiIsGuess)
extern string aiReason;     // why the AI chose this move (debugging only)

#endif
