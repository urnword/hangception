// wordbank.cpp  -- categories, word loading, and word facts.
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
#include "wordbank.h"
#include <fstream>

string wordNames[MAX_WORDS];
int    wordTiers[MAX_WORDS];
int    wordCount = 0;

// ---------------------------------------------------------------- categories

// THE CATEGORY TABLE. To add a category: add one line here and one file in data/.
// Each line is { display name, data file name }.
static string categoryTable[][2] = {
    { "Fruits",          "fruits.txt"         },
    { "Countries",       "countries.txt"      },
    { "Animals",         "animals.txt"        },
    { "Food & Drinks",   "food_drinks.txt"    },
    { "Jobs",            "jobs.txt"           },
    { "Sports",          "sports.txt"         },
    { "Vegetables",      "vegetables.txt"     },
    { "Tech Brands",     "tech_brands.txt"    },
    { "Vehicle Brands",  "vehicle_brands.txt" },
    { "Apps & Websites", "apps_websites.txt"  },
};
static const int CATEGORY_COUNT = sizeof(categoryTable) / sizeof(categoryTable[0]);

static string programDir  = "";   // folder of the executable, with a trailing slash
static string dataDir     = "";   // explicit --data-dir override, with a trailing slash
static string loadWarning = "";   // problems found by the last load

// Forward declaration for helper used by loadCategory and countCategoryWords.
static bool loadWordFileInto(string path, string outNames[], int outTiers[],
                             int& outCount, string& outWarning);

// How many categories exist.
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
int getCategoryCount() {
    return CATEGORY_COUNT;
}

// Display name of a category, "" if out of range.
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
string getCategoryName(int category) {
    if (category < 0 || category >= CATEGORY_COUNT) return "";
    return categoryTable[category][0];
}

// Find a category by name, ignoring case. -1 if unknown.
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
int findCategory(string name) {
    name = cleanWord(name);
    for (int i = 0; i < CATEGORY_COUNT; i++) {
        if (cleanWord(categoryTable[i][0]) == name) return i;
    }
    return -1;
}

// Keep the folder part of argv[0] ("C:\games\game.exe" -> "C:\games\").
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
void setProgramPath(string argv0) {
    size_t slash = argv0.find_last_of("/\\");
    if (slash == string::npos) programDir = "";
    else programDir = argv0.substr(0, slash + 1);
}

// Override the data folder path (--data-dir). Empty string restores the default search.
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
void setDataDir(string path) {
    if (path.length() == 0) {
        dataDir = "";
        return;
    }
    char last = path[path.length() - 1];
    if (last != '/' && last != '\\') path += '/';
    dataDir = path;
}

// Problems from the last loadCategory / loadWordFile call ("" = none).
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
string getLoadWarning() {
    return loadWarning;
}

// Try --data-dir if set; otherwise exe folder, then ./data, then ../data.
// Fall back to the built-in list.
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
bool loadCategory(int category) {
    if (category < 0 || category >= CATEGORY_COUNT) return false;
    string file = categoryTable[category][1];
    if (dataDir != "") {
        if (loadWordFile(dataDir + file)) return true;
        loadDefaultWords();
        loadWarning = "Could not find " + dataDir + file + " (or it has no valid words). "
                      "Using the built-in list of 20 fruits instead.";
        return false;
    }
    string places[3] = { programDir + "data/" + file, "data/" + file, "../data/" + file };
    for (int i = 0; i < 3; i++) {
        if (loadWordFile(places[i])) return true;
    }
    loadDefaultWords();
    loadWarning = "Could not find data/" + file + " (or it has no valid words). "
                  "Using the built-in list of 20 fruits instead.";
    return false;
}

// Copy the words loadCategory(category) would load into outNames[0..count-1] without
// modifying global word state. Returns the number of words copied.
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
int readCategoryWords(int category, string outNames[]) {
    if (category < 0 || category >= CATEGORY_COUNT) return 0;
    string file = categoryTable[category][1];
    int tiers[MAX_WORDS];
    int count = 0;
    string warn = "";
    if (dataDir != "") {
        if (loadWordFileInto(dataDir + file, outNames, tiers, count, warn)) return count;
    } else {
        string places[3] = { programDir + "data/" + file, "data/" + file, "../data/" + file };
        for (int i = 0; i < 3; i++) {
            if (loadWordFileInto(places[i], outNames, tiers, count, warn)) return count;
        }
    }

    // Built-in fallback list (same 20 fruits as loadDefaultWords)
    string defaults[20] = {
        "apple", "banana", "orange", "strawberry", "grape", "mango", "watermelon", "pineapple",
        "lemon", "cherry", "peach", "blueberry", "pear", "coconut", "kiwi", "plum",
        "papaya", "lychee", "guava", "apricot"
    };
    for (int i = 0; i < 20; i++) outNames[i] = defaults[i];
    return 20;
}

