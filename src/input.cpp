// input.cpp  (owner: Member 3, Person B) -- reads and cleans what the player types.
// Rules: use getline only (never mix with cin >>). Report bad input with showMessage().
#include "input.h"
// #include <iostream>   // you will need this
// #include "display.h"  // for showMessage()

// TODO (P1): read one line from the player and return it.
// Hint: getline(cin, line). If input has ended (EOF), stop the program with exit(0) to avoid an endless loop.
string readLine() {
    return "";
}

// TODO (P1): remove spaces at both ends and make the text lowercase. "  YES " -> "yes".
string trimAndLower(string s) {
    return s;
}

// TODO (P1): keep asking until the player types a valid answer.
//   y / yes -> return 'y'      n / no -> return 'n'      u / undo -> return 'u'
//   anything else -> showMessage("Please type y, n, or u") and ask again.
char readAnswer() {
    return 'n';
}

// TODO (P3): read a whole number between low and high (inclusive). Ask again on letters,
// empty input, or out-of-range numbers. Hint: check every character is a digit, then atoi().
int readMenuChoice(int low, int high) {
    return low;
}

// TODO (P3): ask yes/no. Return true for yes.
bool readPlayAgain() {
    return false;
}

// TODO (P3): wait until the player presses Enter.
void waitForEnter() {
}
