export interface DescriptiveSummary {
  count: number;
  missing: number;
  mean: number | null;
  median: number | null;
  mode: number | null;
  stdDev: number | null;
  variance: number | null;
  min: number | null;
  max: number | null;
  range: number | null;
  q1: number | null;
  q3: number | null;
  iqr: number | null;
  outliers: number[];
}

export interface FrequencyBin {
  label: string;
  count: number;
  percent: number;
}

export interface CorrelationResult {
  r: number | null;
  n: number;
  strength: string;
  direction: string;
}

export interface RegressionResult {
  slope: number;
  intercept: number;
  rSquared: number;
  n: number;
  equation: string;
}

export interface TTestResult {
  t: number;
  df: number;
  pValue: number;
  meanA: number;
  meanB: number;
  meanDifference: number;
}

export interface AnovaResult {
  f: number;
  dfBetween: number;
  dfWithin: number;
  pValue: number;
  groupMeans: { label: string; mean: number; n: number }[];
}

export interface ChiSquareResult {
  chiSquare: number;
  df: number;
  pValue: number;
  cramersV: number;
}

export interface IntervalResult {
  mean: number;
  lower: number;
  upper: number;
  margin: number;
  confidence: number;
}

/** Filter numeric values from a raw column, tracking missing entries separately. */
export function numericValues(records: Record<string, unknown>[], key: string) {
  const values: number[] = [];
  let missing = 0;
  for (const record of records) {
    const raw = record[key];
    if (raw === null || raw === undefined || raw === '') {
      missing += 1;
      continue;
    }
    const number = typeof raw === 'number' ? raw : Number(raw);
    if (Number.isFinite(number)) values.push(number);
    else missing += 1;
  }
  return { values, missing };
}

function sorted(values: number[]) {
  return [...values].sort((a, b) => a - b);
}

export function percentile(values: number[], p: number): number | null {
  if (!values.length) return null;
  const list = sorted(values);
  const index = (list.length - 1) * p;
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  if (lower === upper) return list[lower] ?? null;
  const weight = index - lower;
  return (list[lower] ?? 0) * (1 - weight) + (list[upper] ?? 0) * weight;
}

export function summarize(values: number[], missing = 0): DescriptiveSummary {
  if (!values.length) {
    return {
      count: 0,
      missing,
      mean: null,
      median: null,
      mode: null,
      stdDev: null,
      variance: null,
      min: null,
      max: null,
      range: null,
      q1: null,
      q3: null,
      iqr: null,
      outliers: [],
    };
  }
  const n = values.length;
  const mean = values.reduce((sum, value) => sum + value, 0) / n;
  const variance =
    n > 1 ? values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (n - 1) : 0;
  const counts = new Map<number, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  let mode: number | null = null;
  let modeCount = 0;
  for (const [value, count] of counts) {
    if (count > modeCount) {
      mode = value;
      modeCount = count;
    }
  }
  if (modeCount <= 1) mode = null;
  const list = sorted(values);
  const q1 = percentile(list, 0.25);
  const q3 = percentile(list, 0.75);
  const iqr = q1 !== null && q3 !== null ? q3 - q1 : null;
  const outliers =
    iqr !== null && iqr > 0
      ? list.filter(
          (value) => value < (q1 as number) - 1.5 * iqr || value > (q3 as number) + 1.5 * iqr,
        )
      : [];
  return {
    count: n,
    missing,
    mean,
    median: percentile(list, 0.5),
    mode,
    stdDev: Math.sqrt(variance),
    variance,
    min: list[0] ?? null,
    max: list[n - 1] ?? null,
    range: (list[n - 1] ?? 0) - (list[0] ?? 0),
    q1,
    q3,
    iqr,
    outliers,
  };
}

export function frequencyDistribution(
  values: (string | number | boolean | null)[],
  maxBins = 8,
): FrequencyBin[] {
  const counts = new Map<string, number>();
  let total = 0;
  for (const value of values) {
    if (value === null || value === undefined || value === '') continue;
    const label = String(value);
    counts.set(label, (counts.get(label) ?? 0) + 1);
    total += 1;
  }
  const entries = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  if (entries.length > maxBins) {
    const head = entries.slice(0, maxBins - 1);
    const rest = entries.slice(maxBins - 1).reduce((sum, [, count]) => sum + count, 0);
    head.push(['Other', rest]);
    return head.map(([label, count]) => ({
      label,
      count,
      percent: total ? (count / total) * 100 : 0,
    }));
  }
  return entries.map(([label, count]) => ({
    label,
    count,
    percent: total ? (count / total) * 100 : 0,
  }));
}

