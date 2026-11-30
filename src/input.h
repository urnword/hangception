// input.h  (owner: Member 3, Person B) -- everything the player TYPES. Only reads.
#ifndef INPUT_H
#define INPUT_H

#include "config.h"

string readLine();                          // P1  one line via getline (never mix with cin >>)
string trimAndLower(string s);              // P1  "  YES " -> "yes"
char   readAnswer();                        // P1  'y', 'n' or 'u'; asks again on bad input
int    readMenuChoice(int low, int high);   // P3  validated menu number
bool   readPlayAgain();                     // P3  true = another game
void   waitForEnter();                      // P3

#endif
