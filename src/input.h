// input.h  -- player input reading and validation.
// Author: TASNIM AHMED RASHA (B152610483)
#ifndef INPUT_H
#define INPUT_H

#include "config.h"

string readLine();                          // one line; ends the program cleanly on EOF
string trimAndLower(string s);              // "  YES " -> "yes"
string readCommand();                       // readLine() + trimAndLower()
char   readAnswer();                        // 'y', 'n', 'u', 'q', or '?' for bad input
int    readMenuChoice(int low, int high);   // number in low..high, or -1 for bad input
void   waitForEnter();                      // read (and ignore) one line

#endif