// Count how many words loadCategory(category) would load, without modifying global word state.
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
int countCategoryWords(int category) {
    string names[MAX_WORDS];
    return readCategoryWords(category, names);
}

// ---------------------------------------------------------------- loading

// Built-in fallback data. Keep this ORDER (earlier = more popular inside each tier).
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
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
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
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
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
static bool isBlankLine(string line) {
    return cleanWord(line) == "";
}

// True if 'name' is already one of list[0 .. count-1].
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
static bool isDuplicateIn(string name, string list[], int count) {
    for (int i = 0; i < count; i++) {
        if (list[i] == name) return true;
    }
    return false;
}

// Read "name,tier" lines into caller-provided buffers. True if any valid word loaded.
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
static bool loadWordFileInto(string path, string outNames[], int outTiers[],
                             int& outCount, string& outWarning) {
    ifstream file(path.c_str());
    if (!file) return false;

    outCount = 0;
    outWarning = "";
    int badLines = 0;
    bool tooMany = false;
    string line;
    while (getline(file, line)) {
        if (isBlankLine(line)) continue;
        string name = cleanWord(getNameFromLine(line));
        int tier = getTierFromLine(line);
        if (!isValidWord(name) || tier == 0 || isDuplicateIn(name, outNames, outCount)) {
            badLines++;
            continue;
        }
        if (outCount == MAX_WORDS) {
            tooMany = true;
            break;
        }
        outNames[outCount] = name;
        outTiers[outCount] = tier;
        outCount++;
    }

    if (tooMany) outWarning = "More than " + numberText(MAX_WORDS) + " words in " + path +
                              ". Only the first " + numberText(MAX_WORDS) + " were loaded.";
    if (tooMany && badLines > 0) outWarning += " ";
    if (badLines > 0) outWarning += numberText(badLines) + " bad line(s) skipped in " + path + ".";
    return outCount > 0;
}

// Read "name,tier" lines. Skips bad lines and stops at MAX_WORDS. True if any word loaded.
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
bool loadWordFile(string path) {
    return loadWordFileInto(path, wordNames, wordTiers, wordCount, loadWarning);
}

// "apple,1" -> "apple". If there is no comma, return the whole line.
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
string getNameFromLine(string line) {
    size_t comma = line.find(',');
    if (comma == string::npos) return line;
    return line.substr(0, comma);
}

// "apple,1" -> 1. Returns 0 if the comma or tier is missing, or the tier is not 1, 2 or 3.
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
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
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
static bool isSpaceChar(char c) {
    return c == ' ' || c == '\t' || c == '\r' || c == '\n';
}

// Remove spaces/tabs/'\r' at both ends and make A-Z lowercase.
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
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
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
bool isValidWord(string name) {
    if (name.length() == 0) return false;
    for (int i = 0; i < (int)name.length(); i++) {
        if (name[i] < 'a' || name[i] > 'z') return false;
    }
    return true;
}

// True if 'name' is already one of wordNames[0 .. wordCount-1].
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
bool isDuplicate(string name) {
    for (int i = 0; i < wordCount; i++) {
        if (wordNames[i] == name) return true;
    }
    return false;
}

// ---------------------------------------------------------------- word facts

// True for a, e, i, o, u (lowercase). NOT y.
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
bool isVowel(char c) {
    return c == 'a' || c == 'e' || c == 'i' || c == 'o' || c == 'u';
}

// Count the vowels. apple -> 2, cherry -> 1.
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
int countVowels(string s) {
    int count = 0;
    for (int i = 0; i < (int)s.length(); i++) {
        if (isVowel(s[i])) count++;
    }
    return count;
}

// True if the same letter appears twice IN A ROW. apple -> true (pp).
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
bool hasDoubleLetters(string s) {
    for (int i = 0; i + 1 < (int)s.length(); i++) {
        if (s[i] == s[i + 1]) return true;
    }
    return false;
}

// True if ANY letter appears 2+ times anywhere. banana -> true, lemon -> false.
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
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
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
int getWordCount() {
    return wordCount;
}

// Name of word 'index', "" if out of range.
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
string getName(int index) {
    if (index < 0 || index >= wordCount) return "";
    return wordNames[index];
}

// Fill order[0 .. wordCount-1] with word indexes sorted a..z (insertion sort).
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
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
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
static char sharedLetterAt(int pool[], int poolSize, int pos) {
    char letter = wordNames[pool[0]][pos];
    for (int i = 1; i < poolSize; i++) {
        if (wordNames[pool[i]][pos] != letter) return '_';
    }
    return letter;
}

// "k _ n _ _" when every survivor has the same length, otherwise "?".
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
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

