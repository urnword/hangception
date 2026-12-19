// input.cpp  -- reads and cleans what the player types. Never prints.
// The caller (controller) decides what to show when the input is bad.
#include "input.h"
#include <iostream>
#include <cstdlib>

// Read one line. If input has ended (EOF / Ctrl+D / Ctrl+Z), stop the program cleanly.
string readLine() {
    string line;
    if (!getline(cin, line)) exit(0);
    return line;
}

// Remove spaces, tabs and '\r' at both ends and make A-Z lowercase.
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
string readCommand() {
    return trimAndLower(readLine());
}

// y/yes -> 'y', n/no -> 'n', u/undo -> 'u', q/quit -> 'q', anything else -> '?'.
char readAnswer() {
    string s = readCommand();
    if (s == "y" || s == "yes")  return 'y';
    if (s == "n" || s == "no")   return 'n';
    if (s == "u" || s == "undo") return 'u';
    if (s == "q" || s == "quit") return 'q';
    return '?';
}

// A whole number between low and high, or -1 for letters, empty input or out-of-range numbers.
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
void waitForEnter() {
    readLine();
}
