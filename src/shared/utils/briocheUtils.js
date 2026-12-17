// src/shared/utils/briocheUtils.js
/**
 * Brioche row helpers
 *
 * Two-color brioche rows are stored as an object keyed by row number + pass:
 *   { '1a': {...}, '1b': {...}, '2a': {...}, '2b': {...}, ... '10a': {...} }
 *
 * Always use these helpers to read those keys. Never parse a key with
 * key.charAt(0) — that breaks at row 10 ("10a" reads as row 1).
 *
 * A brioche "row" is one a+b pair, so 20 rows = 40 passes.
 */

import { getConstructionTerms } from './ConstructionTerminology';

const ROW_KEY_PATTERN = /^(\d+)([ab])$/;

/**
 * Parse a key like "10a" into { rowNumber: 10, pass: 'a' }.
 * Returns null for anything that isn't a brioche row key.
 */
export const parseBriocheRowKey = (key) => {
    const match = ROW_KEY_PATTERN.exec(String(key));
    if (!match) return null;
    return { rowNumber: parseInt(match[1], 10), pass: match[2] };
};

/**
 * Sorted, unique row numbers present in a rows object: [1, 2, ..., 10]
 */
export const getBriocheRowNumbers = (rows) => {
    if (!rows || typeof rows !== 'object') return [];
    const numbers = Object.keys(rows)
        .map(parseBriocheRowKey)
        .filter(Boolean)
        .map(parsed => parsed.rowNumber);
    return [...new Set(numbers)].sort((a, b) => a - b);
};

/**
 * Row keys in knitting order: 1a, 1b, 2a, 2b, ... 10a, 10b
 */
export const getSortedBriocheRowKeys = (rows) => {
    if (!rows || typeof rows !== 'object') return [];
    return Object.keys(rows)
        .map(key => ({ key, parsed: parseBriocheRowKey(key) }))
        .filter(item => item.parsed)
        .sort((x, y) =>
            x.parsed.rowNumber - y.parsed.rowNumber ||
            x.parsed.pass.localeCompare(y.parsed.pass)
        )
        .map(item => item.key);
};

/**
 * Number of rows (a+b pairs) in the pattern repeat
 */
export const getBriocheRowsInPattern = (rows) => getBriocheRowNumbers(rows).length;

/**
 * Next row number to add (max + 1, or 1 when empty)
 */
export const getNextBriocheRowNumber = (rows) => {
    const numbers = getBriocheRowNumbers(rows);
    return numbers.length > 0 ? Math.max(...numbers) + 1 : 1;
};

/**
 * Renumber rows so they run 1..n with no gaps (used after deleting a pair).
 */
export const renumberBriocheRows = (rows) => {
    const renumbered = {};
    getBriocheRowNumbers(rows).forEach((oldNumber, index) => {
        const newNumber = index + 1;
        ['a', 'b'].forEach(pass => {
            const row = rows[`${oldNumber}${pass}`];
            if (row) renumbered[`${newNumber}${pass}`] = row;
        });
    });
    return renumbered;
};

/**
 * Which pattern row (1-based) applies to a given step row, wrapping on repeat.
 * Uses the actual row numbers, so it works even if numbering has gaps.
 */
export const getBriochePatternRowNumber = (rows, stepRow) => {
    const numbers = getBriocheRowNumbers(rows);
    if (numbers.length === 0) return null;
    const index = (Math.max(1, stepRow) - 1) % numbers.length;
    return numbers[index];
};

/**
 * Apply one pass (a or b) to a running stitch count.
 * stitchesRemaining (absolute) wins over stitchChange (relative).
 */
const applyPass = (row, runningStitches) => {
    if (!row) return runningStitches;
    if (row.stitchesRemaining !== null && row.stitchesRemaining !== undefined) {
        return row.stitchesRemaining;
    }
    return runningStitches + (row.stitchChange || 0);
};

/**
 * Stitch count after working `rowCount` brioche rows (pairs), row by row,
 * starting from `startingStitches`. Wraps around the pattern for repeats.
 */
export const calculateBriocheStitchesAfterRows = (rows, startingStitches, rowCount) => {
    const numbers = getBriocheRowNumbers(rows);
    let stitches = startingStitches || 0;
    if (numbers.length === 0) return stitches;

    for (let i = 0; i < rowCount; i++) {
        const rowNumber = numbers[i % numbers.length];
        stitches = applyPass(rows[`${rowNumber}a`], stitches);
        stitches = applyPass(rows[`${rowNumber}b`], stitches);
    }
    return stitches;
};

/**
 * Net stitch change for one full repeat of the pattern
 * (simple sum of stitchChange; absolute stitchesRemaining isn't repeatable).
 */
export const getBriocheStitchChangePerRepeat = (rows) => {
    if (!rows || typeof rows !== 'object') return 0;
    return getSortedBriocheRowKeys(rows)
        .reduce((sum, key) => sum + (rows[key]?.stitchChange || 0), 0);
};

/**
 * Label for a row number, construction-aware:
 *   flat  -> "Row 3 (RS)" / "Row 4 (WS)"
 *   round -> "Round 3"  (no RS/WS in the round)
 * Pass a pass letter ('a' | 'b') to get "Row 3a (RS)" / "Round 3a".
 */
export const getBriocheRowLabel = (rowNumber, construction, pass = '') => {
    const terms = getConstructionTerms(construction);
    const base = `${terms.Row} ${rowNumber}${pass}`;
    const side = getBriocheRowSide(rowNumber, construction);
    return side ? `${base} (${side})` : base;
};

/**
 * Side for a row number in flat brioche (both passes of a pair are on the
 * same side: you slide, not turn, between a and b). Null in the round.
 */
export const getBriocheRowSide = (rowNumber, construction) => {
    if (construction === 'round') return null;
    return rowNumber % 2 === 1 ? 'RS' : 'WS';
};

/**
 * Colors from the most recent two-color brioche step in a list of steps
 * (searching backwards, skipping non-brioche steps).
 * Returns { rowAColor, rowBColor } or null.
 */
export const getMostRecentBriocheColors = (steps = []) => {
    for (let i = steps.length - 1; i >= 0; i--) {
        const colorwork = steps[i]?.colorwork ||
            steps[i]?.wizardConfig?.colorwork ||
            steps[i]?.advancedWizardConfig?.colorwork;
        if (colorwork?.type === 'two_color_brioche' && colorwork.rowAColor && colorwork.rowBColor) {
            return { rowAColor: colorwork.rowAColor, rowBColor: colorwork.rowBColor };
        }
    }
    return null;
};