// Compute summary hints from the surviving word pool.
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
PoolHints computePoolHints(int pool[], int poolSize) {
    PoolHints h;
    h.valid = false;
    h.minLength = 0;
    h.maxLength = 0;
    if (poolSize <= 0) return h;

    h.valid = true;
    int firstLen = (int)wordNames[pool[0]].length();
    h.minLength = firstLen;
    h.maxLength = firstLen;
    for (int i = 1; i < poolSize; i++) {
        int len = (int)wordNames[pool[i]].length();
        if (len < h.minLength) h.minLength = len;
        if (len > h.maxLength) h.maxLength = len;
    }

    // Shared letters at each position from the start (0 .. minLength - 1).
    for (int pos = 0; pos < h.minLength; pos++) {
        char letter = wordNames[pool[0]][pos];
        bool same = true;
        for (int i = 1; i < poolSize; i++) {
            if (wordNames[pool[i]][pos] != letter) {
                same = false;
                break;
            }
        }
        if (same && letter >= 'a' && letter <= 'z') h.fromStart += (char)(letter - 'a' + 'A');
        else h.fromStart += '_';
    }

    // Shared letters at each position from the end, ordered left-to-right (length = minLength).
    // Index pos corresponds to offset (minLength - pos) from the end, i.e. word[len - minLength + pos].
    for (int pos = 0; pos < h.minLength; pos++) {
        const string& first = wordNames[pool[0]];
        char letter = first[first.length() - h.minLength + pos];
        bool same = true;
        for (int i = 1; i < poolSize; i++) {
            const string& w = wordNames[pool[i]];
            if (w[w.length() - h.minLength + pos] != letter) {
                same = false;
                break;
            }
        }
        if (same && letter >= 'a' && letter <= 'z') h.fromEnd += (char)(letter - 'a' + 'A');
        else h.fromEnd += '_';
    }

    // Letters present in every remaining word vs no remaining word.
    int wordHasLetter[26] = { 0 };
    for (int i = 0; i < poolSize; i++) {
        bool seen[26] = { false };
        const string& w = wordNames[pool[i]];
        for (size_t k = 0; k < w.length(); k++) {
            if (w[k] >= 'a' && w[k] <= 'z') seen[w[k] - 'a'] = true;
        }
        for (int c = 0; c < 26; c++) {
            if (seen[c]) wordHasLetter[c]++;
        }
    }
    for (int c = 0; c < 26; c++) {
        char upper = (char)('A' + c);
        if (wordHasLetter[c] == poolSize) h.alwaysLetters += upper;
        else if (wordHasLetter[c] == 0) h.neverLetters += upper;
    }

    return h;
}

// Compute positional letter frequency leans across the surviving word pool.
// Returns maxLength entries: most frequent letter at position i if its share of
// TOTAL surviving words is >= LEAN_MIN_SHARE, strictly ahead of second place, and < 1.0.
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
std::vector<LeanEntry> computePoolLean(int pool[], int poolSize) {
    std::vector<LeanEntry> result;
    if (poolSize <= 0) return result;

    int maxLength = 0;
    for (int i = 0; i < poolSize; i++) {
        int len = (int)wordNames[pool[i]].length();
        if (len > maxLength) maxLength = len;
    }

    result.resize(maxLength);
    for (int pos = 0; pos < maxLength; pos++) {
        int counts[26] = { 0 };
        for (int i = 0; i < poolSize; i++) {
            const string& w = wordNames[pool[i]];
            if (pos < (int)w.length()) {
                char ch = w[pos];
                if (ch >= 'a' && ch <= 'z') {
                    counts[ch - 'a']++;
                }
            }
        }

        int bestCount = 0;
        int secondCount = 0;
        int bestIdx = -1;
        for (int c = 0; c < 26; c++) {
            if (counts[c] > bestCount) {
                secondCount = bestCount;
                bestCount = counts[c];
                bestIdx = c;
            } else if (counts[c] > secondCount) {
                secondCount = counts[c];
            }
        }

        LeanEntry entry;
        entry.hasLean = false;
        entry.letter = '\0';
        entry.share = 0.0;

        if (bestIdx >= 0 && bestCount > 0 && bestCount < poolSize && bestCount > secondCount) {
            double share = (double)bestCount / (double)poolSize;
            if (share >= LEAN_MIN_SHARE) {
                entry.hasLean = true;
                entry.letter = (char)('A' + bestIdx);
                entry.share = share;
            }
        }

        result[pos] = entry;
    }

    return result;
}

// Pool words joined with ", " in their current order.
// Author: MUHAMMAD AQIL HAZIM BIN CHE NORDIN (B152610285)
string joinNames(int pool[], int poolSize) {
    string text = "";
    for (int i = 0; i < poolSize; i++) {
        if (i > 0) text += ", ";
        text += wordNames[pool[i]];
    }
    return text;
}
