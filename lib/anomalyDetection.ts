import { Transaction, AnomalyDetail } from '@/types';

/**
 * Z-score based anomaly detection engine
 * Each debit is scored against its category (60%) and the whole statement (40%).
 */

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function stdDev(values: number[], avg: number): number {
  if (values.length < 2) return 0;
  const variance = values.reduce((sum, v) => sum + Math.pow(v - avg, 2), 0) / values.length;
  return Math.sqrt(variance);
}

function zScore(value: number, avg: number, std: number): number {
  if (std === 0) return 0;
  return Math.abs((value - avg) / std);
}

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

/**
 * Generates a plain-English explanation for an anomaly.
 * Only states facts that come from the statement itself.
 */
function generateExplanation(
  tx: Transaction,
  zScoreVal: number,
  categoryMean: number,
  globalMean: number,
  type: AnomalyDetail['type']
): string {
  const absAmount = Math.abs(tx.amount);
  const times = (avg: number) => (avg > 0 ? (absAmount / avg).toFixed(1) : '0');
  const category = tx.category.toLowerCase();
  const score = `Z-score: ${zScoreVal.toFixed(1)}.`;

  switch (type) {
    case 'unknown_merchant':
      return `Unrecognised merchant that appears only once in this statement. ${inr(absAmount)} is ${times(globalMean)}x your average transaction.`;
    case 'subscription_spike':
      return `${inr(absAmount)} is ${times(categoryMean)}x your average subscription charge of ${inr(categoryMean)}. Check for a plan change or billing error. ${score}`;
    case 'high_amount':
      return `${inr(absAmount)} is far above your average ${category} spend of ${inr(categoryMean)} (${times(categoryMean)}x). ${score}`;
    case 'category_spike':
      return `${inr(absAmount)} is ${times(categoryMean)}x your average ${category} spend of ${inr(categoryMean)}. ${score}`;
  }
}

function classifyAnomalyType(
  tx: Transaction,
  isUnknown: boolean,
  zScoreVal: number
): AnomalyDetail['type'] {
  if (isUnknown) return 'unknown_merchant';
  if (tx.category === 'Subscription' && zScoreVal > 2) return 'subscription_spike';
  if (zScoreVal > 3.5) return 'high_amount';
  return 'category_spike';
}

export interface DetectionResult {
  transactions: Transaction[];
  anomalies: AnomalyDetail[];
}

export function detectAnomalies(transactions: Transaction[]): DetectionResult {
  const debits = transactions.filter(t => t.amount < 0);

  // Group amounts by category
  const categoryAmounts: Record<string, number[]> = {};
  for (const tx of debits) {
    if (!categoryAmounts[tx.category]) categoryAmounts[tx.category] = [];
    categoryAmounts[tx.category].push(Math.abs(tx.amount));
  }

  // Global stats
  const allAmounts = debits.map(t => Math.abs(t.amount));
  const globalMean = mean(allAmounts);
  const globalStd = stdDev(allAmounts, globalMean);

  // Track merchant history
  const merchantHistory: Record<string, number> = {};
  for (const tx of transactions) {
    const key = tx.description.toLowerCase();
    merchantHistory[key] = (merchantHistory[key] || 0) + 1;
  }

  const anomalies: AnomalyDetail[] = [];
  const updatedTransactions = transactions.map(tx => {
    if (tx.amount >= 0) {
      // Credits are never anomalies
      return { ...tx, isAnomaly: false, anomalyScore: 0, confidence: 0, explanation: '' };
    }

    const absAmount = Math.abs(tx.amount);
    const catAmounts = categoryAmounts[tx.category] || allAmounts;
    const catMean = mean(catAmounts);
    const catStd = stdDev(catAmounts, catMean);

    const catZ = zScore(absAmount, catMean, catStd);
    const globalZ = zScore(absAmount, globalMean, globalStd);
    const combinedZ = catZ * 0.6 + globalZ * 0.4;

    const isUnknown = tx.category === 'Uncategorized' && merchantHistory[tx.description.toLowerCase()] === 1;
    const isAnomaly = combinedZ > 1.8 || isUnknown;

    if (!isAnomaly) {
      return { ...tx, isAnomaly: false, anomalyScore: combinedZ / 5, confidence: 0, explanation: '' };
    }

    // Confidence: map z-score to 60–95%
    const confidence = Math.min(95, Math.round(60 + (combinedZ - 1.8) * 10));
    const anomalyScore = Math.min(1, combinedZ / 5);
    const type = classifyAnomalyType(tx, isUnknown, combinedZ);
    const explanation = generateExplanation(tx, combinedZ, catMean, globalMean, type);

    const anomalyDetail: AnomalyDetail = {
      transaction: { ...tx, isAnomaly: true, anomalyScore, confidence, explanation },
      confidence,
      explanation,
      type,
    };
    anomalies.push(anomalyDetail);

    return { ...tx, isAnomaly: true, anomalyScore, confidence, explanation };
  });

  // Sort anomalies by confidence descending
  anomalies.sort((a, b) => b.confidence - a.confidence);

  return { transactions: updatedTransactions, anomalies };
}