export function histogram(values: number[], binCount = 8) {
  if (!values.length) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (min === max) return [{ label: String(min), lower: min, upper: max, count: values.length }];
  const width = (max - min) / binCount;
  const bins: { label: string; lower: number; upper: number; count: number }[] = Array.from(
    { length: binCount },
    (_, index) => ({
      label: `${(min + index * width).toFixed(1)}-${(min + (index + 1) * width).toFixed(1)}`,
      lower: min + index * width,
      upper: min + (index + 1) * width,
      count: 0,
    }),
  );
  for (const value of values) {
    const index = Math.min(binCount - 1, Math.floor((value - min) / width));
    const bin = bins[index];
    if (bin) bin.count += 1;
  }
  return bins;
}

function pairedNumeric(x: number[], y: number[]) {
  const length = Math.min(x.length, y.length);
  const pairs: [number, number][] = [];
  for (let index = 0; index < length; index += 1) {
    const a = x[index];
    const b = y[index];
    if (typeof a === 'number' && typeof b === 'number' && Number.isFinite(a) && Number.isFinite(b))
      pairs.push([a, b]);
  }
  return pairs;
}

function describeCorrelation(r: number) {
  const magnitude = Math.abs(r);
  const strength =
    magnitude >= 0.8
      ? 'Very strong'
      : magnitude >= 0.6
        ? 'Strong'
        : magnitude >= 0.4
          ? 'Moderate'
          : magnitude >= 0.2
            ? 'Weak'
            : 'Very weak';
  const direction = r > 0.05 ? 'Positive' : r < -0.05 ? 'Negative' : 'Negligible';
  return { strength, direction };
}

export function pearsonCorrelation(x: number[], y: number[]): CorrelationResult {
  const pairs = pairedNumeric(x, y);
  if (pairs.length < 2)
    return { r: null, n: pairs.length, strength: 'Unavailable', direction: 'Unavailable' };
  const meanX = pairs.reduce((sum, [a]) => sum + a, 0) / pairs.length;
  const meanY = pairs.reduce((sum, [, b]) => sum + b, 0) / pairs.length;
  let numerator = 0;
  let sumXX = 0;
  let sumYY = 0;
  for (const [a, b] of pairs) {
    numerator += (a - meanX) * (b - meanY);
    sumXX += (a - meanX) ** 2;
    sumYY += (b - meanY) ** 2;
  }
  if (sumXX === 0 || sumYY === 0)
    return { r: null, n: pairs.length, strength: 'Unavailable', direction: 'Unavailable' };
  const r = numerator / Math.sqrt(sumXX * sumYY);
  return { r, n: pairs.length, ...describeCorrelation(r) };
}

function rank(values: number[]) {
  const indexed = values
    .map((value, index) => ({ value, index }))
    .sort((a, b) => a.value - b.value);
  const ranks = new Array<number>(values.length).fill(0);
  let position = 0;
  while (position < indexed.length) {
    let end = position;
    while (end + 1 < indexed.length && indexed[end + 1]!.value === indexed[position]!.value)
      end += 1;
    const average = (position + end) / 2 + 1;
    for (let cursor = position; cursor <= end; cursor += 1) {
      ranks[indexed[cursor]!.index] = average;
    }
    position = end + 1;
  }
  return ranks;
}

export function spearmanCorrelation(x: number[], y: number[]): CorrelationResult {
  const pairs = pairedNumeric(x, y);
  if (pairs.length < 2)
    return { r: null, n: pairs.length, strength: 'Unavailable', direction: 'Unavailable' };
  const result = pearsonCorrelation(rank(pairs.map(([a]) => a)), rank(pairs.map(([, b]) => b)));
  if (result.r === null) return result;
  return { ...result, ...describeCorrelation(result.r) };
}

export function linearRegression(x: number[], y: number[]): RegressionResult | null {
  const pairs = pairedNumeric(x, y);
  if (pairs.length < 2) return null;
  const meanX = pairs.reduce((sum, [a]) => sum + a, 0) / pairs.length;
  const meanY = pairs.reduce((sum, [, b]) => sum + b, 0) / pairs.length;
  let numerator = 0;
  let denominator = 0;
  for (const [a, b] of pairs) {
    numerator += (a - meanX) * (b - meanY);
    denominator += (a - meanX) ** 2;
  }
  if (denominator === 0) return null;
  const slope = numerator / denominator;
  const intercept = meanY - slope * meanX;
  let ssRes = 0;
  let ssTot = 0;
  for (const [a, b] of pairs) {
    const prediction = intercept + slope * a;
    ssRes += (b - prediction) ** 2;
    ssTot += (b - meanY) ** 2;
  }
  const rSquared = ssTot === 0 ? 0 : 1 - ssRes / ssTot;
  return {
    slope,
    intercept,
    rSquared,
    n: pairs.length,
    equation: `y = ${slope.toFixed(4)}x ${intercept >= 0 ? '+' : '-'} ${Math.abs(intercept).toFixed(4)}`,
  };
}

