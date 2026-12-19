// wordbank.cpp  -- categories, word loading, and word facts.
#include "wordbank.h"
#include <fstream>

string wordNames[MAX_WORDS];
int    wordTiers[MAX_WORDS];
int    wordCount = 0;

// ---------------------------------------------------------------- categories

// THE CATEGORY TABLE. To add a category: add one line here and one file in data/.
// Each line is { display name, data file name }.
static string categoryTable[][2] = {
    { "Fruits",    "fruits.txt"    },
    { "Countries", "countries.txt" },
};
static const int CATEGORY_COUNT = sizeof(categoryTable) / sizeof(categoryTable[0]);

static string programDir  = "";   // folder of the executable, with a trailing slash
static string loadWarning = "";   // problems found by the last load

// How many categories exist.
int getCategoryCount() {
    return CATEGORY_COUNT;
}

// Display name of a category, "" if out of range.
string getCategoryName(int category) {
    if (category < 0 || category >= CATEGORY_COUNT) return "";
    return categoryTable[category][0];
}

// Find a category by name, ignoring case. -1 if unknown.
int findCategory(string name) {
    name = cleanWord(name);
    for (int i = 0; i < CATEGORY_COUNT; i++) {
        if (cleanWord(categoryTable[i][0]) == name) return i;
    }
    return -1;
}

// Keep the folder part of argv[0] ("C:\games\game.exe" -> "C:\games\").
void setProgramPath(string argv0) {
    size_t slash = argv0.find_last_of("/\\");
    if (slash == string::npos) programDir = "";
    else programDir = argv0.substr(0, slash + 1);
}

// Problems from the last loadCategory / loadWordFile call ("" = none).
string getLoadWarning() {
    return loadWarning;
}

// Try the exe folder, then ./data, then ../data. Fall back to the built-in list.
bool loadCategory(int category) {
    string file = categoryTable[category][1];
    string places[3] = { programDir + "data/" + file, "data/" + file, "../data/" + file };
    for (int i = 0; i < 3; i++) {
        if (loadWordFile(places[i])) return true;
    }
    loadDefaultWords();
    loadWarning = "Could not find data/" + file + " (or it has no valid words). "
                  "Using the built-in list of 20 fruits instead.";
    return false;
}

// ---------------------------------------------------------------- loading

// Built-in fallback data. Keep this ORDER (earlier = more popular inside each tier).
void loadDefaultWords() {
    string names[20] = {
        "apple", "banana", "orange", "strawberry", "grape", "mango", "watermelon", "pineapple",
        "lemon", "cherry", "peach", "blueberry", "pear", "coconut", "kiwi", "plum",
        "papaya", "lychee", "guava", "apricot"
    };
    int tiers[20] = { 1,1,1,1,1,1,1,1, 2,2,2,2,2,2,2,2, 3,3,3,3 };

    wordCount = 20;
    for (int i = 0; i < wordCount; i++) {
        wordNames[i] = names[i];
        wordTiers[i] = tiers[i];
    }
}

// Turn a number into text without needing C++ streams.
static string numberText(int n) {
    if (n == 0) return "0";
    string s = "";
    while (n > 0) {
        s = char('0' + n % 10) + s;
        n = n / 10;
    }
    return s;
}

// True if the line has nothing but spaces, tabs or '\r'.
static bool isBlankLine(string line) {
    return cleanWord(line) == "";
}

// Read "name,tier" lines. Skips bad lines and stops at MAX_WORDS. True if any word loaded.
bool loadWordFile(string path) {
    ifstream file(path.c_str());
    if (!file) return false;

    wordCount = 0;
    loadWarning = "";
    int badLines = 0;
    bool tooMany = false;
    string line;
    while (getline(file, line)) {
        if (isBlankLine(line)) continue;
        string name = cleanWord(getNameFromLine(line));
        int tier = getTierFromLine(line);
        if (!isValidWord(name) || tier == 0 || isDuplicate(name)) {
            badLines++;
            continue;
        }
        if (wordCount == MAX_WORDS) {
            tooMany = true;
            break;
        }
        wordNames[wordCount] = name;
        wordTiers[wordCount] = tier;
        wordCount++;
    }

    if (tooMany) loadWarning = "More than " + numberText(MAX_WORDS) + " words in " + path +
                               ". Only the first " + numberText(MAX_WORDS) + " were loaded.";
    if (tooMany && badLines > 0) loadWarning += " ";
    if (badLines > 0) loadWarning += numberText(badLines) + " bad line(s) skipped in " + path + ".";
    return wordCount > 0;
}

// "apple,1" -> "apple". If there is no comma, return the whole line.
string getNameFromLine(string line) {
    size_t comma = line.find(',');
    if (comma == string::npos) return line;
    return line.substr(0, comma);
}

