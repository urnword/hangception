"""
"Smartass" word guesser - core algorithm prototype
- 20 fruits, linguistic analysis only (no SEMANTIC bucket yet)
- stdlib only, written in a C++-portable style (plain classes, if/elif, no lambdas)

Usage:
    python smartass_guesser.py            # play: you think of a fruit, AI guesses
    python smartass_guesser.py test       # AI vs every word in the bank (summary)
    python smartass_guesser.py test -v    # same, with full transcripts
    python smartass_guesser.py sim lemon  # one simulated game, verbose
"""
import random
import sys

MAX_ATTEMPTS = 8
VOWELS = "aeiou"

# Question buckets
LENGTH = "LENGTH"
VOWEL = "VOWEL_STRUCTURE"
LETTER = "LETTER_PATTERN"
POSITIONAL = "POSITIONAL"

# ---------------------------------------------------------------------------
# 1. WORD BANK  (listed in popularity order inside each tier: earlier = more popular)
# ---------------------------------------------------------------------------
RAW_BANK = [
    ("apple", 1), ("banana", 1), ("orange", 1), ("strawberry", 1),
    ("grape", 1), ("mango", 1), ("watermelon", 1), ("pineapple", 1),
    ("lemon", 2), ("cherry", 2), ("peach", 2), ("blueberry", 2),
    ("pear", 2), ("coconut", 2), ("kiwi", 2), ("plum", 2),
    ("papaya", 3), ("lychee", 3), ("guava", 3), ("apricot", 3),
]


class Word:
    """Word + auto-computed linguistic fingerprint."""

    def __init__(self, name, tier, rank):
        self.name = name
        self.tier = tier
        self.rank = rank  # popularity order, used as tie-break when guessing
        self.length = len(name)
        self.initial = name[0]
        self.ending = name[-1]
        self.starts_vowel = name[0] in VOWELS
        self.ends_vowel = name[-1] in VOWELS
        self.vowel_count = sum(1 for c in name if c in VOWELS)
        self.has_double = any(name[i] == name[i + 1] for i in range(len(name) - 1))
        self.has_repeat = any(name.count(c) > 1 for c in name)


def build_bank():
    return [Word(n, t, i) for i, (n, t) in enumerate(RAW_BANK)]


# ---------------------------------------------------------------------------
# 2. QUESTIONS  (kind + param -> evaluate; easy to port to a C++ struct + switch)
# ---------------------------------------------------------------------------
class Question:
    def __init__(self, bucket, kind, param, text):
        self.bucket = bucket
        self.kind = kind
        self.param = param
        self.text = text


def evaluate(q, w):
    k = q.kind
    if k == "len_ge":
        return w.length >= q.param
    if k == "len_eq":
        return w.length == q.param
    if k == "starts_vowel":
        return w.starts_vowel
    if k == "ends_vowel":
        return w.ends_vowel
    if k == "vowels_ge":
        return w.vowel_count >= q.param
    if k == "double":
        return w.has_double
    if k == "repeat":
        return w.has_repeat
    if k == "contains":
        return q.param in w.name
    if k == "initial_in":
        return w.initial in q.param  # param = string of letters
    return False


def letters_phrase(letters):
    up = [c.upper() for c in letters]
    if len(up) == 1:
        return up[0]
    if len(up) == 2:
        return up[0] + " or " + up[1]
    return ", ".join(up[:-1]) + ", or " + up[-1]


def generate_questions(pool, allowed, snipe):
    """Every valid question for the surviving pool.
    snipe = a single initial letter (Phase 3 override) or None."""
    qs = []

    if LENGTH in allowed:
        lens = sorted(set(w.length for w in pool))
        for L in lens:
            if L > lens[0]:
                qs.append(Question(LENGTH, "len_ge", L,
                                   "Does your word have %d or more letters?" % L))
            qs.append(Question(LENGTH, "len_eq", L,
                               "Does your word have exactly %d letters?" % L))

    if VOWEL in allowed:
        qs.append(Question(VOWEL, "starts_vowel", 0, "Does your word start with a vowel?"))
        qs.append(Question(VOWEL, "ends_vowel", 0, "Does your word end with a vowel?"))
        vcs = sorted(set(w.vowel_count for w in pool))
        for k in vcs:
            if k > vcs[0]:
                qs.append(Question(VOWEL, "vowels_ge", k,
                                   "Does your word contain at least %d vowels?" % k))

    if LETTER in allowed:
        qs.append(Question(LETTER, "double", 0,
                           "Does it contain back-to-back double letters (like 'pp' or 'rr')?"))
        qs.append(Question(LETTER, "repeat", 0,
                           "Does any letter appear more than once in your word?"))
        alphabet = sorted(set("".join(w.name for w in pool)))
        for c in alphabet:
            qs.append(Question(LETTER, "contains", c,
                               "Does your word contain the letter '%s'?" % c.upper()))

    if POSITIONAL in allowed:
        if snipe is not None:
            # Single-Initial Snipe overrides all range questions
            qs.append(Question(POSITIONAL, "initial_in", snipe,
                               "Does your word start with %s?" % snipe.upper()))
        else:
            # Dead-letter awareness: only group initials that actually have survivors
            active = sorted(set(w.initial for w in pool))
            for size in range(2, min(len(active) - 1, 5) + 1):
                for i in range(0, len(active) - size + 1):
                    group = "".join(active[i:i + size])
                    qs.append(Question(POSITIONAL, "initial_in", group,
                                       "Does your word start with %s?" % letters_phrase(group)))
    return qs


