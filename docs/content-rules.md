# Allegro content rules

Approved by Craig, 10 December 2026, from Denise Halliday's review notes on the 4 December "across all units" list. These rules apply to every unit, quick check, misconception and AI-generated lesson, current and future. Each rule has a yes or no test.

The AI follows the short version in `prompts/_content-rules.md`. Rules a script can test are checked by `shared/contentRules.ts` (see `npm run content:report`). The rest are on the reviewer checklist.

When a rule and a reviewer disagree on a specific item, the reviewer wins and the rule is updated.

## Diagrams

**R1. Draw a diagram wherever the maths depends on one.** Trigonometry, area, perimeter, angles, shape, orientation and area-model questions always have a diagram, in the worked example and in the check question.

- Test: a unit or lesson on any of those topics has a diagram in both places.
- Not needed for pedagogy units (feedback, routines, workload).

**R2. Diagrams are roughly proportional, not to scale.** A 70° angle should look more than 50° and less than 80°; the largest angle sits opposite the longest side.

- Test: each marked angle looks within about 10° to 15° of its value.
- Test: side lengths and angles are in the same order (longest side opposite the largest angle, shortest opposite the smallest).
- Test: a side labelled longer looks longer, and right angles carry the square mark.
- Question diagrams (not worked examples) say "Not to scale" when measuring the picture would give the answer.

**R3. Vary shapes and orientations.** Shapes are not always regular, and are shown in typical and atypical orientations (a triangle does not always need a horizontal base).

- Test: a shape is regular only when the unit is about regular shapes.
- Test: where a unit or lesson has two or more shape diagrams, at least one is in an atypical orientation.
- Don't overdo it: typical first when a shape is introduced, then a mix. Keep Foundation to Year 2 mostly typical.

## Representations

**R4. Show the moves, not just the line.**

- Test: a number line used for an operation shows every jump as a labelled arrow (+5, −3).
- The same goes for area models (fill the cells step by step) and balances (show what is done to both sides).

**R5. Annotate tables.**

- Test: a ratio or pattern table shows the operation between columns (÷3, ×5) or the change between rows (+1 in x, +4 in y).
- Annotate the core idea and worked example fully. In a check question, leave the step students are meant to find blank.

**R6. Introduce a representation before using it, with its picture.**

- Test: the first time a bar model, number line, area model, ratio table or graph appears in a unit, one sentence says what it is and how to read it, and the picture is shown, not only described.

## Notation

**R7. Words first, then notation.**

- Test: an idea is described in words once, then written as a formula, and the formula is used from then on. For example, "the area is half the base times the perpendicular height", then $A = \frac{1}{2}bh$, then only $A = \frac{1}{2}bh$.
- A formula described in words a second time fails.
- Year level decides the notation: for Foundation to Year 4 the words may stay the right form for a long time.

**R8. Notation as it appears in Australian textbooks.** Horizontal fraction bars, italic pronumerals, $x^2$ (not "x squared" or x^2), × and ÷ signs, and a plain zero. This applies everywhere, including misconceptions, feedback and try tomorrow.

- Test: no plain-type fractions such as 2/3 or written powers outside maths formatting.

**R9. Letters stand for numbers, never objects (no fruit salad algebra).**

- Test: no pronumeral is described as an object ("a is apples"). "a is the number of apples" is allowed only in a real quantity context; "a number we don't know yet" is the default.

## Misconceptions

**R10. A misconception must be real, common and specific to the task.** All three must pass:

1. Students genuinely and commonly make this error (from research, a teaching source, or a reviewer's classroom experience), not an error that only sounds plausible.
2. A student would make it while doing this unit's task, not just somewhere in the topic.
3. At least one question has a wrong answer that this misconception explains.

The AI never writes its own misconceptions. It uses reviewed ones from `content/misconceptions.json`, and wrong options in its questions match common errors only.

## Method and sequence

**R11. Only use methods students have already learned.**

- Test: feedback, follow-ups and try tomorrow use the method the unit teaches.
- Test: anything that relies on another method states it as a condition, for example "If your class has already met all three kinds of percentage question...".

**R12. Worked examples start simple and build, and the check question matches them.** Positive numbers before negatives, one new feature at a time, and the check question looks like the last worked example.

## Wording

**R13. A comparison names both things and asks "which".**

- Test: no "bigger or smaller?" or "more or less?" question without both things named.
- Example: "One pizza is cut into 8 equal slices and the same size pizza into 5 equal slices. Which slice is bigger?"

**R14. Use the language of maths.** Try tomorrow and feedback use terms such as substitute, rate of change, y-intercept, part to part, partitioning and perpendicular height, with a plain-words gloss the first time.

## Reflect and context

**R15. Reflect prompts are about this unit's idea.**

- Test: the prompt names the unit's concept or misconception and could not be pasted into another unit unchanged.

**R16. Context units open with a scene and give concrete help.** A short scene (who, which year, which week of term) and at least one specific resource, routine or person to go to.

## Scope

**R17. No new units without Craig's go-ahead.** When a good misconception has no matching unit, park it in the bank rather than forcing it into a unit it doesn't fit.