// "apple,1" -> 1. Returns 0 if the comma or tier is missing, or the tier is not 1, 2 or 3.
int getTierFromLine(string line) {
    size_t comma = line.find(',');
    if (comma == string::npos) return 0;
    string tier = cleanWord(line.substr(comma + 1));
    if (tier == "1") return 1;
    if (tier == "2") return 2;
    if (tier == "3") return 3;
    return 0;
}

// True for space, tab, carriage return and newline.
static bool isSpaceChar(char c) {
    return c == ' ' || c == '\t' || c == '\r' || c == '\n';
}

// Remove spaces/tabs/'\r' at both ends and make A-Z lowercase.
string cleanWord(string s) {
    int start = 0;
    int end = (int)s.length() - 1;
    while (start <= end && isSpaceChar(s[start])) start++;
    while (end >= start && isSpaceChar(s[end])) end--;
    string out = "";
    for (int i = start; i <= end; i++) {
        char c = s[i];
        if (c >= 'A' && c <= 'Z') c = c - 'A' + 'a';
        out += c;
    }
    return out;
}

// False if empty or if anything is not a lowercase letter a-z.
bool isValidWord(string name) {
    if (name.length() == 0) return false;
    for (int i = 0; i < (int)name.length(); i++) {
        if (name[i] < 'a' || name[i] > 'z') return false;
    }
    return true;
}

// True if 'name' is already one of wordNames[0 .. wordCount-1].
bool isDuplicate(string name) {
    for (int i = 0; i < wordCount; i++) {
        if (wordNames[i] == name) return true;
    }
    return false;
}

// ---------------------------------------------------------------- word facts

// True for a, e, i, o, u (lowercase). NOT y.
bool isVowel(char c) {
    return c == 'a' || c == 'e' || c == 'i' || c == 'o' || c == 'u';
}

// Count the vowels. apple -> 2, cherry -> 1.
int countVowels(string s) {
    int count = 0;
    for (int i = 0; i < (int)s.length(); i++) {
        if (isVowel(s[i])) count++;
    }
    return count;
}

// True if the same letter appears twice IN A ROW. apple -> true (pp).
bool hasDoubleLetters(string s) {
    for (int i = 0; i + 1 < (int)s.length(); i++) {
        if (s[i] == s[i + 1]) return true;
    }
    return false;
}

// True if ANY letter appears 2+ times anywhere. banana -> true, lemon -> false.
bool hasRepeatingLetters(string s) {
    int seen[26] = { 0 };
    for (int i = 0; i < (int)s.length(); i++) {
        int letter = s[i] - 'a';
        if (letter < 0 || letter >= 26) continue;
        seen[letter]++;
        if (seen[letter] > 1) return true;
    }
    return false;
}

// ---------------------------------------------------------------- dictionary and screen support

// Number of loaded words.
int getWordCount() {
    return wordCount;
}

// Name of word 'index', "" if out of range.
string getName(int index) {
    if (index < 0 || index >= wordCount) return "";
    return wordNames[index];
}

// Fill order[0 .. wordCount-1] with word indexes sorted a..z (insertion sort).
void getAlphabeticalOrder(int order[]) {
    for (int i = 0; i < wordCount; i++) {
        int current = i;
        int j = i - 1;
        while (j >= 0 && wordNames[order[j]] > wordNames[current]) {
            order[j + 1] = order[j];
            j--;
        }
        order[j + 1] = current;
    }
}

// The letter every pool word has at 'pos', or '_' if they disagree.
static char sharedLetterAt(int pool[], int poolSize, int pos) {
    char letter = wordNames[pool[0]][pos];
    for (int i = 1; i < poolSize; i++) {
        if (wordNames[pool[i]][pos] != letter) return '_';
    }
    return letter;
}

// "k _ n _ _" when every survivor has the same length, otherwise "?".
string buildWordPattern(int pool[], int poolSize) {
    if (poolSize == 0) return "-";
    int length = (int)wordNames[pool[0]].length();
    for (int i = 1; i < poolSize; i++) {
        if ((int)wordNames[pool[i]].length() != length) return "?";
    }
    string pattern = "";
    for (int pos = 0; pos < length; pos++) {
        if (pos > 0) pattern += " ";
        pattern += sharedLetterAt(pool, poolSize, pos);
    }
    return pattern;
}

// Pool words joined with ", " in their current order.
string joinNames(int pool[], int poolSize) {
    string text = "";
    for (int i = 0; i < poolSize; i++) {
        if (i > 0) text += ", ";
        text += wordNames[pool[i]];
    }
    return text;
}