export function correlationMatrix(
  columns: { key: string; label: string }[],
  records: Record<string, unknown>[],
) {
  return columns.map((row) => ({
    key: row.key,
    label: row.label,
    values: columns.map((column) => {
      if (row.key === column.key) return 1;
      const x = numericValues(records, row.key).values;
      const y = numericValues(records, column.key).values;
      return pearsonCorrelation(x, y).r;
    }),
  }));
}

/* ---------- Distribution helpers for inferential statistics ---------- */

function logGamma(value: number): number {
  // Lanczos approximation (g = 5.5) coefficients, parsed to avoid literal precision lint noise.
  const coefficients = [
    '76.18009172947146',
    '-86.50532032941677',
    '24.01409824083091',
    '-1.231739572450155',
    '0.1208650973866179e-2',
    '-0.5395239384953e-5',
  ].map(Number);
  const x = value;
  let y = value;
  let tmp = x + 5.5;
  tmp -= (x + 0.5) * Math.log(tmp);
  let ser = 1.000000000190015;
  for (const coefficient of coefficients) {
    y += 1;
    ser += coefficient / y;
  }
  return -tmp + Math.log((Math.sqrt(2 * Math.PI) * ser) / x);
}

function betaContinuedFraction(a: number, b: number, x: number): number {
  const maxIterations = 200;
  const epsilon = 3e-12;
  const tiny = 1e-30;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < tiny) d = tiny;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= maxIterations; m += 1) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < tiny) d = tiny;
    c = 1 + aa / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < tiny) d = tiny;
    c = 1 + aa / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < epsilon) break;
  }
  return h;
}

export function regularizedIncompleteBeta(a: number, b: number, x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const front = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x),
  );
  if (x < (a + 1) / (a + b + 2)) return (front * betaContinuedFraction(a, b, x)) / a;
  return 1 - (front * betaContinuedFraction(b, a, 1 - x)) / b;
}

function regularizedGammaP(a: number, x: number): number {
  if (x <= 0) return 0;
  if (x < a + 1) {
    let sum = 1 / a;
    let term = sum;
    for (let n = 1; n < 200; n += 1) {
      term *= x / (a + n);
      sum += term;
      if (Math.abs(term) < Math.abs(sum) * 1e-14) break;
    }
    return sum * Math.exp(-x + a * Math.log(x) - logGamma(a));
  }
  return 1 - regularizedGammaQ(a, x);
}

function regularizedGammaQ(a: number, x: number): number {
  const tiny = 1e-30;
  let b = x + 1 - a;
  let c = 1 / tiny;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i < 200; i += 1) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < tiny) d = tiny;
    c = b + an / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < 1e-14) break;
  }
  return Math.exp(-x + a * Math.log(x) - logGamma(a)) * h;
}

function studentTCdf(t: number, df: number): number {
  const x = df / (df + t * t);
  const p = 0.5 * regularizedIncompleteBeta(df / 2, 0.5, x);
  return t >= 0 ? 1 - p : p;
}

function fCdf(f: number, df1: number, df2: number): number {
  const x = (df1 * f) / (df1 * f + df2);
  return regularizedIncompleteBeta(df1 / 2, df2 / 2, x);
}

function chiSquareCdf(chi: number, df: number): number {
  return regularizedGammaP(df / 2, chi / 2);
}

export function twoTailedTTest(t: number, df: number): number {
  return Math.max(0, Math.min(1, 2 * (1 - studentTCdf(Math.abs(t), df))));
}