# ---------------------------------------------------------------------------
# 3. SCORING:  Split_Quality x Tier_Separation x Cooldown x Urgency
# ---------------------------------------------------------------------------
EPS = 1e-9


def split_quality(yes, no):
    p = min(yes, no) / float(yes + no)
    if p >= 0.45 - EPS:
        return 1.00
    if p >= 0.38 - EPS:
        return 0.85
    if p >= 0.30 - EPS:
        return 0.65
    if p >= 0.25 - EPS:
        return 0.30  # gap in the spec; mild score instead of a hard cliff
    return 0.00


def tier_separation(yes_words, no_words):
    t1_yes = sum(1 for w in yes_words if w.tier == 1)
    t1_no = sum(1 for w in no_words if w.tier == 1)
    total = t1_yes + t1_no
    if total < 2:
        return 1.00  # nothing to separate
    if t1_yes == 0 or t1_no == 0:
        return 0.85  # all heavyweights clumped on one side
    if min(t1_yes, t1_no) >= total // 2:
        return 1.20  # heavyweights split as evenly as possible
    return 1.00


def cooldown_multiplier(bucket, history):
    if len(history) >= 1 and history[-1] == bucket:
        return 0.25
    if len(history) >= 2 and history[-2] == bucket:
        return 0.70
    return 1.00


def urgency_factor(bucket, history, attempt, n):
    """Crunch time (attempt 6-7, 4+ survivors): soften the 0.25 penalty to 0.85.
    Implemented as a correction ratio so the final formula stays a pure product."""
    crunch = (6 <= attempt <= 7) and n >= 4
    if crunch and len(history) >= 1 and history[-1] == bucket:
        return 0.85 / 0.25
    return 1.00


# ---------------------------------------------------------------------------
# 4. PHASES & MOVE SELECTION
# ---------------------------------------------------------------------------
def phase_of(n):
    # Spec ranges overlap (8-24 / 4-12 / 2-5); this is the single label used for gating.
    if n >= 25:
        return "MACRO_CHOP"
    if n >= 13:
        return "VARIETY"
    if n >= 5:
        return "CLUSTER"
    return "ENDGAME"


def find_snipe_letter(pool):
    """Phase 3: one initial holding 30%-55% of survivors -> ask that exact letter."""
    n = len(pool)
    if n < 4 or n > 12:
        return None
    counts = {}
    for w in pool:
        counts[w.initial] = counts.get(w.initial, 0) + 1
    best = None
    best_gap = 9.0
    for letter in sorted(counts):
        share = counts[letter] / float(n)
        if 0.30 - EPS <= share <= 0.55 + EPS:
            gap = abs(share - 0.5)
            if gap < best_gap:
                best, best_gap = letter, gap
    return best


def best_guess(pool):
    """Highest-priority word: lowest tier number, then popularity rank."""
    best = pool[0]
    for w in pool:
        if (w.tier, w.rank) < (best.tier, best.rank):
            best = w
    return best


