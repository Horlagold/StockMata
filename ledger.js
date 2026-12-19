import { formatNaira } from './money.js';

/**
 * Pure daily flow, balance, and Check My Business preview calculations.
 * All money values are integer kobo.
 */

export function getSaleBalanceDueKobo(sale) {
  if (Number.isInteger(sale.balanceDueKobo)) {
    return Math.max(0, sale.balanceDueKobo);
  }
  return Math.max(0, (sale.totalKobo || 0) - (sale.paidKobo || 0));
}

export function getOpenDebts(sales) {
  return sales
    .filter((s) => getSaleBalanceDueKobo(s) > 0)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getTotalOutstandingDebtKobo(sales) {
  return sales.reduce((sum, s) => sum + getSaleBalanceDueKobo(s), 0);
}

export function getLowStockProducts(products) {
  return products.filter(
    (p) =>
      p.lowStockThreshold !== null &&
      p.lowStockThreshold !== undefined &&
      p.units <= p.lowStockThreshold
  );
}

export function getPendingStockChecks(stockChecks) {
  return stockChecks.filter((c) => c.status === 'pending_review');
}

export function getDailySummary({ sales, payments, expenses, damages, lagosDate }) {
  const daySales = sales.filter((s) => s.lagosDate === lagosDate);
  const dayPayments = payments.filter((p) => p.lagosDate === lagosDate);
  const dayExpenses = expenses.filter((e) => e.lagosDate === lagosDate);
  const dayDamages = damages.filter((d) => d.lagosDate === lagosDate);

  const salesTotalKobo = daySales.reduce((sum, s) => sum + s.totalKobo, 0);
  const receiptsTotalKobo = dayPayments.reduce((sum, p) => sum + p.amountKobo, 0);
  const expensesTotalKobo = dayExpenses.reduce((sum, e) => sum + e.amountKobo, 0);

  let cogsKobo = 0;
  let damageCostKobo = 0;
  const missingCostEntries = [];

  for (const sale of daySales) {
    if (!sale.costComplete || sale.costOfGoodsKobo === null || sale.costOfGoodsKobo === undefined) {
      missingCostEntries.push({
        type: 'sale',
        id: sale.id,
        label: `${sale.productName} × ${sale.quantity}`,
      });
    } else {
      cogsKobo += sale.costOfGoodsKobo;
    }
  }

  for (const dmg of dayDamages) {
    if (!dmg.costComplete || dmg.costKobo === null || dmg.costKobo === undefined) {
      missingCostEntries.push({
        type: 'damage',
        id: dmg.id,
        label: `Damage: ${dmg.productName} × ${dmg.quantity}`,
      });
    } else {
      damageCostKobo += dmg.costKobo;
    }
  }

  const profitComplete = missingCostEntries.length === 0;
  const profitKobo = profitComplete
    ? salesTotalKobo - cogsKobo - expensesTotalKobo - damageCostKobo
    : null;

  return {
    lagosDate,
    daySales,
    dayPayments,
    dayExpenses,
    dayDamages,
    salesTotalKobo,
    receiptsTotalKobo,
    cogsKobo,
    expensesTotalKobo,
    damageCostKobo,
    profitComplete,
    profitKobo,
    missingCostEntries,
  };
}

export function getProductLotsSummary(stockLots, productId) {
  return stockLots
    .filter((l) => l.productId === productId && l.remainingUnits > 0)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function getAvailableReportDates({ sales, payments, expenses, damages, activeLagosDate }) {
  const dates = new Set([activeLagosDate]);
  sales.forEach((s) => s.lagosDate && dates.add(s.lagosDate));
  payments.forEach((p) => p.lagosDate && dates.add(p.lagosDate));
  expenses.forEach((e) => e.lagosDate && dates.add(e.lagosDate));
  damages.forEach((d) => d.lagosDate && dates.add(d.lagosDate));
  return Array.from(dates).sort((a, b) => b.localeCompare(a));
}

/**
 * Preview FIFO cost impact without writing to IndexedDB, for Check My Business Before->After summary.
 */
export function previewFifoCost({ stockLots, product, unitsToConsume }) {
  if (unitsToConsume <= 0) {
    return { costKobo: 0, costComplete: true, remainingLots: stockLots };
  }
  const productLots = stockLots
    .filter((l) => l.productId === product.id && l.remainingUnits > 0)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  let left = unitsToConsume;
  let totalCost = 0;
  let costComplete = true;
  const nextLots = [];

  for (const lot of productLots) {
    if (left <= 0) {
      nextLots.push(lot);
      continue;
    }
    const take = Math.min(lot.remainingUnits, left);
    left -= take;
    nextLots.push({ ...lot, remainingUnits: lot.remainingUnits - take });
    if (lot.unitCostKobo === null || lot.unitCostKobo === undefined) {
      costComplete = false;
    } else {
      totalCost += take * lot.unitCostKobo;
    }
  }

  if (left > 0) {
    if (product.costKobo === null || product.costKobo === undefined) {
      costComplete = false;
    } else {
      totalCost += left * product.costKobo;
    }
  }

  return {
    costKobo: costComplete ? totalCost : null,
    costComplete,
    remainingLots: nextLots,
  };
}

function unitWord(n) {
  return n === 1 ? 'unit' : 'units';
}

/**
 * Generate plain-English sentences explaining a Check My Business adjustment
 * dynamically from actual calculated figures.
 */
export function buildCheckBusinessExplanation({
  productName,
  expectedUnits,
  countedUnits,
  afterStock,
  forgottenSaleUnits,
  forgottenSaleUncertain,
  saleTotalKobo,
  salePaidKobo,
  saleDebtKobo,
  customerLabel,
  saleFifo,
  damagedUnits,
  dmgFifo,
  personalUseUnits,
  unexplainedUnits,
  beforeSummary,
}) {
  const diff = countedUnits - expectedUnits;
  const lines = [];

  if (diff === 0) {
    lines.push(
      `Your shelf count for ${productName} matches your current records (${expectedUnits} ${unitWord(expectedUnits)}). No stock or money figures will change.`
    );
    return lines;
  }

  if (diff > 0) {
    lines.push(
      `You counted ${diff} more ${unitWord(diff)} of ${productName} than expected. Stock, sales, money received, debt, and profit stay unchanged while this excess is flagged for a recount.`
    );
    return lines;
  }

  const shortage = Math.abs(diff);
  const confirmSaleToday = forgottenSaleUnits > 0 && !forgottenSaleUncertain;
  const confirmedDrop =
    (confirmSaleToday ? forgottenSaleUnits : 0) + damagedUnits + personalUseUnits;

  const breakdown = [];
  if (forgottenSaleUnits > 0) {
    breakdown.push(
      forgottenSaleUncertain
        ? `${forgottenSaleUnits} older/uncertain ${unitWord(forgottenSaleUnits)} held for review`
        : `${forgottenSaleUnits} sold earlier`
    );
  }
  if (damagedUnits > 0) {
    breakdown.push(`${damagedUnits} damaged`);
  }
  if (personalUseUnits > 0) {
    breakdown.push(`${personalUseUnits} for personal use`);
  }
  if (unexplainedUnits > 0) {
    breakdown.push(`${unexplainedUnits} unexplained (kept on books)`);
  }

  let stockLine = `Out of ${shortage} missing ${unitWord(shortage)} of ${productName}: ${breakdown.join(', ')}.`;
  if (confirmedDrop > 0) {
    stockLine += ` Recorded stock drops from ${expectedUnits} to ${afterStock}.`;
  } else {
    stockLine += ` Recorded stock stays at ${expectedUnits}.`;
  }
  lines.push(stockLine);

  if (forgottenSaleUnits > 0 && forgottenSaleUncertain) {
    lines.push(
      `${forgottenSaleUnits} older or uncertain sale ${unitWord(forgottenSaleUnits)} will stay flagged for review without changing today's sales or receipts.`
    );
  }

  if (confirmSaleToday) {
    if (saleFifo.costComplete) {
      const saleProfit = saleTotalKobo - saleFifo.costKobo;
      if (saleProfit > 0) {
        lines.push(
          `You recorded ${forgottenSaleUnits} additional ${unitWord(forgottenSaleUnits)} in sales (${formatNaira(saleTotalKobo)}) and earned ${formatNaira(saleProfit)} profit.`
        );
      } else if (saleProfit === 0) {
        lines.push(
          `You recorded ${forgottenSaleUnits} additional ${unitWord(forgottenSaleUnits)} in sales (${formatNaira(saleTotalKobo)}) at cost, earning ₦0 profit.`
        );
      } else {
        lines.push(
          `You recorded ${forgottenSaleUnits} additional ${unitWord(forgottenSaleUnits)} in sales (${formatNaira(saleTotalKobo)}), which is a ${formatNaira(Math.abs(saleProfit))} loss below cost.`
        );
      }
    } else {
      lines.push(
        `You recorded ${forgottenSaleUnits} additional ${unitWord(forgottenSaleUnits)} in sales (${formatNaira(saleTotalKobo)}), but profit from this sale cannot be calculated because unit cost is missing.`
      );
    }

    if (saleTotalKobo === 0) {
      lines.push('Money received is ₦0 with no customer balance owed.');
    } else if (saleDebtKobo === 0) {
      lines.push(`You actually received ${formatNaira(salePaidKobo)} in full, with no new customer debt.`);
    } else {
      const who = customerLabel || 'Your customer';
      lines.push(
        `You actually received ${formatNaira(salePaidKobo)}. ${who} still owes you ${formatNaira(saleDebtKobo)}.`
      );
    }
  }

  if (damagedUnits > 0) {
    if (dmgFifo.costComplete) {
      lines.push(
        `${damagedUnits} damaged ${unitWord(damagedUnits)} cost you ${formatNaira(dmgFifo.costKobo)} as a loss.`
      );
    } else {
      lines.push(
        `${damagedUnits} damaged ${unitWord(damagedUnits)} will be deducted from stock, with missing unit cost.`
      );
    }
  }

  if (personalUseUnits > 0) {
    lines.push(
      `${personalUseUnits} ${unitWord(personalUseUnits)} taken for personal use reduces stock only, creating no sale and no business expense.`
    );
  }

  if (unexplainedUnits > 0) {
    lines.push(
      `${unexplainedUnits} unexplained ${unitWord(unexplainedUnits)} will stay on the books and be flagged for review.`
    );
  }

  if (confirmSaleToday || damagedUnits > 0) {
    const allCostsKnown =
      beforeSummary.profitComplete &&
      (!confirmSaleToday || saleFifo.costComplete) &&
      (damagedUnits === 0 || dmgFifo.costComplete);

    if (!allCostsKnown) {
      lines.push(
        "Today's overall profit will show as Profit incomplete because a required unit cost is missing."
      );
    } else {
      const netDelta =
        (confirmSaleToday ? saleTotalKobo - saleFifo.costKobo : 0) -
        (damagedUnits > 0 ? dmgFifo.costKobo : 0);

      if (netDelta > 0) {
        lines.push(`This leaves you with ${formatNaira(netDelta)} additional profit today.`);
      } else if (netDelta < 0) {
        lines.push(`Overall, this reduces today's profit by ${formatNaira(Math.abs(netDelta))}.`);
      } else {
        lines.push("Overall, today's profit stays unchanged (₦0 net change).");
      }
    }
  } else {
    lines.push("Today's sales, money received, debt, and profit stay unchanged.");
  }

  return lines;
}