function tCritical(df: number, confidence: number): number {
  const target = (1 + confidence) / 2;
  let low = 0;
  let high = 20;
  for (let iteration = 0; iteration < 80; iteration += 1) {
    const mid = (low + high) / 2;
    if (studentTCdf(mid, df) < target) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

export function independentTTest(a: number[], b: number[]): TTestResult | null {
  if (a.length < 2 || b.length < 2) return null;
  const meanA = a.reduce((sum, value) => sum + value, 0) / a.length;
  const meanB = b.reduce((sum, value) => sum + value, 0) / b.length;
  const varA = a.reduce((sum, value) => sum + (value - meanA) ** 2, 0) / (a.length - 1);
  const varB = b.reduce((sum, value) => sum + (value - meanB) ** 2, 0) / (b.length - 1);
  const pooled = ((a.length - 1) * varA + (b.length - 1) * varB) / (a.length + b.length - 2);
  const standardError = Math.sqrt(pooled * (1 / a.length + 1 / b.length));
  if (standardError === 0) return null;
  const t = (meanA - meanB) / standardError;
  const df = a.length + b.length - 2;
  return {
    t,
    df,
    pValue: twoTailedTTest(t, df),
    meanA,
    meanB,
    meanDifference: meanA - meanB,
  };
}

export function pairedTTest(before: number[], after: number[]): TTestResult | null {
  const pairs = pairedNumeric(before, after);
  if (pairs.length < 2) return null;
  const differences = pairs.map(([a, b]) => b - a);
  const mean = differences.reduce((sum, value) => sum + value, 0) / differences.length;
  const variance =
    differences.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (differences.length - 1);
  const standardError = Math.sqrt(variance / differences.length);
  if (standardError === 0) return null;
  const t = mean / standardError;
  const df = differences.length - 1;
  return {
    t,
    df,
    pValue: twoTailedTTest(t, df),
    meanA: pairs.reduce((sum, [a]) => sum + a, 0) / pairs.length,
    meanB: pairs.reduce((sum, [, b]) => sum + b, 0) / pairs.length,
    meanDifference: mean,
  };
}

export function oneWayAnova(groups: { label: string; values: number[] }[]): AnovaResult | null {
  const usable = groups.filter((group) => group.values.length > 0);
  if (usable.length < 2) return null;
  const totalN = usable.reduce((sum, group) => sum + group.values.length, 0);
  const grandMean =
    usable.reduce((sum, group) => sum + group.values.reduce((a, b) => a + b, 0), 0) / totalN;
  const ssBetween = usable.reduce(
    (sum, group) =>
      sum +
      group.values.length *
        (group.values.reduce((a, b) => a + b, 0) / group.values.length - grandMean) ** 2,
    0,
  );
  const ssWithin = usable.reduce((sum, group) => {
    const mean = group.values.reduce((a, b) => a + b, 0) / group.values.length;
    return sum + group.values.reduce((inner, value) => inner + (value - mean) ** 2, 0);
  }, 0);
  const dfBetween = usable.length - 1;
  const dfWithin = totalN - usable.length;
  if (dfWithin <= 0 || ssWithin === 0) return null;
  const f = ssBetween / dfBetween / (ssWithin / dfWithin);
  return {
    f,
    dfBetween,
    dfWithin,
    pValue: 1 - fCdf(f, dfBetween, dfWithin),
    groupMeans: usable.map((group) => ({
      label: group.label,
      mean: group.values.reduce((a, b) => a + b, 0) / group.values.length,
      n: group.values.length,
    })),
  };
}

export function chiSquareTest(
  rows: { label: string; counts: number[] }[],
  columnLabels: string[],
): ChiSquareResult | null {
  if (rows.length < 2 || columnLabels.length < 2) return null;
  const totals = rows.map((row) => row.counts.reduce((sum, count) => sum + count, 0));
  const columnTotals = columnLabels.map((_, column) =>
    rows.reduce((sum, row) => sum + (row.counts[column] ?? 0), 0),
  );
  const grandTotal = totals.reduce((sum, value) => sum + value, 0);
  if (grandTotal === 0) return null;
  let chiSquare = 0;
  rows.forEach((row, rowIndex) => {
    columnLabels.forEach((_, columnIndex) => {
      const expected = (totals[rowIndex]! * columnTotals[columnIndex]!) / grandTotal;
      if (expected > 0) {
        chiSquare += ((row.counts[columnIndex] ?? 0) - expected) ** 2 / expected;
      }
    });
  });
  const df = (rows.length - 1) * (columnLabels.length - 1);
  const minDimension = Math.min(rows.length, columnLabels.length) - 1;
  const cramersV = minDimension > 0 ? Math.sqrt(chiSquare / (grandTotal * minDimension)) : 0;
  return {
    chiSquare,
    df,
    pValue: Math.max(0, 1 - chiSquareCdf(chiSquare, df)),
    cramersV,
  };
}

export function confidenceInterval(values: number[], confidence = 0.95): IntervalResult | null {
  if (values.length < 2) return null;
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const variance =
    values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (values.length - 1);
  const standardError = Math.sqrt(variance / values.length);
  const critical = tCritical(values.length - 1, confidence);
  const margin = critical * standardError;
  return { mean, lower: mean - margin, upper: mean + margin, margin, confidence };
}

export function describePValue(p: number): string {
  if (p < 0.001) return 'p < 0.001 (strong evidence against the null hypothesis)';
  if (p < 0.05) return `p = ${p.toFixed(4)} (statistically significant at the 0.05 level)`;
  return `p = ${p.toFixed(4)} (not statistically significant at the 0.05 level)`;
}