def choose_move(pool, history, attempt, rng):
    """Core decision. Returns (kind, payload, reason); kind is 'guess' or 'ask'.
    history = list of buckets used on previous turns (None for guess turns)."""
    n = len(pool)
    phase = phase_of(n)
    attempts_left = MAX_ATTEMPTS - attempt + 1

    # --- hard rules -------------------------------------------------------
    if n == 1:
        return "guess", pool[0], "only one survivor"
    if attempts_left == 1:
        return "guess", best_guess(pool), "last attempt, must gamble"

    # --- Phase 4: Free-Roll Gamble ---------------------------------------
    if 2 <= n <= 4 and any(w.tier == 1 for w in pool):
        return "guess", best_guess(pool), "free-roll: %d left, Tier-1 present" % n

    # --- Phases 1-3: generate + score questions --------------------------
    if phase == "MACRO_CHOP":
        allowed = [LENGTH, POSITIONAL, VOWEL]
    else:
        allowed = [LENGTH, VOWEL, LETTER, POSITIONAL]
    snipe = find_snipe_letter(pool)

    best_score = 0.0
    best_list = []
    for q in generate_questions(pool, allowed, snipe):
        yes_words = [w for w in pool if evaluate(q, w)]
        no_words = [w for w in pool if not evaluate(q, w)]
        if len(yes_words) == 0 or len(no_words) == 0:
            continue  # useless question
        sq = split_quality(len(yes_words), len(no_words))
        if sq == 0.0:
            continue
        score = (sq
                 * tier_separation(yes_words, no_words)
                 * cooldown_multiplier(q.bucket, history)
                 * urgency_factor(q.bucket, history, attempt, n))
        if score > best_score + EPS:
            best_score, best_list = score, [(q, len(yes_words), len(no_words))]
        elif abs(score - best_score) <= EPS:
            best_list.append((q, len(yes_words), len(no_words)))

    if not best_list:
        # nothing splits well enough -> a guess is as informative as any question
        return "guess", best_guess(pool), "no viable split, guess instead"

    q, y, no = rng.choice(best_list)  # random tie-break = variety
    reason = "%s | %s | split %d/%d | score %.2f" % (phase, q.bucket, y, no, best_score)
    if snipe is not None and q.kind == "initial_in":
        reason += " | SNIPE"
    return "ask", q, reason


# ---------------------------------------------------------------------------
# 5. GAME LOOPS
# ---------------------------------------------------------------------------
def simulate(secret_name, verbose, rng):
    bank = build_bank()
    secret = [w for w in bank if w.name == secret_name][0]
    pool = list(bank)
    history = []
    log = []
    for attempt in range(1, MAX_ATTEMPTS + 1):
        kind, payload, reason = choose_move(pool, history, attempt, rng)
        if kind == "guess":
            history.append(None)
            correct = (payload.name == secret.name)
            log.append("  #%d GUESS %-11s -> %s   [%s]" % (
                attempt, payload.name, "YES" if correct else "no", reason))
            if correct:
                return True, attempt, log
            pool = [w for w in pool if w.name != payload.name]
        else:
            history.append(payload.bucket)
            ans = evaluate(payload, secret)
            log.append("  #%d ASK   %s -> %s   [%s]" % (
                attempt, payload.text, "YES" if ans else "no", reason))
            pool = [w for w in pool if evaluate(payload, w) == ans]
    return False, MAX_ATTEMPTS, log


def run_tests(verbose):
    rng = random.Random(42)
    bank = build_bank()
    wins = 0
    total = 0
    worst = 0
    dist = {}
    for w in bank:
        won, used, log = simulate(w.name, verbose, rng)
        if verbose:
            print("\n=== %s (tier %d) ===" % (w.name, w.tier))
            print("\n".join(log))
        print("%-11s tier %d  %s in %d" % (w.name, w.tier, "WON " if won else "LOST", used))
        wins += 1 if won else 0
        total += used
        worst = max(worst, used)
        dist[used] = dist.get(used, 0) + 1
    print("\nWin rate: %d/%d | avg attempts: %.2f | worst: %d" % (
        wins, len(bank), total / float(len(bank)), worst))
    print("Attempts distribution:", sorted(dist.items()))


def play():
    pool = build_bank()
    history = []
    rng = random.Random()
    print("Think of one of these fruits:")
    print(", ".join(w.name for w in pool))
    print("Answer y / n.\n")
    for attempt in range(1, MAX_ATTEMPTS + 1):
        kind, payload, reason = choose_move(pool, history, attempt, rng)
        if kind == "guess":
            history.append(None)
            a = input("[%d/%d] Is it '%s'? (y/n) " % (attempt, MAX_ATTEMPTS, payload.name)).strip().lower()
            if a.startswith("y"):
                print("Got it in %d attempts!" % attempt)
                return
            pool = [w for w in pool if w.name != payload.name]
        else:
            history.append(payload.bucket)
            a = input("[%d/%d] %s (y/n) " % (attempt, MAX_ATTEMPTS, payload.text)).strip().lower()
            ans = a.startswith("y")
            pool = [w for w in pool if evaluate(payload, w) == ans]
        if not pool:
            print("No word fits your answers - did you pick something outside the list?")
            return
    print("I ran out of attempts - you win!")


if __name__ == "__main__":
    args = sys.argv[1:]
    if len(args) >= 1 and args[0] == "test":
        run_tests("-v" in args)
    elif len(args) >= 2 and args[0] == "sim":
        won, used, log = simulate(args[1], True, random.Random())
        print("\n".join(log))
        print("WON" if won else "LOST", "in", used)
    else:
        play()
