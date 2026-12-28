// state.h  -- the shared game variables.
// Author: NURUL ADJEERAH BINTI MOHD ZAWAWI (B152610315)
#ifndef STATE_H
#define STATE_H

#include "config.h"

extern int pool[MAX_WORDS];   // indices of the words still possible
extern int poolSize;          // how many are still possible
extern int attempt;           // current turn, starts at 1
extern int category;          // index of the chosen category (see wordbank.h)

#endif
