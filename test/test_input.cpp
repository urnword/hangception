// test_input.cpp  (Member 3, Person B) -- type things and see how your input functions react.
// Try: y, YES, "  n ", maybe, empty line, u, 5 in a row of garbage...
// Build: VS Code task "build test" (name: test_input).
#include <iostream>
#include "input.h"
using namespace std;

int main() {
    cout << "readAnswer test (type y / n / u, try bad input too)\n";
    for (int i = 0; i < 3; i++) {
        char a = readAnswer();
        cout << "you gave: " << a << "\n";
    }
    cout << "readMenuChoice(1, 4) test\n";
    int c = readMenuChoice(1, 4);
    cout << "you chose: " << c << "\n";
    cout << "readPlayAgain test\n";
    cout << "play again? " << readPlayAgain() << "\n";
    return 0;
}
