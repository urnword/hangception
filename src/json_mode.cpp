// json_mode.cpp  -- JSON Lines protocol over stdin/stdout for the desktop UI.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
// Uses the same game logic modules as the terminal interface (controller / wordbank / ai).
#include "json_mode.h"
#include "config.h"
#include "state.h"
#include "ai.h"
#include "wordbank.h"
#include "controller.h"
#include "nlohmann/json.hpp"
#include <algorithm>
#include <cmath>
#include <iostream>

using nlohmann::json;

namespace {

enum SessionPhase {
    PHASE_IDLE,
    PHASE_IN_TURN,
    PHASE_CONTRADICTION,
    PHASE_ENDED
};

// Convert ASCII lowercase letters to uppercase (leaving non-letters untouched).
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
string toUpperAscii(const string& s) {
    string out = s;
    for (size_t i = 0; i < out.length(); i++) {
        if (out[i] >= 'a' && out[i] <= 'z') {
            out[i] = (char)(out[i] - 'a' + 'A');
        }
    }
    return out;
}

// True if a line contains only ASCII whitespace.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
bool isWhitespaceOnly(const string& s) {
    for (size_t i = 0; i < s.length(); i++) {
        char c = s[i];
        if (c != ' ' && c != '\t' && c != '\r' && c != '\n') return false;
    }
    return true;
}

// Write one compact JSON object per line and flush immediately (required on Windows pipes).
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
void sendJson(const json& obj) {
    cout << obj.dump() << '\n' << flush;
}

// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
void sendError(const string& message) {
    json msg;
    msg["type"] = "error";
    msg["message"] = message;
    sendJson(msg);
}

// Build the pattern value from the engine's existing buildWordPattern() output.
// Returns null when the engine has not determined a uniform word length ("?" or "-").
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
json buildJsonPattern() {
    string raw = buildWordPattern(pool, poolSize);
    if (raw == "?" || raw == "-") return nullptr;
    return toUpperAscii(raw);
}

// Convert a positional mask ('A'-'Z' or '_') into a JSON array of letters / nulls.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
json maskToJsonArray(const string& mask) {
    json arr = json::array();
    for (size_t i = 0; i < mask.length(); i++) {
        if (mask[i] == '_') arr.push_back(nullptr);
        else arr.push_back(string(1, mask[i]));
    }
    return arr;
}

// Convert a string of uppercase letters into a JSON array of single-letter strings.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
json lettersToJsonArray(const string& letters) {
    json arr = json::array();
    for (size_t i = 0; i < letters.length(); i++) {
        arr.push_back(string(1, letters[i]));
    }
    return arr;
}

// Build display-only hints from the surviving pool, or null if the pool is empty.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
json buildJsonHints() {
    PoolHints h = computePoolHints(pool, poolSize);
    if (!h.valid) return nullptr;

    json hints;
    hints["minLength"] = h.minLength;
    hints["maxLength"] = h.maxLength;
    hints["fromStart"] = maskToJsonArray(h.fromStart);
    hints["fromEnd"] = maskToJsonArray(h.fromEnd);
    hints["alwaysLetters"] = lettersToJsonArray(h.alwaysLetters);
    hints["neverLetters"] = lettersToJsonArray(h.neverLetters);

    json leanArr = json::array();
    std::vector<LeanEntry> lean = computePoolLean(pool, poolSize);
    for (size_t i = 0; i < lean.size(); i++) {
        if (!lean[i].hasLean) {
            leanArr.push_back(nullptr);
        } else {
            double rounded = std::floor(lean[i].share * 100.0 + 0.5) / 100.0;
            if (rounded >= 1.0) rounded = 0.99;
            json item;
            item["letter"] = string(1, lean[i].letter);
            item["share"] = rounded;
            leanArr.push_back(item);
        }
    }
    hints["lean"] = leanArr;
    return hints;
}

// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
void sendTurn() {
    json msg;
    msg["type"] = "turn";
    if (aiIsGuess) {
        msg["kind"] = "guess";
        msg["text"] = "Is your word " + toUpperAscii(aiText) + "?";
        msg["guess"] = aiText;
    } else {
        msg["kind"] = "question";
        msg["text"] = aiText;
    }
    msg["attemptsLeft"] = attemptsLeft();
    msg["maxAttempts"] = MAX_ATTEMPTS;
    msg["candidatesLeft"] = poolSize;
    msg["pattern"] = buildJsonPattern();
    msg["hints"] = buildJsonHints();
    sendJson(msg);
}

// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
void sendCategories() {
    json items = json::array();
    int count = getCategoryCount();
    for (int i = 0; i < count; i++) {
        json item;
        item["name"] = getCategoryName(i);
        item["wordCount"] = countCategoryWords(i);
        items.push_back(item);
    }
    json msg;
    msg["type"] = "categories";
    msg["items"] = items;
    sendJson(msg);
}

// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
void sendWords(int cat) {
    string names[MAX_WORDS];
    int count = readCategoryWords(cat, names);
    std::sort(names, names + count);

    json items = json::array();
    for (int i = 0; i < count; i++) {
        items.push_back(names[i]);
    }

    json msg;
    msg["type"] = "words";
    msg["category"] = getCategoryName(cat);
    msg["items"] = items;
    sendJson(msg);
}

} // namespace

// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
int runJsonMode() {
    SessionPhase phase = PHASE_IDLE;
    string line;

    while (getline(cin, line)) {
        if (isWhitespaceOnly(line)) continue;

        json req = json::parse(line, nullptr, false);
        if (req.is_discarded() || !req.is_object()) {
            sendError("Invalid JSON");
            continue;
        }
        if (!req.contains("cmd") || !req["cmd"].is_string()) {
            sendError("Missing or invalid 'cmd'");
            continue;
        }

        string cmd = req["cmd"].get<string>();

        if (cmd == "list_categories") {
            sendCategories();
        } else if (cmd == "list_words") {
            if (!req.contains("category") || !req["category"].is_string()) {
                sendError("Missing or invalid 'category'");
                continue;
            }
            string catName = req["category"].get<string>();
            int cat = findCategory(catName);
            if (cat < 0) {
                sendError("Unknown category");
                continue;
            }
            sendWords(cat);
        } else if (cmd == "start") {
            if (!req.contains("category") || !req["category"].is_string()) {
                sendError("Missing or invalid 'category'");
                continue;
            }
            string catName = req["category"].get<string>();
            int cat = findCategory(catName);
            if (cat < 0) {
                sendError("Unknown category");
                continue;
            }
            startCategory(cat);
            initGame();
            prepareTurn();
            phase = PHASE_IN_TURN;
            sendTurn();
        } else if (cmd == "answer") {
            if (!req.contains("value") || !req["value"].is_boolean()) {
                sendError("Missing or invalid 'value'");
                continue;
            }
            if (phase != PHASE_IN_TURN) {
                sendError("No active game");
                continue;
            }
            bool yes = req["value"].get<bool>();
            int res = submitAnswer(yes);
            if (res == WON) {
                phase = PHASE_ENDED;
                json msg;
                msg["type"] = "end";
                msg["result"] = "won";
                msg["attemptsUsed"] = attempt;
                msg["maxAttempts"] = MAX_ATTEMPTS;
                msg["word"] = aiText;
                sendJson(msg);
            } else if (res == NO_WORD_FITS) {
                phase = PHASE_CONTRADICTION;
                json msg;
                msg["type"] = "end";
                msg["result"] = "no_word_fits";
                sendJson(msg);
            } else if (res == LOST) {
                phase = PHASE_ENDED;
                json msg;
                msg["type"] = "end";
                msg["result"] = "lost";
                msg["attemptsUsed"] = MAX_ATTEMPTS;
                msg["maxAttempts"] = MAX_ATTEMPTS;
                sendJson(msg);
            } else {
                prepareTurn();
                sendTurn();
            }
        } else if (cmd == "undo") {
            if (phase == PHASE_CONTRADICTION) {
                undoContradiction();
                prepareTurn();
                phase = PHASE_IN_TURN;
                sendTurn();
            } else if (phase == PHASE_IN_TURN) {
                if (attempt <= 1) {
                    sendError("Nothing to undo");
                    continue;
                }
                applyUndo();
                prepareTurn();
                sendTurn();
            } else {
                sendError("No active game");
            }
        } else if (cmd == "quit") {
            return 0;
        } else {
            sendError("Unknown command: " + cmd);
        }
    }

    return 0;
}
