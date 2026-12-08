/**
 * Règles comptables pures (testées) : une transaction du grand livre est un ensemble de lignes
 * entières, non nulles, dont la somme vaut exactement 0.
 */
export type LedgerLineInput = { accountId: string; amount: number };

export function assertBalanced(lines: readonly LedgerLineInput[]): void {
  if (lines.length < 2) throw new Error("Grand livre : au moins deux lignes par transaction");
  let sum = 0;
  for (const line of lines) {
    if (!Number.isSafeInteger(line.amount) || line.amount === 0) {
      throw new Error(`Grand livre : montant invalide (${line.amount})`);
    }
    sum += line.amount;
  }
  if (sum !== 0) throw new Error(`Grand livre : transaction déséquilibrée (somme = ${sum})`);
}

/** Variation nette par compte (plusieurs lignes peuvent viser le même compte). */
export function netByAccount(lines: readonly LedgerLineInput[]): Map<string, number> {
  const net = new Map<string, number>();
  for (const line of lines) net.set(line.accountId, (net.get(line.accountId) ?? 0) + line.amount);
  return net;
}
