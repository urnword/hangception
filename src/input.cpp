// input.cpp  -- reads and cleans player input from stdin.
// Author: TASNIM AHMED RASHA (B152610483)
#include "input.h"
#include <iostream>
#include <cstdlib>
#include <cstring>

// Read one line. If input has ended (EOF / Ctrl+D / Ctrl+Z), stop the program cleanly.
// Author: TASNIM AHMED RASHA (B152610483)
string readLine() {
    string line;
    if (!getline(cin, line)) exit(0);
    return line;
}

// Remove spaces, tabs and '\r' at both ends and make A-Z lowercase.
// Author: TASNIM AHMED RASHA (B152610483)
string trimAndLower(string s) {
    int start = 0;
    int end = (int)s.length() - 1;
    while (start <= end && (s[start] == ' ' || s[start] == '\t' || s[start] == '\r')) start++;
    while (end >= start && (s[end] == ' ' || s[end] == '\t' || s[end] == '\r')) end--;
    string out = "";
    for (int i = start; i <= end; i++) {
        char c = s[i];
        if (c >= 'A' && c <= 'Z') c = c - 'A' + 'a';
        out += c;
    }
    return out;
}

// One cleaned-up line.
// Author: TASNIM AHMED RASHA (B152610483)
string readCommand() {
    return trimAndLower(readLine());
}

// y/yes -> 'y', n/no -> 'n', u/undo -> 'u', q/quit -> 'q', anything else -> '?'.
// Author: TASNIM AHMED RASHA (B152610483)
char readAnswer() {
    string s = readCommand();
    char buf[16];
    strncpy(buf, s.c_str(), sizeof(buf) - 1);
    buf[sizeof(buf) - 1] = '\0';
    if (strcmp(buf, "y") == 0 || strcmp(buf, "yes") == 0)  return 'y';
    if (strcmp(buf, "n") == 0 || strcmp(buf, "no") == 0)   return 'n';
    if (strcmp(buf, "u") == 0 || strcmp(buf, "undo") == 0) return 'u';
    if (strcmp(buf, "q") == 0 || strcmp(buf, "quit") == 0) return 'q';
    return '?';
}

// A whole number between low and high, or -1 for letters, empty input or out-of-range numbers.
// Author: TASNIM AHMED RASHA (B152610483)
int readMenuChoice(int low, int high) {
    string s = readCommand();
    if (s.length() == 0 || s.length() > 4) return -1;
    for (int i = 0; i < (int)s.length(); i++) {
        if (s[i] < '0' || s[i] > '9') return -1;
    }
    int number = atoi(s.c_str());
    if (number < low || number > high) return -1;
    return number;
}

// Wait until the player presses Enter.
// Author: TASNIM AHMED RASHA (B152610483)
void waitForEnter() {
    readLine();
}
