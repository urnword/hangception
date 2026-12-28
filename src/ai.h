// ai.h  -- AI move selection and question scoring interface.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
// Question score = Split_Quality x Tier_Separation x Cooldown x Urgency.
#ifndef AI_H
#define AI_H

#include "config.h"

void aiInit(string names[], int tiers[], int count);   // after a category is loaded
void aiSeed(unsigned int seed);                        // restart the random tie-break
void aiStartGame();                                    // clear AI memory for a new game
void aiNextMove(int pool[], int poolSize, int attempt);// think; fills the 4 variables below
bool aiAnswerFor(int wordIndex);   // would this word answer YES to the current move?
void aiRecordTurn();               // call ONCE at the end of every finished turn
void aiUndoTurn();                 // forget the last recorded turn (undo)
int  aiSimulateGame(int secretIndex); // AI vs. a perfect player: attempts used, -1 = lost

extern bool   aiIsGuess;    // true = guessing a word, false = asking a question
extern string aiText;       // the question sentence, or the guessed word's name
extern int    aiGuessIndex; // index of the guessed word (only when aiIsGuess)
extern string aiReason;     // why the AI chose this move (debugging only)

#endif
