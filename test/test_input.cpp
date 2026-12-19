// test_input.cpp  -- tests input cleaning, yes/no/undo/quit answers and menu numbers.
// Build: g++ -std=c++11 -O2 -Wall -Wextra -Isrc test/test_input.cpp src/input.cpp -o test_input
#include <iostream>
#include "input.h"
using namespace std;

// Check trimAndLower directly, then read sample answers and a menu choice from stdin.
int main() {
    cout << "trimAndLower(\"  YES\\r \") = [" << trimAndLower("  YES\r ") << "] (expect [yes])\n";
    cout << "readAnswer test (3 lines, try y / YES / n / u / q / garbage):\n";
    for (int i = 0; i < 3; i++) {
        char a = readAnswer();
        cout << "  got: " << a << "\n";
    }
    cout << "readMenuChoice(1, 4) test:\n";
    int c = readMenuChoice(1, 4);
    cout << "  chose: " << c << "\n";
    return 0;
}
