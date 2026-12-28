// ai_config.h  -- compile-time AI feature flags.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
//
// Controls whether the AI may ask the wide-range first-letter question
// (e.g. "Does your word start with E-P (E,F,G,H,I,J,K,L,M,N,O,P)?")
// when 25 or more candidate words remain.
//
// How to change:
//   - Edit ENABLE_WIDE_RANGE_QUESTION below (1 = enabled, 0 = disabled), OR
//   - Override at compile time with -DENABLE_WIDE_RANGE_QUESTION=0 (or =1).
//
// Because this is a compile-time setting, the engine must be rebuilt and
// re-staged (e.g. `cd app && npm run stage:engine`) afterwards.
#ifndef AI_CONFIG_H
#define AI_CONFIG_H

#ifndef ENABLE_WIDE_RANGE_QUESTION
#define ENABLE_WIDE_RANGE_QUESTION 0
#endif

constexpr bool kWideRangeQuestion = (ENABLE_WIDE_RANGE_QUESTION != 0);

#endif
