import {
  addProduct,
  collectDebtPayment,
  commitStockCheck,
  correctTransaction,
  createTestShop,
  getAppState,
  recordExpense,
  recordSale,
  recordStockDamage,
  restockProduct,
  saveDayClose,
  setSimulatedDateOffset,
  switchShop,
} from './db.js';
import {
  buildCheckBusinessExplanation,
  getAvailableReportDates,
  getDailySummary,
  getLowStockProducts,
  getOpenDebts,
  getPendingStockChecks,
  getProductLotsSummary,
  getSaleBalanceDueKobo,
  getTotalOutstandingDebtKobo,
  previewFifoCost,
} from './ledger.js';
import {
  formatLagosDateLabel,
  formatLagosTime,
  formatNaira,
  koboToInputString,
  parseNairaToKobo,
  parseWholeUnits,
} from './money.js';

const state = {
  tab: 'home',
  shops: [],
  activeShop: null,
  realToday: '',
  simulatedDayOffset: 0,
  activeLagosDate: '',
  reportDate: '',
  reportPanel: 'sales',
  products: [],
  stockLots: [],
  customers: [],
  sales: [],
  payments: [],
  expenses: [],
  damages: [],
  personalUses: [],
  stockChecks: [],
  dayCloses: [],
  corrections: [],

  selectedProductId: '',
  saleDraftQty: '1',
  saleDraftPrice: '',
  saleDraftPaid: '',
  salePaidTouched: false,
  saleCustomerSelect: '__new__',
  saleCustomerAlias: '',

  saleRequestId: '',
  productRequestId: '',
  restockRequestId: '',
  expenseRequestId: '',
  damageRequestId: '',
  collectRequestId: '',
  collectSaleId: '',
  checkRequestId: '',
  closeRequestId: '',
  correctionRequestId: '',

  chkProductId: '',
  chkExpectedAtStart: 0,
  chkPaidTouched: false,
  chkPreparedPayload: null,

  corrTargetType: '',
  corrTargetId: '',
  corrPreparedPayload: null,

  isSavingSale: false,
  isSavingProduct: false,
  isSavingRestock: false,
  isSavingExpense: false,
  isSavingDamage: false,
  isSavingCollect: false,
  isSavingCheck: false,
  isSavingClose: false,
  isSavingCorrection: false,
  isCreatingShop: false,

  lastReceipt: null,
  offlineVerified: false,
  offlineReason: 'Checking...',
};

const els = {
  activeShopName: document.getElementById('activeShopName'),
  shopSwitcherBtn: document.getElementById('shopSwitcherBtn'),
  offlineBadge: document.getElementById('offlineBadge'),
  simDateBanner: document.getElementById('simDateBanner'),
  simDateText: document.getElementById('simDateText'),
  simResetBtn: document.getElementById('simResetBtn'),
  globalAlert: document.getElementById('globalAlert'),

  views: {
    home: document.getElementById('view-home'),
    sell: document.getElementById('view-sell'),
    stock: document.getElementById('view-stock'),
    debts: document.getElementById('view-debts'),
    reports: document.getElementById('view-reports'),
  },
  navButtons: Array.from(document.querySelectorAll('.nav-btn')),

  homeEmptyState: document.getElementById('homeEmptyState'),
  homeActiveState: document.getElementById('homeActiveState'),
  homeShopTag: document.getElementById('homeShopTag'),
  homeDateLabel: document.getElementById('homeDateLabel'),
  emptyAddProductBtn: document.getElementById('emptyAddProductBtn'),
  emptyNewShopBtn: document.getElementById('emptyNewShopBtn'),
  homeRecordSaleBtn: document.getElementById('homeRecordSaleBtn'),
  homeAddStockBtn: document.getElementById('homeAddStockBtn'),
  homeRecordExpenseBtn: document.getElementById('homeRecordExpenseBtn'),
  homeCollectPayBtn: document.getElementById('homeCollectPayBtn'),
  homeCheckBusinessBtn: document.getElementById('homeCheckBusinessBtn'),
  homeCloseDayBtn: document.getElementById('homeCloseDayBtn'),
  homePendingCheckCard: document.getElementById('homePendingCheckCard'),
  homeRecountPendingBtn: document.getElementById('homeRecountPendingBtn'),
  homePendingCheckList: document.getElementById('homePendingCheckList'),
  homeTodaySales: document.getElementById('homeTodaySales'),
  homeTodayReceipts: document.getElementById('homeTodayReceipts'),
  homeTodayProfit: document.getElementById('homeTodayProfit'),
  homeTotalDebt: document.getElementById('homeTotalDebt'),
  homeLowStockCard: document.getElementById('homeLowStockCard'),
  homeViewLowStockBtn: document.getElementById('homeViewLowStockBtn'),
  homeLowStockList: document.getElementById('homeLowStockList'),
  homeOpenReportsBtn: document.getElementById('homeOpenReportsBtn'),
  homeRecentActivity: document.getElementById('homeRecentActivity'),

  sellNoProducts: document.getElementById('sellNoProducts'),
  sellAddProductBtn: document.getElementById('sellAddProductBtn'),
  sellForm: document.getElementById('sellForm'),
  sellDateBadge: document.getElementById('sellDateBadge'),
  sellError: document.getElementById('sellError'),
  sellProductSelect: document.getElementById('sellProductSelect'),
  sellQtyInput: document.getElementById('sellQtyInput'),
  qtyMinusBtn: document.getElementById('qtyMinusBtn'),
  qtyPlusBtn: document.getElementById('qtyPlusBtn'),
  sellPriceInput: document.getElementById('sellPriceInput'),
  sellPaidInput: document.getElementById('sellPaidInput'),
  payFullChip: document.getElementById('payFullChip'),
  payZeroChip: document.getElementById('payZeroChip'),
  sellCustomerSection: document.getElementById('sellCustomerSection'),
  sellCustomerSelect: document.getElementById('sellCustomerSelect'),
  sellNewCustomerField: document.getElementById('sellNewCustomerField'),
  sellCustomerAliasInput: document.getElementById('sellCustomerAliasInput'),
  previewTotal: document.getElementById('previewTotal'),
  previewPaid: document.getElementById('previewPaid'),
  previewDebt: document.getElementById('previewDebt'),
  previewUnitsLeft: document.getElementById('previewUnitsLeft'),
  saveSaleBtn: document.getElementById('saveSaleBtn'),

  saleReceiptCard: document.getElementById('saleReceiptCard'),
  receiptMeta: document.getElementById('receiptMeta'),
  receiptProduct: document.getElementById('receiptProduct'),
  receiptQtyPrice: document.getElementById('receiptQtyPrice'),
  receiptTotal: document.getElementById('receiptTotal'),
  receiptPaid: document.getElementById('receiptPaid'),
  receiptDebt: document.getElementById('receiptDebt'),
  receiptCustomerRow: document.getElementById('receiptCustomerRow'),
  receiptCustomer: document.getElementById('receiptCustomer'),
  receiptUnitsLeft: document.getElementById('receiptUnitsLeft'),
  receiptSellAgainBtn: document.getElementById('receiptSellAgainBtn'),
  receiptHomeBtn: document.getElementById('receiptHomeBtn'),

  stockCountLabel: document.getElementById('stockCountLabel'),
  stockAddProductBtn: document.getElementById('stockAddProductBtn'),
  stockAddStockBtn: document.getElementById('stockAddStockBtn'),
  stockList: document.getElementById('stockList'),

  debtsTotalDisplay: document.getElementById('debtsTotalDisplay'),
  debtsCountLabel: document.getElementById('debtsCountLabel'),
  debtsList: document.getElementById('debtsList'),

  reportDateSelect: document.getElementById('reportDateSelect'),
  reportPanelBtns: Array.from(document.querySelectorAll('[data-report-panel]')),
  repSalesVal: document.getElementById('repSalesVal'),
  repReceiptsVal: document.getElementById('repReceiptsVal'),
  repProfitVal: document.getElementById('repProfitVal'),
  repDebtVal: document.getElementById('repDebtVal'),
  reportDetailTitle: document.getElementById('reportDetailTitle'),
  reportDetailCount: document.getElementById('reportDetailCount'),
  reportDetailBody: document.getElementById('reportDetailBody'),
  reportRestocksCount: document.getElementById('reportRestocksCount'),
  reportRestocksList: document.getElementById('reportRestocksList'),
  reportCorrectionsCount: document.getElementById('reportCorrectionsCount'),
  reportCorrectionsList: document.getElementById('reportCorrectionsList'),

  productModal: document.getElementById('productModal'),
  closeProductModalBtn: document.getElementById('closeProductModalBtn'),
  productForm: document.getElementById('productForm'),
  productFormError: document.getElementById('productFormError'),
  prodNameInput: document.getElementById('prodNameInput'),
  prodUnitsInput: document.getElementById('prodUnitsInput'),
  prodThresholdInput: document.getElementById('prodThresholdInput'),
  prodCostInput: document.getElementById('prodCostInput'),
  prodPriceInput: document.getElementById('prodPriceInput'),
  prodCostUnknownChk: document.getElementById('prodCostUnknownChk'),
  saveProductBtn: document.getElementById('saveProductBtn'),

  restockModal: document.getElementById('restockModal'),
  closeRestockModalBtn: document.getElementById('closeRestockModalBtn'),
  restockForm: document.getElementById('restockForm'),
  restockFormError: document.getElementById('restockFormError'),
  restockProductSelect: document.getElementById('restockProductSelect'),
  restockUnitsInput: document.getElementById('restockUnitsInput'),
  restockCostInput: document.getElementById('restockCostInput'),
  restockPriceInput: document.getElementById('restockPriceInput'),
  restockCostUnknownChk: document.getElementById('restockCostUnknownChk'),
  saveRestockBtn: document.getElementById('saveRestockBtn'),

  expenseModal: document.getElementById('expenseModal'),
  closeExpenseModalBtn: document.getElementById('closeExpenseModalBtn'),
  expenseForm: document.getElementById('expenseForm'),
  expenseFormError: document.getElementById('expenseFormError'),
  expenseTitleInput: document.getElementById('expenseTitleInput'),
  expenseAmountInput: document.getElementById('expenseAmountInput'),
  saveExpenseBtn: document.getElementById('saveExpenseBtn'),

  damageModal: document.getElementById('damageModal'),
  closeDamageModalBtn: document.getElementById('closeDamageModalBtn'),
  damageForm: document.getElementById('damageForm'),
  damageFormError: document.getElementById('damageFormError'),
  damageProductSelect: document.getElementById('damageProductSelect'),
  damageQtyInput: document.getElementById('damageQtyInput'),
  damageNoteInput: document.getElementById('damageNoteInput'),
  saveDamageBtn: document.getElementById('saveDamageBtn'),

  collectModal: document.getElementById('collectModal'),
  closeCollectModalBtn: document.getElementById('closeCollectModalBtn'),
  collectForm: document.getElementById('collectForm'),
  collectFormError: document.getElementById('collectFormError'),
  collectDebtSummary: document.getElementById('collectDebtSummary'),
  collectAmountInput: document.getElementById('collectAmountInput'),
  saveCollectBtn: document.getElementById('saveCollectBtn'),

  shopModal: document.getElementById('shopModal'),
  closeShopModalBtn: document.getElementById('closeShopModalBtn'),
  newShopForm: document.getElementById('newShopForm'),
  shopFormError: document.getElementById('shopFormError'),
  newShopNameInput: document.getElementById('newShopNameInput'),
  createShopBtn: document.getElementById('createShopBtn'),
  shopList: document.getElementById('shopList'),
  presetBtns: Array.from(document.querySelectorAll('[data-shop-preset]')),
  modalDateStatus: document.getElementById('modalDateStatus'),
  modalSimNextBtn: document.getElementById('modalSimNextBtn'),
  modalSimResetBtn: document.getElementById('modalSimResetBtn'),

  checkModal: document.getElementById('checkModal'),
  closeCheckModalBtn: document.getElementById('closeCheckModalBtn'),
  checkError: document.getElementById('checkError'),
  checkStepEdit: document.getElementById('checkStepEdit'),
  checkStepPreview: document.getElementById('checkStepPreview'),
  checkProductSelect: document.getElementById('checkProductSelect'),
  checkExpectedVal: document.getElementById('checkExpectedVal'),
  checkDiffVal: document.getElementById('checkDiffVal'),
  checkCountedInput: document.getElementById('checkCountedInput'),
  checkMatchBox: document.getElementById('checkMatchBox'),
  checkExcessBox: document.getElementById('checkExcessBox'),
  checkShortageSection: document.getElementById('checkShortageSection'),
  checkAllocBadge: document.getElementById('checkAllocBadge'),
  chkOptionHeads: Array.from(document.querySelectorAll('[data-chk-focus]')),
  chkSaleCard: document.getElementById('chkSaleCard'),
  chkSaleQtyInput: document.getElementById('chkSaleQtyInput'),
  chkSaleDetails: document.getElementById('chkSaleDetails'),
  chkSalePriceInput: document.getElementById('chkSalePriceInput'),
  chkSaleTotalText: document.getElementById('chkSaleTotalText'),
  chkSalePaidInput: document.getElementById('chkSalePaidInput'),
  chkPayFullBtn: document.getElementById('chkPayFullBtn'),
  chkPayZeroBtn: document.getElementById('chkPayZeroBtn'),
  chkSaleBalanceText: document.getElementById('chkSaleBalanceText'),
  chkSaleCustomerSection: document.getElementById('chkSaleCustomerSection'),
  chkSaleCustomerSelect: document.getElementById('chkSaleCustomerSelect'),
  chkSaleNewCustomerField: document.getElementById('chkSaleNewCustomerField'),
  chkSaleCustomerAliasInput: document.getElementById('chkSaleCustomerAliasInput'),
  chkSaleUncertainChk: document.getElementById('chkSaleUncertainChk'),
  chkDamageCard: document.getElementById('chkDamageCard'),
  chkDamageQtyInput: document.getElementById('chkDamageQtyInput'),
  chkPersonalCard: document.getElementById('chkPersonalCard'),
  chkPersonalQtyInput: document.getElementById('chkPersonalQtyInput'),
  chkUnexplainedCard: document.getElementById('chkUnexplainedCard'),
  chkUnexplainedQtyInput: document.getElementById('chkUnexplainedQtyInput'),
  checkPrimaryActionBtn: document.getElementById('checkPrimaryActionBtn'),
  checkCancelBtn: document.getElementById('checkCancelBtn'),
  checkRecountBtn: document.getElementById('checkRecountBtn'),
  checkPreviewSummaryLabel: document.getElementById('checkPreviewSummaryLabel'),
  checkPreviewTableBody: document.getElementById('checkPreviewTableBody'),
  checkBusinessMeaningList: document.getElementById('checkBusinessMeaningList'),
  checkUnresolvedWarning: document.getElementById('checkUnresolvedWarning'),
  checkConfirmSaveBtn: document.getElementById('checkConfirmSaveBtn'),
  checkBackBtn: document.getElementById('checkBackBtn'),
  checkPreviewCancelBtn: document.getElementById('checkPreviewCancelBtn'),

  closeDayModal: document.getElementById('closeDayModal'),
  closeDayModalCloseBtn: document.getElementById('closeDayModalCloseBtn'),
  closeDayError: document.getElementById('closeDayError'),
  closeDayDateLabel: document.getElementById('closeDayDateLabel'),
  closeGoExpenseBtn: document.getElementById('closeGoExpenseBtn'),
  closeGoSaleBtn: document.getElementById('closeGoSaleBtn'),
  closeGoCollectBtn: document.getElementById('closeGoCollectBtn'),
  closeIssuesBox: document.getElementById('closeIssuesBox'),
  closePlainSummary: document.getElementById('closePlainSummary'),
  saveDayCloseBtn: document.getElementById('saveDayCloseBtn'),
  closeHistoryList: document.getElementById('closeHistoryList'),

  correctModal: document.getElementById('correctModal'),
  closeCorrectModalBtn: document.getElementById('closeCorrectModalBtn'),
  correctError: document.getElementById('correctError'),
  correctStepEdit: document.getElementById('correctStepEdit'),
  correctStepPreview: document.getElementById('correctStepPreview'),
  correctOriginalBox: document.getElementById('correctOriginalBox'),
  correctFieldsBox: document.getElementById('correctFieldsBox'),
  correctReasonInput: document.getElementById('correctReasonInput'),
  correctPreviewBtn: document.getElementById('correctPreviewBtn'),
  correctCancelBtn: document.getElementById('correctCancelBtn'),
  correctPreviewTableBody: document.getElementById('correctPreviewTableBody'),
  correctImpactBox: document.getElementById('correctImpactBox'),
  correctConfirmBtn: document.getElementById('correctConfirmBtn'),
  correctBackBtn: document.getElementById('correctBackBtn'),
  correctPreviewCancelBtn: document.getElementById('correctPreviewCancelBtn'),
};

function newRequestId(prefix) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function showAlert(el, message) {
  if (!message) {
    el.textContent = '';
    el.classList.add('hidden');
    return;
  }
  el.textContent = message;
  el.classList.remove('hidden');
}

function updateOfflineBadge() {
  const badge = els.offlineBadge;
  badge.classList.remove('ready', 'offline-now', 'error');

  if (!state.offlineVerified) {
    badge.textContent = state.offlineReason;
    if (state.offlineReason.toLowerCase().includes('unavailable')) {
      badge.classList.add('error');
    }
    return;
  }

  if (navigator.onLine) {
    badge.textContent = 'Offline ready';
    badge.classList.add('ready');
  } else {
    badge.textContent = 'Offline mode';
    badge.classList.add('offline-now');
  }
}

async function verifyOfflineReadiness() {
  try {
    if (!('indexedDB' in window) || !('serviceWorker' in navigator) || !('caches' in window)) {
      state.offlineVerified = false;
      state.offlineReason = 'Offline unavailable';
      updateOfflineBadge();
      return;
    }

    const registration = await navigator.serviceWorker.register('./sw.js', { scope: './' });
    await navigator.serviceWorker.ready;

    const activeWorker = registration.active || navigator.serviceWorker.controller;
    const [cachedHtml, cachedApp, cachedLedger] = await Promise.all([
      caches.match('./index.html'),
      caches.match('./app.js'),
      caches.match('./ledger.js'),
    ]);

    if (activeWorker && cachedHtml && cachedApp && cachedLedger) {
      state.offlineVerified = true;
      state.offlineReason = 'Offline ready';
    } else {
      state.offlineVerified = false;
      state.offlineReason = 'Updating cache...';
      setTimeout(() => {
        if (!state.offlineVerified) {
          verifyOfflineReadiness();
        }
      }, 700);
    }
  } catch (err) {
    state.offlineVerified = false;
    state.offlineReason = 'Offline unavailable';
    console.warn('Offline check failed:', err);
  }
  updateOfflineBadge();
}

function getSelectedProduct() {
  return state.products.find((p) => p.id === state.selectedProductId) || state.products[0] || null;
}

function resetSaleDraftForProduct(product) {
  state.saleDraftQty = '1';
  state.saleDraftPrice = product ? koboToInputString(product.priceKobo) : '';
  state.saleDraftPaid = product ? koboToInputString(product.priceKobo) : '';
  state.salePaidTouched = false;
  state.saleCustomerSelect = '__new__';
  state.saleCustomerAlias = '';
  state.saleRequestId = newRequestId('sale');
}

function setTab(tabName) {
  state.tab = tabName;
  Object.entries(els.views).forEach(([key, view]) => {
    view.classList.toggle('hidden', key !== tabName);
  });
  els.navButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
  if (tabName === 'sell') {
    if (!state.saleRequestId) {
      state.saleRequestId = newRequestId('sale');
    }
    renderSellView();
  }
  if (tabName === 'reports') {
    renderReportsView();
  }
}

function renderTopBar() {
  const shopName = state.activeShop ? state.activeShop.name : 'Shop';
  els.activeShopName.textContent = shopName;
  els.homeShopTag.textContent = shopName;

  const isSim = state.simulatedDayOffset > 0;
  els.simDateBanner.classList.toggle('hidden', !isSim);
  if (isSim) {
    els.simDateText.textContent = `Simulated date: ${formatLagosDateLabel(state.activeLagosDate)} (+${state.simulatedDayOffset}d)`;
    els.modalDateStatus.textContent = `Simulated +${state.simulatedDayOffset}d`;
    els.modalDateStatus.className = 'badge badge-amber';
  } else {
    els.modalDateStatus.textContent = 'Real today';
    els.modalDateStatus.className = 'badge badge-emerald';
  }
}

function renderHomeView() {
  const hasProducts = state.products.length > 0;
  els.homeEmptyState.classList.toggle('hidden', hasProducts);
  els.homeActiveState.classList.toggle('hidden', !hasProducts);
  if (!hasProducts) {
    return;
  }

  const dateText = formatLagosDateLabel(state.activeLagosDate);
  els.homeDateLabel.textContent =
    state.simulatedDayOffset > 0
      ? `Simulated (Lagos): ${dateText}`
      : `Today (Lagos): ${dateText}`;

  const summary = getDailySummary({
    sales: state.sales,
    payments: state.payments,
    expenses: state.expenses,
    damages: state.damages,
    lagosDate: state.activeLagosDate,
  });
  const totalDebtKobo = getTotalOutstandingDebtKobo(state.sales);

  els.homeTodaySales.textContent = formatNaira(summary.salesTotalKobo);
  els.homeTodayReceipts.textContent = formatNaira(summary.receiptsTotalKobo);

  els.homeTodayProfit.classList.remove('emerald', 'amber', 'danger');
  if (!summary.profitComplete) {
    els.homeTodayProfit.textContent = 'Profit incomplete';
    els.homeTodayProfit.classList.add('amber');
  } else {
    els.homeTodayProfit.textContent = formatNaira(summary.profitKobo);
    els.homeTodayProfit.classList.add(summary.profitKobo < 0 ? 'danger' : 'emerald');
  }

  els.homeTotalDebt.textContent = formatNaira(totalDebtKobo);
  els.homeTotalDebt.classList.toggle('amber', totalDebtKobo > 0);
  els.homeCollectPayBtn.textContent =
    totalDebtKobo > 0 ? `Collect (${formatNaira(totalDebtKobo)})` : 'Collect payment';

  const lowItems = getLowStockProducts(state.products);
  els.homeLowStockCard.classList.toggle('hidden', lowItems.length === 0);
  if (lowItems.length > 0) {
    els.homeLowStockList.textContent = lowItems
      .map((p) => `${p.name} (${p.units} left, alert ≤ ${p.lowStockThreshold})`)
      .join(' • ');
  }

  const pendingChecks = getPendingStockChecks(state.stockChecks);
  els.homePendingCheckCard.classList.toggle('hidden', pendingChecks.length === 0);
  if (pendingChecks.length > 0) {
    els.homePendingCheckList.textContent = pendingChecks
      .map((c) => {
        if (c.excessUnits > 0) return `${c.productName}: +${c.excessUnits} excess`;
        const parts = [];
        if (c.unexplainedUnits > 0) parts.push(`${c.unexplainedUnits} unexplained`);
        if (c.uncertainSaleUnits > 0) parts.push(`${c.uncertainSaleUnits} older sale`);
        return `${c.productName}: ${parts.join(', ')}`;
      })
      .join(' • ');
  }

  // Recent activity across sales, collections, expenses, damages, restocks, personal use
  const prodNameById = new Map(state.products.map((p) => [p.id, p.name]));
  const events = [
    ...state.sales.map((s) => ({
      createdAt: s.createdAt,
      title: `Sale: ${s.productName} × ${s.quantity}`,
      meta: `${s.lagosDate} • ${s.balanceDueKobo > 0 ? `Debt ${formatNaira(s.balanceDueKobo)}` : 'Paid in full'}${s.correctionCount ? ' • Corrected' : ''}`,
      amount: formatNaira(s.totalKobo),
      tone: 'var(--ink)',
      correctType: 'sale',
      correctId: s.id,
    })),
    ...state.payments
      .filter((p) => p.kind === 'debt_collection')
      .map((p) => ({
        createdAt: p.createdAt,
        title: `Collection: ${p.customerAlias || 'Customer'}`,
        meta: `${p.lagosDate} • Debt repayment${p.correctionCount ? ' • Corrected' : ''}`,
        amount: `+${formatNaira(p.amountKobo)}`,
        tone: 'var(--emerald-dark)',
        correctType: 'debt_collection',
        correctId: p.id,
      })),
    ...state.expenses.map((e) => ({
      createdAt: e.createdAt,
      title: `Expense: ${e.title}`,
      meta: `${e.lagosDate} • Operating expense${e.correctionCount ? ' • Corrected' : ''}`,
      amount: `-${formatNaira(e.amountKobo)}`,
      tone: 'var(--danger)',
      correctType: 'expense',
      correctId: e.id,
    })),
    ...state.damages.map((d) => ({
      createdAt: d.createdAt,
      title: `Damage: ${d.productName} × ${d.quantity}`,
      meta: `${d.lagosDate} • ${d.note}${d.correctionCount ? ' • Corrected' : ''}`,
      amount: d.costComplete ? `-${formatNaira(d.costKobo)}` : 'Cost missing',
      tone: 'var(--amber-ink)',
      correctType: 'damage',
      correctId: d.id,
    })),
    ...state.stockLots
      .filter((l) => l.source === 'restock')
      .map((l) => ({
        createdAt: l.createdAt,
        title: `Restock: ${l.productName || prodNameById.get(l.productId) || 'Product'} +${l.initialUnits}`,
        meta: `${l.lagosDate || l.createdAt.slice(0, 10)} • ${l.unitCostKobo === null ? 'Cost missing' : `Cost ${formatNaira(l.unitCostKobo)}`}${l.correctionCount ? ' • Corrected' : ''}`,
        amount: `+${l.initialUnits}`,
        tone: 'var(--emerald-dark)',
        correctType: 'restock',
        correctId: l.id,
      })),
    ...state.personalUses.map((u) => ({
      createdAt: u.createdAt,
      title: `Personal use: ${u.productName} × ${u.quantity}`,
      meta: `${u.lagosDate} • No sale or expense`,
      amount: 'Stock only',
      tone: 'var(--muted)',
      correctType: '',
      correctId: '',
    })),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  els.homeRecentActivity.innerHTML = '';
  if (events.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'muted';
    empty.style.margin = '2px 0 0';
    empty.textContent = 'No activity recorded in this shop yet.';
    els.homeRecentActivity.appendChild(empty);
    return;
  }

  events.slice(0, 5).forEach((ev) => {
    const row = document.createElement('div');
    row.className = 'list-item';

    const left = document.createElement('div');
    const title = document.createElement('div');
    title.className = 'item-title';
    title.textContent = ev.title;
    const meta = document.createElement('div');
    meta.className = 'item-meta';
    meta.textContent = ev.meta;
    left.append(title, meta);

    const right = document.createElement('div');
    right.style.display = 'flex';
    right.style.alignItems = 'center';
    right.style.gap = '6px';

    const amt = document.createElement('strong');
    amt.textContent = ev.amount;
    amt.style.color = ev.tone;
    amt.style.whiteSpace = 'nowrap';
    right.appendChild(amt);

    if (ev.correctType) {
      const cBtn = document.createElement('button');
      cBtn.type = 'button';
      cBtn.className = 'chip-btn';
      cBtn.style.minHeight = '44px';
      cBtn.textContent = 'Correct';
      cBtn.addEventListener('click', () => openCorrectModal(ev.correctType, ev.correctId));
      right.appendChild(cBtn);
    }

    row.append(left, right);
    els.homeRecentActivity.appendChild(row);
  });
}

function updateSalePreview() {
  const product = getSelectedProduct();
  if (!product) return;

  const qtyParsed = parseWholeUnits(els.sellQtyInput.value, { min: 1, label: 'Quantity' });
  const priceParsed = parseNairaToKobo(els.sellPriceInput.value);

  const qty = qtyParsed.ok ? qtyParsed.value : 0;
  const unitPriceKobo = priceParsed.ok ? priceParsed.kobo : 0;
  const totalKobo = qty * unitPriceKobo;

  if (!state.salePaidTouched && qtyParsed.ok && priceParsed.ok) {
    els.sellPaidInput.value = koboToInputString(totalKobo);
    state.saleDraftPaid = els.sellPaidInput.value;
  }

  const paidParsed = parseNairaToKobo(els.sellPaidInput.value || '0');
  const paidKobo = paidParsed.ok ? paidParsed.kobo : 0;
  const debtKobo = totalKobo - paidKobo;

  els.previewTotal.textContent = qtyParsed.ok && priceParsed.ok ? formatNaira(totalKobo) : '₦0';
  els.previewPaid.textContent = paidParsed.ok ? formatNaira(paidKobo) : '₦0';

  if (paidParsed.ok && paidKobo > totalKobo) {
    els.previewDebt.textContent = 'Exceeds total';
    els.previewDebt.style.color = 'var(--danger)';
  } else {
    els.previewDebt.textContent = formatNaira(Math.max(0, debtKobo));
    els.previewDebt.style.color = debtKobo > 0 ? 'var(--amber-ink)' : 'var(--ink)';
  }

  const unitsAfter = product.units - qty;
  if (!qtyParsed.ok) {
    els.previewUnitsLeft.textContent = `${product.units} available`;
    els.previewUnitsLeft.style.color = 'var(--muted)';
  } else if (unitsAfter < 0) {
    els.previewUnitsLeft.textContent = `Only ${product.units} left`;
    els.previewUnitsLeft.style.color = 'var(--danger)';
  } else {
    els.previewUnitsLeft.textContent = String(unitsAfter);
    els.previewUnitsLeft.style.color = 'var(--emerald-dark)';
  }

  const needsCustomer = qtyParsed.ok && priceParsed.ok && paidKobo < totalKobo;
  els.sellCustomerSection.classList.toggle('hidden', !needsCustomer);
  els.sellNewCustomerField.classList.toggle(
    'hidden',
    !needsCustomer || state.saleCustomerSelect !== '__new__'
  );
}

function renderSellView() {
  const hasProducts = state.products.length > 0;
  els.sellNoProducts.classList.toggle('hidden', hasProducts);

  if (!hasProducts) {
    els.sellForm.classList.add('hidden');
    els.saleReceiptCard.classList.add('hidden');
    return;
  }

  if (state.lastReceipt) {
    els.sellForm.classList.add('hidden');
    els.saleReceiptCard.classList.remove('hidden');
    const { sale, product } = state.lastReceipt;
    els.receiptMeta.textContent = `${state.activeShop.name} • ${sale.lagosDate} • ${formatLagosTime(sale.createdAt)}`;
    els.receiptProduct.textContent = sale.productName;
    els.receiptQtyPrice.textContent = `${sale.quantity} × ${formatNaira(sale.unitPriceKobo)}`;
    els.receiptTotal.textContent = formatNaira(sale.totalKobo);
    els.receiptPaid.textContent = formatNaira(sale.paidKobo);
    els.receiptDebt.textContent = formatNaira(sale.balanceDueKobo);
    els.receiptUnitsLeft.textContent = String(product.units);

    if (sale.customerId) {
      els.receiptCustomerRow.classList.remove('hidden');
      els.receiptCustomer.textContent = `${sale.customerAlias} (${sale.customerCode || sale.customerId.slice(-5)})`;
    } else {
      els.receiptCustomerRow.classList.add('hidden');
    }
    return;
  }

  els.saleReceiptCard.classList.add('hidden');
  els.sellForm.classList.remove('hidden');
  els.sellDateBadge.textContent = state.activeLagosDate;

  if (!state.products.some((p) => p.id === state.selectedProductId)) {
    state.selectedProductId = state.products[0].id;
    resetSaleDraftForProduct(state.products[0]);
  } else if (state.saleDraftPrice === '') {
    resetSaleDraftForProduct(getSelectedProduct());
  }

  els.sellProductSelect.innerHTML = '';
  state.products.forEach((product) => {
    const opt = document.createElement('option');
    opt.value = product.id;
    opt.textContent = `${product.name} — ${formatNaira(product.priceKobo)} (${product.units} left)`;
    if (product.id === state.selectedProductId) opt.selected = true;
    els.sellProductSelect.appendChild(opt);
  });

  els.sellCustomerSelect.innerHTML = '';
  const newOpt = document.createElement('option');
  newOpt.value = '__new__';
  newOpt.textContent = '+ New customer alias';
  els.sellCustomerSelect.appendChild(newOpt);
  state.customers.forEach((cust) => {
    const opt = document.createElement('option');
    opt.value = cust.id;
    opt.textContent = `${cust.alias} (${cust.code})`;
    els.sellCustomerSelect.appendChild(opt);
  });
  els.sellCustomerSelect.value = state.saleCustomerSelect;
  els.sellCustomerAliasInput.value = state.saleCustomerAlias;

  els.sellQtyInput.value = state.saleDraftQty;
  els.sellPriceInput.value = state.saleDraftPrice;
  els.sellPaidInput.value = state.saleDraftPaid;
  updateSalePreview();
}

function renderStockView() {
  const count = state.products.length;
  els.stockCountLabel.textContent = `${count} product${count === 1 ? '' : 's'}`;
  els.stockAddStockBtn.disabled = count === 0;
  els.stockList.innerHTML = '';

  if (count === 0) {
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML =
      '<p class="muted" style="margin:0">No products in this shop yet. Tap <strong>Add product</strong> to start.</p>';
    els.stockList.appendChild(card);
    return;
  }

  state.products.forEach((product) => {
    const item = document.createElement('div');
    item.className = 'list-item list-item-col';

    const topRow = document.createElement('div');
    topRow.style.display = 'flex';
    topRow.style.justifyContent = 'space-between';
    topRow.style.alignItems = 'flex-start';
    topRow.style.gap = '8px';

    const left = document.createElement('div');
    const title = document.createElement('div');
    title.className = 'item-title';
    title.textContent = product.name;

    const lots = getProductLotsSummary(state.stockLots, product.id);
    const lotText =
      lots.length > 1
        ? `${lots.length} FIFO batches`
        : product.costKobo === null
        ? 'Cost missing'
        : `Cost ${formatNaira(product.costKobo)}`;

    const meta = document.createElement('div');
    meta.className = 'item-meta';
    meta.textContent = `Sell ${formatNaira(product.priceKobo)} • ${lotText}`;
    left.append(title, meta);

    const stockBadge = document.createElement('span');
    let badgeClass = 'badge badge-emerald';
    if (product.units === 0) {
      badgeClass = 'badge badge-danger';
    } else if (
      product.lowStockThreshold !== null &&
      product.units <= product.lowStockThreshold
    ) {
      badgeClass = 'badge badge-amber';
    }
    stockBadge.className = badgeClass;
    stockBadge.textContent = `${product.units} left`;

    topRow.append(left, stockBadge);

    const actions = document.createElement('div');
    actions.className = 'item-actions';

    const sellBtn = document.createElement('button');
    sellBtn.type = 'button';
    sellBtn.className = 'btn btn-soft btn-sm';
    sellBtn.textContent = 'Sell';
    sellBtn.disabled = product.units === 0;
    sellBtn.addEventListener('click', () => {
      state.selectedProductId = product.id;
      state.lastReceipt = null;
      resetSaleDraftForProduct(product);
      showAlert(els.sellError, '');
      setTab('sell');
    });

    const restockBtn = document.createElement('button');
    restockBtn.type = 'button';
    restockBtn.className = 'btn btn-secondary btn-sm';
    restockBtn.textContent = 'Restock';
    restockBtn.addEventListener('click', () => openRestockModal(product.id));

    const dmgBtn = document.createElement('button');
    dmgBtn.type = 'button';
    dmgBtn.className = 'btn btn-secondary btn-sm';
    dmgBtn.textContent = 'Damage';
    dmgBtn.disabled = product.units === 0;
    dmgBtn.addEventListener('click', () => openDamageModal(product.id));

    actions.append(sellBtn, restockBtn, dmgBtn);
    item.append(topRow, actions);
    els.stockList.appendChild(item);
  });
}

function renderDebtsView() {
  const openDebts = getOpenDebts(state.sales);
  const totalDebtKobo = getTotalOutstandingDebtKobo(state.sales);

  els.debtsTotalDisplay.textContent = formatNaira(totalDebtKobo);
  els.debtsCountLabel.textContent = `${openDebts.length} open debt${openDebts.length === 1 ? '' : 's'}`;
  els.debtsList.innerHTML = '';

  if (openDebts.length === 0) {
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML =
      '<p class="muted" style="margin:0">No outstanding debt in this shop. Partial or credit sales appear here.</p>';
    els.debtsList.appendChild(card);
    return;
  }

  openDebts.forEach((sale) => {
    const due = getSaleBalanceDueKobo(sale);
    const card = document.createElement('div');
    card.className = 'list-item';

    const left = document.createElement('div');
    const title = document.createElement('div');
    title.className = 'item-title';
    const code = sale.customerCode ? ` (${sale.customerCode})` : '';
    title.textContent = `${sale.customerAlias || 'Customer'}${code}`;

    const meta = document.createElement('div');
    meta.className = 'item-meta';
    meta.textContent = `${sale.productName} × ${sale.quantity} • ${sale.lagosDate}`;

    const dueLine = document.createElement('div');
    dueLine.className = 'item-meta';
    dueLine.style.color = 'var(--amber-ink)';
    dueLine.style.fontWeight = '700';
    dueLine.textContent = `Due ${formatNaira(due)} (Total ${formatNaira(sale.totalKobo)}, Paid ${formatNaira(sale.paidKobo)})`;

    left.append(title, meta, dueLine);

    const collectBtn = document.createElement('button');
    collectBtn.type = 'button';
    collectBtn.className = 'btn btn-primary btn-sm';
    collectBtn.textContent = 'Collect';
    collectBtn.addEventListener('click', () => openCollectModal(sale.id));

    card.append(left, collectBtn);
    els.debtsList.appendChild(card);
  });
}

function renderReportsView() {
  const dates = getAvailableReportDates({
    sales: state.sales,
    payments: state.payments,
    expenses: state.expenses,
    damages: state.damages,
    activeLagosDate: state.activeLagosDate,
  });

  if (!dates.includes(state.reportDate)) {
    state.reportDate = state.activeLagosDate;
  }

  els.reportDateSelect.innerHTML = '';
  dates.forEach((d) => {
    const opt = document.createElement('option');
    opt.value = d;
    const tag = d === state.activeLagosDate ? ' (Active day)' : '';
    opt.textContent = `${formatLagosDateLabel(d)} — ${d}${tag}`;
    if (d === state.reportDate) opt.selected = true;
    els.reportDateSelect.appendChild(opt);
  });

  const summary = getDailySummary({
    sales: state.sales,
    payments: state.payments,
    expenses: state.expenses,
    damages: state.damages,
    lagosDate: state.reportDate,
  });
  const openDebts = getOpenDebts(state.sales);
  const totalDebtKobo = getTotalOutstandingDebtKobo(state.sales);

  els.repSalesVal.textContent = formatNaira(summary.salesTotalKobo);
  els.repReceiptsVal.textContent = formatNaira(summary.receiptsTotalKobo);

  els.repProfitVal.classList.remove('emerald', 'amber', 'danger');
  if (!summary.profitComplete) {
    els.repProfitVal.textContent = 'Profit incomplete';
    els.repProfitVal.classList.add('amber');
  } else {
    els.repProfitVal.textContent = formatNaira(summary.profitKobo);
    els.repProfitVal.classList.add(summary.profitKobo < 0 ? 'danger' : 'emerald');
  }
  els.repDebtVal.textContent = formatNaira(totalDebtKobo);

  els.reportPanelBtns.forEach((btn) => {
    btn.classList.toggle('active-report', btn.dataset.reportPanel === state.reportPanel);
  });

  els.reportDetailBody.innerHTML = '';
  const panel = state.reportPanel;

  if (panel === 'sales') {
    els.reportDetailTitle.textContent = `Sales on ${state.reportDate}`;
    els.reportDetailCount.textContent = `${summary.daySales.length} entries`;
    if (summary.daySales.length === 0) {
      els.reportDetailBody.innerHTML = '<p class="muted" style="margin:0">No sales on this Lagos date.</p>';
      renderReportRestocksAndCorrections();
      return;
    }
    summary.daySales.forEach((s) => {
      const row = document.createElement('div');
      row.className = 'list-item';
      const left = document.createElement('div');
      const title = document.createElement('div');
      title.className = 'item-title';
      title.textContent = `${s.productName} × ${s.quantity} @ ${formatNaira(s.unitPriceKobo)}`;
      const meta = document.createElement('div');
      meta.className = 'item-meta';
      const costText = s.costComplete ? `Cost ${formatNaira(s.costOfGoodsKobo)}` : 'Cost missing';
      const due = getSaleBalanceDueKobo(s);
      meta.textContent = `${formatLagosTime(s.createdAt)} • ${costText} • Paid ${formatNaira(s.paidKobo)}${due > 0 ? ` • Due ${formatNaira(due)}` : ''}${s.correctionCount ? ' • Corrected' : ''}`;
      left.append(title, meta);

      const right = document.createElement('div');
      right.style.display = 'flex';
      right.style.alignItems = 'center';
      right.style.gap = '6px';
      const totalEl = document.createElement('strong');
      totalEl.textContent = formatNaira(s.totalKobo);
      const cBtn = document.createElement('button');
      cBtn.type = 'button';
      cBtn.className = 'chip-btn';
      cBtn.style.minHeight = '44px';
      cBtn.textContent = 'Correct';
      cBtn.addEventListener('click', () => openCorrectModal('sale', s.id));
      right.append(totalEl, cBtn);

      row.append(left, right);
      els.reportDetailBody.appendChild(row);
    });
    renderReportRestocksAndCorrections();
    return;
  }

  if (panel === 'receipts') {
    els.reportDetailTitle.textContent = `Receipts on ${state.reportDate}`;
    els.reportDetailCount.textContent = `${summary.dayPayments.length} entries`;
    if (summary.dayPayments.length === 0) {
      els.reportDetailBody.innerHTML = '<p class="muted" style="margin:0">No money received on this Lagos date.</p>';
      renderReportRestocksAndCorrections();
      return;
    }
    summary.dayPayments.forEach((p) => {
      const row = document.createElement('div');
      row.className = 'list-item';
      const left = document.createElement('div');
      const title = document.createElement('div');
      title.className = 'item-title';
      const kindLabel = p.kind === 'debt_collection' ? 'Debt collection' : 'Sale payment';
      const who = p.customerCode ? `${p.customerAlias} (${p.customerCode})` : p.customerAlias || 'Walk-in';
      title.textContent = `${kindLabel} • ${who}`;
      const meta = document.createElement('div');
      meta.className = 'item-meta';
      meta.textContent = `${formatLagosTime(p.createdAt)} • ${p.kind === 'debt_collection' ? 'Sales & profit unchanged' : 'Initial sale payment'}${p.correctionCount ? ' • Corrected' : ''}`;
      left.append(title, meta);

      const right = document.createElement('div');
      right.style.display = 'flex';
      right.style.alignItems = 'center';
      right.style.gap = '6px';
      const amtEl = document.createElement('strong');
      amtEl.style.color = 'var(--emerald-dark)';
      amtEl.textContent = formatNaira(p.amountKobo);
      const cBtn = document.createElement('button');
      cBtn.type = 'button';
      cBtn.className = 'chip-btn';
      cBtn.style.minHeight = '44px';
      cBtn.textContent = 'Correct';
      cBtn.addEventListener('click', () =>
        p.kind === 'debt_collection'
          ? openCorrectModal('debt_collection', p.id)
          : openCorrectModal('sale', p.saleId)
      );
      right.append(amtEl, cBtn);

      row.append(left, right);
      els.reportDetailBody.appendChild(row);
    });
    renderReportRestocksAndCorrections();
    return;
  }

  if (panel === 'profit') {
    els.reportDetailTitle.textContent = `Profit breakdown (${state.reportDate})`;
    els.reportDetailCount.textContent = summary.profitComplete ? 'Complete' : 'Incomplete';

    const box = document.createElement('div');
    box.className = 'summary-box';
    const rows = [
      ['Sales revenue', formatNaira(summary.salesTotalKobo), false],
      ['Less: Cost of units sold (FIFO)', summary.profitComplete ? `-${formatNaira(summary.cogsKobo)}` : 'Missing cost', false],
      ['Less: Operating expenses', `-${formatNaira(summary.expensesTotalKobo)}`, false],
      ['Less: Stock damage at cost', summary.profitComplete ? `-${formatNaira(summary.damageCostKobo)}` : 'Missing cost', false],
      ['Recorded profit', summary.profitComplete ? formatNaira(summary.profitKobo) : 'Profit incomplete', true],
    ];
    rows.forEach(([label, val, isTotal]) => {
      const r = document.createElement('div');
      r.className = isTotal ? 'summary-row summary-total' : 'summary-row';
      const s1 = document.createElement('span');
      s1.textContent = label;
      const s2 = document.createElement(isTotal ? 'span' : 'strong');
      s2.textContent = val;
      r.append(s1, s2);
      box.appendChild(r);
    });
    els.reportDetailBody.appendChild(box);

    if (!summary.profitComplete) {
      const warn = document.createElement('div');
      warn.className = 'alert alert-amber';
      warn.textContent = `Missing unit cost for: ${summary.missingCostEntries.map((m) => m.label).join(', ')}`;
      els.reportDetailBody.appendChild(warn);
    }

    summary.dayExpenses.forEach((e) => {
      const row = document.createElement('div');
      row.className = 'list-item';
      const left = document.createElement('div');
      const title = document.createElement('div');
      title.className = 'item-title';
      title.textContent = `Expense: ${e.title}`;
      const meta = document.createElement('div');
      meta.className = 'item-meta';
      meta.textContent = `${formatLagosTime(e.createdAt)}${e.correctionCount ? ' • Corrected' : ''}`;
      left.append(title, meta);

      const right = document.createElement('div');
      right.style.display = 'flex';
      right.style.alignItems = 'center';
      right.style.gap = '6px';
      const amtEl = document.createElement('strong');
      amtEl.style.color = 'var(--danger)';
      amtEl.textContent = `-${formatNaira(e.amountKobo)}`;
      const cBtn = document.createElement('button');
      cBtn.type = 'button';
      cBtn.className = 'chip-btn';
      cBtn.style.minHeight = '44px';
      cBtn.textContent = 'Correct';
      cBtn.addEventListener('click', () => openCorrectModal('expense', e.id));
      right.append(amtEl, cBtn);

      row.append(left, right);
      els.reportDetailBody.appendChild(row);
    });

    summary.dayDamages.forEach((d) => {
      const row = document.createElement('div');
      row.className = 'list-item';
      const left = document.createElement('div');
      const title = document.createElement('div');
      title.className = 'item-title';
      title.textContent = `Damage: ${d.productName} × ${d.quantity}`;
      const meta = document.createElement('div');
      meta.className = 'item-meta';
      meta.textContent = `${d.note}${d.correctionCount ? ' • Corrected' : ''}`;
      left.append(title, meta);

      const right = document.createElement('div');
      right.style.display = 'flex';
      right.style.alignItems = 'center';
      right.style.gap = '6px';
      const amtEl = document.createElement('strong');
      amtEl.style.color = 'var(--amber-ink)';
      amtEl.textContent = d.costComplete ? `-${formatNaira(d.costKobo)}` : 'Missing cost';
      const cBtn = document.createElement('button');
      cBtn.type = 'button';
      cBtn.className = 'chip-btn';
      cBtn.style.minHeight = '44px';
      cBtn.textContent = 'Correct';
      cBtn.addEventListener('click', () => openCorrectModal('damage', d.id));
      right.append(amtEl, cBtn);

      row.append(left, right);
      els.reportDetailBody.appendChild(row);
    });
    renderReportRestocksAndCorrections();
    return;
  }

  // panel === 'debt'
  els.reportDetailTitle.textContent = 'Outstanding debt (all days)';
  els.reportDetailCount.textContent = `${openDebts.length} open`;
  if (openDebts.length === 0) {
    els.reportDetailBody.innerHTML = '<p class="muted" style="margin:0">No outstanding customer debt.</p>';
    renderReportRestocksAndCorrections();
    return;
  }
  openDebts.forEach((s) => {
    const due = getSaleBalanceDueKobo(s);
    const row = document.createElement('div');
    row.className = 'list-item';

    const left = document.createElement('div');
    const code = s.customerCode ? ` (${s.customerCode})` : '';
    const title = document.createElement('div');
    title.className = 'item-title';
    title.textContent = `${s.customerAlias || 'Customer'}${code}`;
    const meta = document.createElement('div');
    meta.className = 'item-meta';
    meta.textContent = `${s.productName} × ${s.quantity} • ${s.lagosDate} • Due ${formatNaira(due)}`;
    left.append(title, meta);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-primary btn-sm';
    btn.textContent = 'Collect';
    btn.addEventListener('click', () => openCollectModal(s.id));

    row.append(left, btn);
    els.reportDetailBody.appendChild(row);
  });
  renderReportRestocksAndCorrections();
}

function renderReportRestocksAndCorrections() {
  const prodNameById = new Map(state.products.map((p) => [p.id, p.name]));
  const dayRestocks = state.stockLots.filter(
    (l) => l.source === 'restock' && (l.lagosDate || l.createdAt.slice(0, 10)) === state.reportDate
  );

  els.reportRestocksCount.textContent = String(dayRestocks.length);
  els.reportRestocksList.innerHTML = '';
  if (dayRestocks.length === 0) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.style.margin = '0';
    p.textContent = 'No stock additions on this Lagos date.';
    els.reportRestocksList.appendChild(p);
  } else {
    dayRestocks.forEach((l) => {
      const row = document.createElement('div');
      row.className = 'list-item';
      const left = document.createElement('div');
      const title = document.createElement('div');
      title.className = 'item-title';
      title.textContent = `${l.productName || prodNameById.get(l.productId) || 'Product'} +${l.initialUnits}`;
      const meta = document.createElement('div');
      meta.className = 'item-meta';
      const used = l.initialUnits - l.remainingUnits;
      meta.textContent = `${l.unitCostKobo === null ? 'Cost missing' : `Cost ${formatNaira(l.unitCostKobo)}`} • ${l.remainingUnits} left${used > 0 ? ` (${used} used)` : ''}${l.correctionCount ? ' • Corrected' : ''}`;
      left.append(title, meta);

      const cBtn = document.createElement('button');
      cBtn.type = 'button';
      cBtn.className = 'chip-btn';
      cBtn.style.minHeight = '44px';
      cBtn.textContent = 'Correct';
      cBtn.addEventListener('click', () => openCorrectModal('restock', l.id));

      row.append(left, cBtn);
      els.reportRestocksList.appendChild(row);
    });
  }

  els.reportCorrectionsCount.textContent = String(state.corrections.length);
  els.reportCorrectionsList.innerHTML = '';
  if (state.corrections.length === 0) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.style.margin = '0';
    p.textContent = 'No corrections made yet.';
    els.reportCorrectionsList.appendChild(p);
  } else {
    state.corrections.slice(0, 10).forEach((c) => {
      const row = document.createElement('div');
      row.className = 'list-item list-item-col';
      const title = document.createElement('div');
      title.className = 'item-title';
      title.textContent = `${c.targetLabel} • ${c.lagosDate}`;
      const meta = document.createElement('div');
      meta.className = 'item-meta';
      meta.textContent = `${c.impactSummary}${c.reason ? ` (${c.reason})` : ''}`;
      row.append(title, meta);
      els.reportCorrectionsList.appendChild(row);
    });
  }
}

function renderShopModal() {
  els.shopList.innerHTML = '';
  state.shops.forEach((shop) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    const isActive = state.activeShop && shop.id === state.activeShop.id;
    btn.className = `shop-list-btn${isActive ? ' active' : ''}`;

    const nameSpan = document.createElement('span');
    nameSpan.style.fontWeight = '600';
    nameSpan.textContent = shop.name;

    const statusSpan = document.createElement('span');
    statusSpan.className = isActive ? 'badge badge-emerald' : 'muted';
    statusSpan.textContent = isActive ? 'Active' : 'Switch';

    btn.append(nameSpan, statusSpan);
    btn.addEventListener('click', async () => {
      if (isActive) {
        closeShopModal();
        return;
      }
      try {
        await switchShop(shop.id);
        state.lastReceipt = null;
        state.selectedProductId = '';
        state.saleDraftPrice = '';
        state.saleRequestId = newRequestId('sale');
        showAlert(els.sellError, '');
        await refreshState();
        closeShopModal();
      } catch (err) {
        showAlert(els.shopFormError, err.message);
      }
    });
    els.shopList.appendChild(btn);
  });
}

function renderAll() {
  renderTopBar();
  renderHomeView();
  renderSellView();
  renderStockView();
  renderDebtsView();
  renderReportsView();
  if (!els.shopModal.hidden) {
    renderShopModal();
  }
}

async function refreshState() {
  try {
    const next = await getAppState();
    state.shops = next.shops;
    state.activeShop = next.activeShop;
    state.realToday = next.realToday;
    state.simulatedDayOffset = next.simulatedDayOffset;
    state.activeLagosDate = next.activeLagosDate;
    if (!state.reportDate || state.simulatedDayOffset > 0) {
      state.reportDate = next.activeLagosDate;
    }
    state.products = next.products;
    state.stockLots = next.stockLots;
    state.customers = next.customers;
    state.sales = next.sales;
    state.payments = next.payments;
    state.expenses = next.expenses;
    state.damages = next.damages;
    state.personalUses = next.personalUses;
    state.stockChecks = next.stockChecks;
    state.dayCloses = next.dayCloses;
    state.corrections = next.corrections || [];
    showAlert(els.globalAlert, '');
    renderAll();
  } catch (err) {
    showAlert(els.globalAlert, err.message || 'Could not load shop records.');
  }
}

function openProductModal() {
  showAlert(els.productFormError, '');
  state.productRequestId = newRequestId('prod');
  els.prodCostInput.disabled = els.prodCostUnknownChk.checked;
  els.productModal.hidden = false;
  els.prodNameInput.focus();
}

function openRestockModal(productId = '') {
  if (state.products.length === 0) {
    openProductModal();
    return;
  }
  showAlert(els.restockFormError, '');
  state.restockRequestId = newRequestId('restock');
  els.restockProductSelect.innerHTML = '';
  state.products.forEach((p) => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = `${p.name} (${p.units} left)`;
    els.restockProductSelect.appendChild(opt);
  });
  const targetId = productId || state.products[0].id;
  els.restockProductSelect.value = targetId;
  const prod = state.products.find((p) => p.id === targetId);
  els.restockPriceInput.value = prod ? koboToInputString(prod.priceKobo) : '';
  els.restockCostUnknownChk.checked = false;
  els.restockCostInput.disabled = false;
  els.restockModal.hidden = false;
}

function openExpenseModal() {
  showAlert(els.expenseFormError, '');
  state.expenseRequestId = newRequestId('exp');
  els.expenseModal.hidden = false;
  els.expenseTitleInput.focus();
}

function openDamageModal(productId = '') {
  const available = state.products.filter((p) => p.units > 0);
  if (available.length === 0) {
    showAlert(els.globalAlert, 'No stock available to mark as damaged.');
    return;
  }
  showAlert(els.damageFormError, '');
  state.damageRequestId = newRequestId('dmg');
  els.damageProductSelect.innerHTML = '';
  available.forEach((p) => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = `${p.name} (${p.units} left)`;
    els.damageProductSelect.appendChild(opt);
  });
  if (productId && available.some((p) => p.id === productId)) {
    els.damageProductSelect.value = productId;
  }
  els.damageModal.hidden = false;
}

function openCollectModal(saleId) {
  const sale = state.sales.find((s) => s.id === saleId);
  if (!sale) return;
  const due = getSaleBalanceDueKobo(sale);
  state.collectSaleId = sale.id;
  state.collectRequestId = newRequestId('collect');
  showAlert(els.collectFormError, '');

  const code = sale.customerCode ? ` (${sale.customerCode})` : '';
  els.collectDebtSummary.innerHTML = '';
  [
    ['Customer', `${sale.customerAlias || 'Customer'}${code}`, false],
    ['Sale', `${sale.productName} × ${sale.quantity} (${sale.lagosDate})`, false],
    ['Amount due', formatNaira(due), true],
  ].forEach(([label, val, isTotal]) => {
    const r = document.createElement('div');
    r.className = isTotal ? 'summary-row summary-total' : 'summary-row';
    const s1 = document.createElement('span');
    s1.textContent = label;
    const s2 = document.createElement(isTotal ? 'span' : 'strong');
    s2.textContent = val;
    r.append(s1, s2);
    els.collectDebtSummary.appendChild(r);
  });
  els.collectAmountInput.value = koboToInputString(due);
  els.collectModal.hidden = false;
  els.collectAmountInput.focus();
}

function openShopModal() {
  showAlert(els.shopFormError, '');
  renderShopModal();
  els.shopModal.hidden = false;
}

function closeShopModal() {
  els.shopModal.hidden = true;
}

function getCheckProduct() {
  return state.products.find((p) => p.id === state.chkProductId) || state.products[0] || null;
}

function resetCheckFieldsForProduct(product) {
  state.chkProductId = product ? product.id : '';
  state.chkExpectedAtStart = product ? product.units : 0;
  state.chkPaidTouched = false;
  state.chkPreparedPayload = null;
  els.checkCountedInput.value = '';
  els.chkSaleQtyInput.value = '0';
  els.chkDamageQtyInput.value = '0';
  els.chkPersonalQtyInput.value = '0';
  els.chkUnexplainedQtyInput.value = '0';
  els.chkSalePriceInput.value = product ? koboToInputString(product.priceKobo) : '0';
  els.chkSalePaidInput.value = '0';
  els.chkSaleCustomerSelect.value = '__new__';
  els.chkSaleCustomerAliasInput.value = '';
  els.chkSaleUncertainChk.checked = false;
  showAlert(els.checkError, '');
}

function populateCheckCustomerSelect() {
  const prev = els.chkSaleCustomerSelect.value || '__new__';
  els.chkSaleCustomerSelect.innerHTML = '';
  const newOpt = document.createElement('option');
  newOpt.value = '__new__';
  newOpt.textContent = '+ New customer name or alias';
  els.chkSaleCustomerSelect.appendChild(newOpt);
  state.customers.forEach((cust) => {
    const opt = document.createElement('option');
    opt.value = cust.id;
    opt.textContent = `${cust.alias} (${cust.code})`;
    els.chkSaleCustomerSelect.appendChild(opt);
  });
  els.chkSaleCustomerSelect.value = Array.from(els.chkSaleCustomerSelect.options).some(
    (o) => o.value === prev
  )
    ? prev
    : '__new__';
}

function openCheckModal(productId = '') {
  if (state.products.length === 0) {
    openProductModal();
    return;
  }
  state.checkRequestId = newRequestId('chk');
  els.checkProductSelect.innerHTML = '';
  state.products.forEach((p) => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = `${p.name} (${p.units} expected)`;
    els.checkProductSelect.appendChild(opt);
  });
  const target =
    state.products.find((p) => p.id === productId) || state.products[0];
  els.checkProductSelect.value = target.id;
  populateCheckCustomerSelect();
  resetCheckFieldsForProduct(target);
  els.checkStepEdit.classList.remove('hidden');
  els.checkStepPreview.classList.add('hidden');
  els.checkModal.hidden = false;
  updateCheckView();
  els.checkCountedInput.focus();
}

function closeCheckModal() {
  els.checkModal.hidden = true;
  state.chkPreparedPayload = null;
  showAlert(els.checkError, '');
}

function updateCheckView() {
  const product = getCheckProduct();
  if (!product) return;

  const expected = state.chkExpectedAtStart;
  els.checkExpectedVal.textContent = String(expected);

  const rawCount = els.checkCountedInput.value.trim();
  els.checkMatchBox.classList.add('hidden');
  els.checkExcessBox.classList.add('hidden');
  els.checkShortageSection.classList.add('hidden');
  els.checkRecountBtn.classList.add('hidden');

  if (rawCount === '') {
    els.checkDiffVal.textContent = '-';
    els.checkDiffVal.style.color = 'var(--muted)';
    els.checkPrimaryActionBtn.textContent = 'Preview';
    els.checkPrimaryActionBtn.disabled = true;
    return;
  }

  const countParsed = parseWholeUnits(rawCount, { min: 0, label: 'Counted stock' });
  if (!countParsed.ok) {
    els.checkDiffVal.textContent = 'Invalid';
    els.checkDiffVal.style.color = 'var(--danger)';
    els.checkPrimaryActionBtn.disabled = true;
    return;
  }

  const counted = countParsed.value;
  const diff = counted - expected;

  if (diff === 0) {
    els.checkDiffVal.textContent = '0 (Match)';
    els.checkDiffVal.style.color = 'var(--emerald-dark)';
    els.checkMatchBox.classList.remove('hidden');
    els.checkPrimaryActionBtn.textContent = 'Confirm match';
    els.checkPrimaryActionBtn.disabled = false;
    return;
  }

  if (diff > 0) {
    els.checkDiffVal.textContent = `+${diff} excess`;
    els.checkDiffVal.style.color = 'var(--amber-ink)';
    els.checkExcessBox.classList.remove('hidden');
    els.checkRecountBtn.classList.remove('hidden');
    els.checkPrimaryActionBtn.textContent = 'Flag excess for review';
    els.checkPrimaryActionBtn.disabled = false;
    return;
  }

  // Shortage case
  const shortage = Math.abs(diff);
  els.checkDiffVal.textContent = `-${shortage} short`;
  els.checkDiffVal.style.color = 'var(--amber-ink)';
  els.checkShortageSection.classList.remove('hidden');
  els.checkRecountBtn.classList.remove('hidden');

  const pSale = parseWholeUnits(els.chkSaleQtyInput.value || '0', { min: 0, label: 'Forgotten Sale' });
  const pDmg = parseWholeUnits(els.chkDamageQtyInput.value || '0', { min: 0, label: 'Damaged Goods' });
  const pPers = parseWholeUnits(els.chkPersonalQtyInput.value || '0', { min: 0, label: 'Personal Use' });
  const pUnexp = parseWholeUnits(els.chkUnexplainedQtyInput.value || '0', { min: 0, label: 'Unexplained/Missing Stock' });

  const saleQty = pSale.ok ? pSale.value : 0;
  const dmgQty = pDmg.ok ? pDmg.value : 0;
  const persQty = pPers.ok ? pPers.value : 0;
  const unexpQty = pUnexp.ok ? pUnexp.value : 0;

  els.chkSaleCard.classList.toggle('active', saleQty > 0);
  els.chkDamageCard.classList.toggle('active', dmgQty > 0);
  els.chkPersonalCard.classList.toggle('active', persQty > 0);
  els.chkUnexplainedCard.classList.toggle('active', unexpQty > 0);

  els.chkSaleDetails.classList.toggle('hidden', saleQty <= 0);
  if (saleQty > 0) {
    const priceParsed = parseNairaToKobo(els.chkSalePriceInput.value);
    const unitPriceKobo = priceParsed.ok ? priceParsed.kobo : 0;
    const totalKobo = saleQty * unitPriceKobo;

    if (!state.chkPaidTouched && priceParsed.ok) {
      els.chkSalePaidInput.value = koboToInputString(totalKobo);
    }

    const paidParsed = parseNairaToKobo(els.chkSalePaidInput.value || '0');
    const paidKobo = paidParsed.ok ? paidParsed.kobo : 0;
    const balKobo = totalKobo - paidKobo;

    els.chkSaleTotalText.textContent = priceParsed.ok ? formatNaira(totalKobo) : '₦0';
    if (paidParsed.ok && paidKobo > totalKobo) {
      els.chkSaleBalanceText.textContent = 'Exceeds total';
      els.chkSaleBalanceText.style.color = 'var(--danger)';
    } else {
      els.chkSaleBalanceText.textContent = formatNaira(Math.max(0, balKobo));
      els.chkSaleBalanceText.style.color = balKobo > 0 ? 'var(--amber-ink)' : 'var(--ink)';
    }

    const showCust = !els.chkSaleUncertainChk.checked && priceParsed.ok && paidKobo < totalKobo;
    els.chkSaleCustomerSection.classList.toggle('hidden', !showCust);
    els.chkSaleNewCustomerField.classList.toggle(
      'hidden',
      !showCust || els.chkSaleCustomerSelect.value !== '__new__'
    );
  }

  const allValid = pSale.ok && pDmg.ok && pPers.ok && pUnexp.ok;
  const sum = saleQty + dmgQty + persQty + unexpQty;
  els.checkAllocBadge.textContent = `${sum} of ${shortage}`;
  els.checkAllocBadge.className =
    allValid && sum === shortage ? 'badge badge-emerald' : 'badge badge-amber';

  els.checkPrimaryActionBtn.textContent = 'Preview Before & After';
  els.checkPrimaryActionBtn.disabled = !(allValid && sum === shortage);
}

function buildAndValidateCheckPayload() {
  const product = getCheckProduct();
  if (!product) {
    throw new Error('Select a product.');
  }
  const countParsed = parseWholeUnits(els.checkCountedInput.value, {
    min: 0,
    label: 'Counted stock',
  });
  if (!countParsed.ok) {
    throw new Error(countParsed.error);
  }

  const countedUnits = countParsed.value;
  const expectedUnits = state.chkExpectedAtStart;
  const diff = countedUnits - expectedUnits;
  const shortage = diff < 0 ? Math.abs(diff) : 0;

  let forgottenSaleUnits = 0;
  let forgottenSalePriceKobo = 0;
  let forgottenSalePaidKobo = 0;
  let forgottenSaleCustomerId = null;
  let forgottenSaleCustomerAlias = '';
  let forgottenSaleUncertain = false;
  let damagedUnits = 0;
  let personalUseUnits = 0;
  let unexplainedUnits = 0;

  if (shortage > 0) {
    const pSale = parseWholeUnits(els.chkSaleQtyInput.value || '0', { min: 0, label: 'Forgotten Sale' });
    const pDmg = parseWholeUnits(els.chkDamageQtyInput.value || '0', { min: 0, label: 'Damaged Goods' });
    const pPers = parseWholeUnits(els.chkPersonalQtyInput.value || '0', { min: 0, label: 'Personal Use' });
    const pUnexp = parseWholeUnits(els.chkUnexplainedQtyInput.value || '0', { min: 0, label: 'Unexplained/Missing Stock' });

    for (const r of [pSale, pDmg, pPers, pUnexp]) {
      if (!r.ok) throw new Error(r.error);
    }

    forgottenSaleUnits = pSale.value;
    damagedUnits = pDmg.value;
    personalUseUnits = pPers.value;
    unexplainedUnits = pUnexp.value;

    const sum = forgottenSaleUnits + damagedUnits + personalUseUnits + unexplainedUnits;
    if (sum !== shortage) {
      throw new Error(`Allocated units (${sum}) must equal the shortage (${shortage}).`);
    }

    if (forgottenSaleUnits > 0) {
      forgottenSaleUncertain = els.chkSaleUncertainChk.checked;
      if (!forgottenSaleUncertain) {
        const priceParsed = parseNairaToKobo(els.chkSalePriceInput.value);
        if (!priceParsed.ok) {
          throw new Error(`Forgotten Sale unit price: ${priceParsed.error}`);
        }
        const paidParsed = parseNairaToKobo(els.chkSalePaidInput.value);
        if (!paidParsed.ok) {
          throw new Error(`Forgotten Sale amount paid: ${paidParsed.error}`);
        }
        forgottenSalePriceKobo = priceParsed.kobo;
        forgottenSalePaidKobo = paidParsed.kobo;
        const saleTotal = forgottenSaleUnits * forgottenSalePriceKobo;
        if (forgottenSalePaidKobo > saleTotal) {
          throw new Error('Amount paid cannot exceed the forgotten sale total.');
        }
        if (forgottenSalePaidKobo < saleTotal) {
          forgottenSaleCustomerId =
            els.chkSaleCustomerSelect.value === '__new__'
              ? null
              : els.chkSaleCustomerSelect.value;
          forgottenSaleCustomerAlias =
            els.chkSaleCustomerSelect.value === '__new__'
              ? els.chkSaleCustomerAliasInput.value.trim()
              : '';
          if (!forgottenSaleCustomerId && !forgottenSaleCustomerAlias) {
            throw new Error('Enter a customer name or alias for the unpaid balance.');
          }
        }
      }
    }
  }

  return {
    product,
    payload: {
      shopId: state.activeShop.id,
      productId: product.id,
      expectedUnitsAtStart: expectedUnits,
      countedUnits,
      forgottenSaleUnits,
      forgottenSalePriceKobo,
      forgottenSalePaidKobo,
      forgottenSaleCustomerId,
      forgottenSaleCustomerAlias,
      forgottenSaleUncertain,
      damagedUnits,
      personalUseUnits,
      unexplainedUnits,
      lagosDate: state.activeLagosDate,
      clientRequestId: state.checkRequestId,
    },
  };
}

function showCheckPreview() {
  showAlert(els.checkError, '');
  let built;
  try {
    built = buildAndValidateCheckPayload();
  } catch (err) {
    showAlert(els.checkError, err.message);
    return;
  }

  const { product, payload } = built;
  state.chkPreparedPayload = payload;

  const beforeSummary = getDailySummary({
    sales: state.sales,
    payments: state.payments,
    expenses: state.expenses,
    damages: state.damages,
    lagosDate: state.activeLagosDate,
  });
  const beforeDebt = getTotalOutstandingDebtKobo(state.sales);

  const confirmSaleToday =
    payload.forgottenSaleUnits > 0 && !payload.forgottenSaleUncertain;
  const saleTotal = confirmSaleToday
    ? payload.forgottenSaleUnits * payload.forgottenSalePriceKobo
    : 0;
  const salePaid = confirmSaleToday ? payload.forgottenSalePaidKobo : 0;
  const saleDebt = saleTotal - salePaid;

  const confirmedStockDrop =
    (confirmSaleToday ? payload.forgottenSaleUnits : 0) +
    payload.damagedUnits +
    payload.personalUseUnits;
  const afterStock = product.units - confirmedStockDrop;

  let pool = state.stockLots;
  let saleFifo = { costKobo: 0, costComplete: true, remainingLots: pool };
  if (confirmSaleToday) {
    saleFifo = previewFifoCost({
      stockLots: pool,
      product,
      unitsToConsume: payload.forgottenSaleUnits,
    });
    pool = saleFifo.remainingLots;
  }

  let dmgFifo = { costKobo: 0, costComplete: true, remainingLots: pool };
  if (payload.damagedUnits > 0) {
    dmgFifo = previewFifoCost({
      stockLots: pool,
      product,
      unitsToConsume: payload.damagedUnits,
    });
    pool = dmgFifo.remainingLots;
  }

  const beforeProfitText = beforeSummary.profitComplete
    ? formatNaira(beforeSummary.profitKobo)
    : 'Profit incomplete';

  let afterProfitText = 'Profit incomplete';
  if (beforeSummary.profitComplete && saleFifo.costComplete && dmgFifo.costComplete) {
    const afterProfitKobo =
      beforeSummary.profitKobo +
      (confirmSaleToday ? saleTotal - saleFifo.costKobo : 0) -
      (payload.damagedUnits > 0 ? dmgFifo.costKobo : 0);
    afterProfitText = formatNaira(afterProfitKobo);
  }

  const excess = Math.max(0, payload.countedUnits - payload.expectedUnitsAtStart);
  const pendingUnits =
    payload.unexplainedUnits +
    (payload.forgottenSaleUnits > 0 && payload.forgottenSaleUncertain
      ? payload.forgottenSaleUnits
      : 0);

  els.checkPreviewSummaryLabel.textContent = `${product.name} • Counted ${payload.countedUnits} vs expected ${payload.expectedUnitsAtStart}`;

  const rows = [
    ['Stock (books)', String(product.units), String(afterStock)],
    [
      'Sales (today)',
      formatNaira(beforeSummary.salesTotalKobo),
      formatNaira(beforeSummary.salesTotalKobo + saleTotal),
    ],
    [
      'Money received',
      formatNaira(beforeSummary.receiptsTotalKobo),
      formatNaira(beforeSummary.receiptsTotalKobo + salePaid),
    ],
    ['Total debt', formatNaira(beforeDebt), formatNaira(beforeDebt + saleDebt)],
    ['Profit (today)', beforeProfitText, afterProfitText],
  ];

  els.checkPreviewTableBody.innerHTML = '';
  rows.forEach(([label, beforeVal, afterVal]) => {
    const tr = document.createElement('tr');
    const td1 = document.createElement('td');
    td1.textContent = label;
    const td2 = document.createElement('td');
    td2.className = 'num';
    td2.textContent = beforeVal;
    const td3 = document.createElement('td');
    td3.className = 'num';
    td3.style.fontWeight = '700';
    td3.textContent = afterVal;
    tr.append(td1, td2, td3);
    els.checkPreviewTableBody.appendChild(tr);
  });

  let customerLabel = '';
  if (confirmSaleToday && saleDebt > 0) {
    if (payload.forgottenSaleCustomerId) {
      const found = state.customers.find((c) => c.id === payload.forgottenSaleCustomerId);
      customerLabel = found ? found.alias : 'Your customer';
    } else {
      customerLabel = payload.forgottenSaleCustomerAlias || 'Your customer';
    }
  }

  const meaningLines = buildCheckBusinessExplanation({
    productName: product.name,
    expectedUnits: payload.expectedUnitsAtStart,
    countedUnits: payload.countedUnits,
    afterStock,
    forgottenSaleUnits: payload.forgottenSaleUnits,
    forgottenSaleUncertain: payload.forgottenSaleUncertain,
    saleTotalKobo: saleTotal,
    salePaidKobo: salePaid,
    saleDebtKobo: saleDebt,
    customerLabel,
    saleFifo,
    damagedUnits: payload.damagedUnits,
    dmgFifo,
    personalUseUnits: payload.personalUseUnits,
    unexplainedUnits: payload.unexplainedUnits,
    beforeSummary,
  });

  els.checkBusinessMeaningList.innerHTML = '';
  meaningLines.forEach((line) => {
    const p = document.createElement('p');
    p.textContent = line;
    els.checkBusinessMeaningList.appendChild(p);
  });

  if (excess > 0) {
    showAlert(
      els.checkUnresolvedWarning,
      `+${excess} excess unit(s) will remain flagged for recount/review. Stock is unchanged.`
    );
  } else if (pendingUnits > 0) {
    showAlert(
      els.checkUnresolvedWarning,
      `${pendingUnits} unit(s) stay on the books and will be flagged for review.`
    );
  } else {
    showAlert(els.checkUnresolvedWarning, '');
  }

  els.checkStepEdit.classList.add('hidden');
  els.checkStepPreview.classList.remove('hidden');
}

function openCloseDayModal() {
  showAlert(els.closeDayError, '');
  state.closeRequestId = newRequestId('close');

  const summary = getDailySummary({
    sales: state.sales,
    payments: state.payments,
    expenses: state.expenses,
    damages: state.damages,
    lagosDate: state.activeLagosDate,
  });
  const totalDebtKobo = getTotalOutstandingDebtKobo(state.sales);
  const pendingChecks = getPendingStockChecks(state.stockChecks);
  const lowItems = getLowStockProducts(state.products);
  const dayPersonal = state.personalUses
    .filter((u) => u.lagosDate === state.activeLagosDate)
    .reduce((sum, u) => sum + u.quantity, 0);

  els.closeDayDateLabel.textContent = `${state.activeShop.name} • ${formatLagosDateLabel(state.activeLagosDate)} (${state.activeLagosDate})`;

  els.closeIssuesBox.innerHTML = '';
  const issuesCount =
    pendingChecks.length + (summary.profitComplete ? 0 : 1) + (lowItems.length > 0 ? 1 : 0);

  if (pendingChecks.length > 0) {
    pendingChecks.forEach((chk) => {
      const box = document.createElement('div');
      box.className = 'alert alert-amber';
      box.style.display = 'flex';
      box.style.alignItems = 'center';
      box.style.justifyContent = 'space-between';
      box.style.gap = '8px';

      const msg = document.createElement('span');
      if (chk.excessUnits > 0) {
        msg.textContent = `${chk.productName}: +${chk.excessUnits} excess needs recount`;
      } else {
        msg.textContent = `${chk.productName}: ${chk.unexplainedUnits + chk.uncertainSaleUnits} unit(s) pending review`;
      }

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip-btn';
      btn.textContent = 'Recount';
      btn.addEventListener('click', () => {
        els.closeDayModal.hidden = true;
        openCheckModal(chk.productId);
      });

      box.append(msg, btn);
      els.closeIssuesBox.appendChild(box);
    });
  }

  if (!summary.profitComplete) {
    const warn = document.createElement('div');
    warn.className = 'alert alert-amber';
    warn.textContent = 'Profit incomplete: one or more sold/damaged items are missing a unit cost.';
    els.closeIssuesBox.appendChild(warn);
  }

  if (lowItems.length > 0) {
    const warn = document.createElement('div');
    warn.className = 'alert alert-amber';
    warn.textContent = `Low stock: ${lowItems.map((p) => `${p.name} (${p.units})`).join(', ')}`;
    els.closeIssuesBox.appendChild(warn);
  }

  if (issuesCount === 0) {
    const ok = document.createElement('div');
    ok.className = 'alert alert-info';
    ok.textContent = 'No pending shelf gaps or incomplete costs.';
    els.closeIssuesBox.appendChild(ok);
  }

  const profitLabel = summary.profitComplete
    ? formatNaira(summary.profitKobo)
    : 'Profit incomplete';
  const plainText = `Sales ${formatNaira(summary.salesTotalKobo)} (${summary.daySales.length}), received ${formatNaira(summary.receiptsTotalKobo)}, expenses ${formatNaira(summary.expensesTotalKobo)}, damage ${summary.profitComplete ? formatNaira(summary.damageCostKobo) : 'incomplete'}, personal use ${dayPersonal} unit(s), profit ${profitLabel}, debt owed ${formatNaira(totalDebtKobo)}.`;

  els.closePlainSummary.innerHTML = '';
  [
    ['Sales recorded', `${formatNaira(summary.salesTotalKobo)} (${summary.daySales.length})`, false],
    ['Money received', formatNaira(summary.receiptsTotalKobo), false],
    ['Expenses & damage', `${formatNaira(summary.expensesTotalKobo)} exp • ${summary.profitComplete ? formatNaira(summary.damageCostKobo) : 'Cost missing'} dmg`, false],
    ['Personal use (stock only)', `${dayPersonal} unit(s)`, false],
    ['Recorded profit', profitLabel, false],
    ['Total debt owed (all days)', formatNaira(totalDebtKobo), true],
  ].forEach(([l, v, isTotal]) => {
    const r = document.createElement('div');
    r.className = isTotal ? 'summary-row summary-total' : 'summary-row';
    const s1 = document.createElement('span');
    s1.textContent = l;
    const s2 = document.createElement(isTotal ? 'span' : 'strong');
    s2.textContent = v;
    r.append(s1, s2);
    els.closePlainSummary.appendChild(r);
  });

  els.saveDayCloseBtn.dataset.summaryText = plainText;
  els.saveDayCloseBtn.dataset.issuesCount = String(issuesCount);

  // Render dated history (checks + day closes)
  const history = [
    ...state.dayCloses.map((d) => ({
      createdAt: d.createdAt,
      title: `Day closed • ${d.lagosDate}`,
      meta: d.summaryText,
    })),
    ...state.stockChecks.map((c) => ({
      createdAt: c.createdAt,
      title: `Shelf check: ${c.productName} (${c.lagosDate})`,
      meta: `Expected ${c.expectedUnits}, counted ${c.countedUnits}, new book ${c.newBookUnits} • ${c.status}`,
    })),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  els.closeHistoryList.innerHTML = '';
  if (history.length === 0) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.style.margin = '0';
    p.textContent = 'No shelf checks or closed days saved yet.';
    els.closeHistoryList.appendChild(p);
  } else {
    history.slice(0, 8).forEach((h) => {
      const row = document.createElement('div');
      row.className = 'list-item list-item-col';
      const t = document.createElement('div');
      t.className = 'item-title';
      t.textContent = h.title;
      const m = document.createElement('div');
      m.className = 'item-meta';
      m.textContent = h.meta;
      row.append(t, m);
      els.closeHistoryList.appendChild(row);
    });
  }

  els.closeDayModal.hidden = false;
}

function makeField(labelText, inputEl) {
  const wrap = document.createElement('div');
  wrap.className = 'field';
  const lbl = document.createElement('label');
  lbl.textContent = labelText;
  if (inputEl.id) lbl.setAttribute('for', inputEl.id);
  wrap.append(lbl, inputEl);
  return wrap;
}

function closeCorrectModal() {
  els.correctModal.hidden = true;
  state.corrPreparedPayload = null;
  showAlert(els.correctError, '');
}

function openCorrectModal(targetType, targetId) {
  state.corrTargetType = targetType;
  state.corrTargetId = targetId;
  state.corrPreparedPayload = null;
  state.correctionRequestId = newRequestId('corr');
  els.correctReasonInput.value = '';
  showAlert(els.correctError, '');

  els.correctOriginalBox.innerHTML = '';
  els.correctFieldsBox.innerHTML = '';

  const addOrigRow = (k, v) => {
    const r = document.createElement('div');
    r.className = 'summary-row';
    const s1 = document.createElement('span');
    s1.textContent = k;
    const s2 = document.createElement('strong');
    s2.textContent = v;
    r.append(s1, s2);
    els.correctOriginalBox.appendChild(r);
  };

  if (targetType === 'expense') {
    const exp = state.expenses.find((e) => e.id === targetId);
    if (!exp) return;
    addOrigRow('Record type', 'Operating expense');
    addOrigRow('Date', exp.lagosDate);
    addOrigRow('Current values', `${exp.title} • ${formatNaira(exp.amountKobo)}`);
    if (exp.originalSnapshot) {
      addOrigRow(
        'First recorded',
        `${exp.originalSnapshot.title} • ${formatNaira(exp.originalSnapshot.amountKobo)}`
      );
    }

    const titleIn = document.createElement('input');
    titleIn.id = 'corrExpTitleInput';
    titleIn.type = 'text';
    titleIn.maxLength = 60;
    titleIn.className = 'input';
    titleIn.value = exp.title;

    const amtIn = document.createElement('input');
    amtIn.id = 'corrExpAmtInput';
    amtIn.type = 'number';
    amtIn.inputMode = 'decimal';
    amtIn.min = '0.01';
    amtIn.step = '0.01';
    amtIn.className = 'input';
    amtIn.value = koboToInputString(exp.amountKobo);

    els.correctFieldsBox.append(
      makeField('What was paid for?', titleIn),
      makeField('Corrected amount (₦)', amtIn)
    );
  } else if (targetType === 'debt_collection') {
    const pay = state.payments.find((p) => p.id === targetId && p.kind === 'debt_collection');
    if (!pay) return;
    const sale = state.sales.find((s) => s.id === pay.saleId);
    const maxAllowed = sale ? pay.amountKobo + getSaleBalanceDueKobo(sale) : pay.amountKobo;

    addOrigRow('Record type', 'Debt collection');
    addOrigRow('Customer', pay.customerAlias || 'Customer');
    addOrigRow('Current payment', formatNaira(pay.amountKobo));
    addOrigRow('Max allowed', formatNaira(maxAllowed));

    const amtIn = document.createElement('input');
    amtIn.id = 'corrPayAmtInput';
    amtIn.type = 'number';
    amtIn.inputMode = 'decimal';
    amtIn.min = '0.01';
    amtIn.step = '0.01';
    amtIn.className = 'input';
    amtIn.value = koboToInputString(pay.amountKobo);

    els.correctFieldsBox.append(makeField('Corrected payment amount (₦)', amtIn));
  } else if (targetType === 'restock') {
    const lot = state.stockLots.find((l) => l.id === targetId && l.source === 'restock');
    if (!lot) return;
    const prod = state.products.find((p) => p.id === lot.productId);
    const usedUnits = lot.initialUnits - lot.remainingUnits;

    addOrigRow('Record type', `Stock addition (${lot.productName || prod?.name || 'Product'})`);
    addOrigRow('Current added units', String(lot.initialUnits));
    addOrigRow(
      'Current unit cost',
      lot.unitCostKobo === null ? 'Cost missing' : formatNaira(lot.unitCostKobo)
    );
    addOrigRow('Units already used', String(usedUnits));

    const unitsIn = document.createElement('input');
    unitsIn.id = 'corrRestockUnitsInput';
    unitsIn.type = 'number';
    unitsIn.inputMode = 'numeric';
    unitsIn.min = '1';
    unitsIn.step = '1';
    unitsIn.className = 'input';
    unitsIn.value = String(lot.initialUnits);

    const costIn = document.createElement('input');
    costIn.id = 'corrRestockCostInput';
    costIn.type = 'number';
    costIn.inputMode = 'decimal';
    costIn.min = '0';
    costIn.step = '0.01';
    costIn.className = 'input';
    costIn.value = lot.unitCostKobo === null ? '' : koboToInputString(lot.unitCostKobo);

    const chkLabel = document.createElement('label');
    chkLabel.className = 'checkbox-row';
    const chk = document.createElement('input');
    chk.id = 'corrRestockCostUnknownChk';
    chk.type = 'checkbox';
    chk.checked = lot.unitCostKobo === null;
    costIn.disabled = chk.checked;
    chk.addEventListener('change', () => {
      costIn.disabled = chk.checked;
      if (chk.checked) costIn.value = '';
    });
    const span = document.createElement('span');
    span.textContent = 'Cost not known yet';
    chkLabel.append(chk, span);

    els.correctFieldsBox.append(
      makeField('Corrected added units', unitsIn),
      makeField('Corrected unit cost (₦)', costIn),
      chkLabel
    );
    if (usedUnits > 0) {
      const warn = document.createElement('div');
      warn.className = 'alert alert-amber';
      warn.textContent = `${usedUnits} unit(s) from this batch were already sold or damaged. Minimum units is ${usedUnits} and unit cost cannot be changed.`;
      els.correctFieldsBox.appendChild(warn);
    }
  } else if (targetType === 'damage') {
    const dmg = state.damages.find((d) => d.id === targetId);
    if (!dmg) return;
    addOrigRow('Record type', `Damage (${dmg.productName})`);
    addOrigRow('Current damaged units', String(dmg.quantity));
    addOrigRow('Current note', dmg.note);

    const qtyIn = document.createElement('input');
    qtyIn.id = 'corrDmgQtyInput';
    qtyIn.type = 'number';
    qtyIn.inputMode = 'numeric';
    qtyIn.min = '1';
    qtyIn.step = '1';
    qtyIn.className = 'input';
    qtyIn.value = String(dmg.quantity);

    const noteIn = document.createElement('input');
    noteIn.id = 'corrDmgNoteInput';
    noteIn.type = 'text';
    noteIn.maxLength = 60;
    noteIn.className = 'input';
    noteIn.value = dmg.note;

    els.correctFieldsBox.append(
      makeField('Corrected damaged units', qtyIn),
      makeField('Note', noteIn)
    );
  } else if (targetType === 'sale') {
    const sale = state.sales.find((s) => s.id === targetId);
    if (!sale) return;
    const salePayments = state.payments.filter((p) => p.saleId === sale.id);
    const initialRow = salePayments.find((p) => p.kind === 'sale_payment');
    const laterCollected = salePayments
      .filter((p) => p.kind === 'debt_collection')
      .reduce((sum, p) => sum + p.amountKobo, 0);
    const initialPaid = initialRow
      ? initialRow.amountKobo
      : Math.max(0, sale.paidKobo - laterCollected);

    addOrigRow('Record type', `Sale (${sale.productName})`);
    addOrigRow('Current qty × price', `${sale.quantity} × ${formatNaira(sale.unitPriceKobo)}`);
    addOrigRow('Current total', formatNaira(sale.totalKobo));
    addOrigRow('Paid at sale / later', `${formatNaira(initialPaid)} / ${formatNaira(laterCollected)}`);
    if (sale.originalSnapshot) {
      addOrigRow(
        'First recorded',
        `${sale.originalSnapshot.quantity} × ${formatNaira(sale.originalSnapshot.unitPriceKobo)} (${formatNaira(sale.originalSnapshot.totalKobo)})`
      );
    }

    const qtyIn = document.createElement('input');
    qtyIn.id = 'corrSaleQtyInput';
    qtyIn.type = 'number';
    qtyIn.inputMode = 'numeric';
    qtyIn.min = '1';
    qtyIn.step = '1';
    qtyIn.className = 'input';
    qtyIn.value = String(sale.quantity);

    const priceIn = document.createElement('input');
    priceIn.id = 'corrSalePriceInput';
    priceIn.type = 'number';
    priceIn.inputMode = 'decimal';
    priceIn.min = '0';
    priceIn.step = '0.01';
    priceIn.className = 'input';
    priceIn.value = koboToInputString(sale.unitPriceKobo);

    const paidIn = document.createElement('input');
    paidIn.id = 'corrSalePaidInput';
    paidIn.type = 'number';
    paidIn.inputMode = 'decimal';
    paidIn.min = '0';
    paidIn.step = '0.01';
    paidIn.className = 'input';
    paidIn.value = koboToInputString(initialPaid);

    let saleCorrPaidTouched = !(initialPaid === sale.totalKobo && laterCollected === 0);
    paidIn.addEventListener('input', () => {
      saleCorrPaidTouched = true;
    });
    const syncFullSalePaid = () => {
      if (saleCorrPaidTouched) return;
      const q = parseWholeUnits(qtyIn.value, { min: 1 });
      const p = parseNairaToKobo(priceIn.value);
      if (q.ok && p.ok) {
        paidIn.value = koboToInputString(q.value * p.kobo);
      }
    };
    qtyIn.addEventListener('input', syncFullSalePaid);
    priceIn.addEventListener('input', syncFullSalePaid);

    const aliasIn = document.createElement('input');
    aliasIn.id = 'corrSaleAliasInput';
    aliasIn.type = 'text';
    aliasIn.maxLength = 40;
    aliasIn.className = 'input';
    aliasIn.placeholder = 'Needed only if balance is owed';
    aliasIn.value = sale.customerId ? sale.customerAlias : '';

    els.correctFieldsBox.append(
      makeField('Corrected quantity', qtyIn),
      makeField('Corrected unit price (₦)', priceIn),
      makeField('Corrected amount paid at sale (₦)', paidIn),
      makeField('Customer name/alias (if owed)', aliasIn)
    );
    if (laterCollected > 0) {
      const note = document.createElement('div');
      note.className = 'alert alert-amber';
      note.textContent = `${formatNaira(laterCollected)} was collected later against this sale. Corrected total must be at least paid-at-sale + ${formatNaira(laterCollected)}.`;
      els.correctFieldsBox.appendChild(note);
    }
  } else {
    return;
  }

  els.correctStepEdit.classList.remove('hidden');
  els.correctStepPreview.classList.add('hidden');
  els.correctModal.hidden = false;
}

function previewCorrection() {
  showAlert(els.correctError, '');
  const type = state.corrTargetType;
  const id = state.corrTargetId;
  const reason = els.correctReasonInput.value.trim();

  const compareRows = [];
  const impactLines = [];
  let patch = null;

  if (type === 'expense') {
    const exp = state.expenses.find((e) => e.id === id);
    const newTitle = document.getElementById('corrExpTitleInput').value.trim();
    const amtParsed = parseNairaToKobo(document.getElementById('corrExpAmtInput').value);
    if (!newTitle) {
      showAlert(els.correctError, 'Enter what the expense was for.');
      return;
    }
    if (!amtParsed.ok || amtParsed.kobo <= 0) {
      showAlert(els.correctError, amtParsed.ok ? 'Amount must be greater than zero.' : amtParsed.error);
      return;
    }
    if (newTitle === exp.title && amtParsed.kobo === exp.amountKobo) {
      showAlert(els.correctError, 'Change the title or amount before previewing.');
      return;
    }
    patch = { title: newTitle, amountKobo: amtParsed.kobo };
    compareRows.push(['Description', exp.title, newTitle]);
    compareRows.push(['Expense amount', formatNaira(exp.amountKobo), formatNaira(amtParsed.kobo)]);
    const diff = amtParsed.kobo - exp.amountKobo;
    if (diff < 0) {
      impactLines.push(`Expense drops by ${formatNaira(Math.abs(diff))}.`);
      impactLines.push(`Recorded profit on ${exp.lagosDate} rises by ${formatNaira(Math.abs(diff))}.`);
    } else if (diff > 0) {
      impactLines.push(`Expense increases by ${formatNaira(diff)}.`);
      impactLines.push(`Recorded profit on ${exp.lagosDate} drops by ${formatNaira(diff)}.`);
    } else {
      impactLines.push('Recorded profit and totals stay unchanged.');
    }
  } else if (type === 'debt_collection') {
    const pay = state.payments.find((p) => p.id === id);
    const sale = state.sales.find((s) => s.id === pay.saleId);
    const amtParsed = parseNairaToKobo(document.getElementById('corrPayAmtInput').value);
    if (!amtParsed.ok || amtParsed.kobo <= 0) {
      showAlert(els.correctError, amtParsed.ok ? 'Amount must be greater than zero.' : amtParsed.error);
      return;
    }
    const otherPaid = sale.paidKobo - pay.amountKobo;
    const maxAllowed = sale.totalKobo - otherPaid;
    if (amtParsed.kobo > maxAllowed) {
      showAlert(
        els.correctError,
        `Payment cannot exceed the remaining balance (max ${formatNaira(maxAllowed)}).`
      );
      return;
    }
    if (amtParsed.kobo === pay.amountKobo) {
      showAlert(els.correctError, 'Change the payment amount before previewing.');
      return;
    }
    patch = { amountKobo: amtParsed.kobo };
    const newDue = sale.totalKobo - (otherPaid + amtParsed.kobo);
    compareRows.push(['Payment collected', formatNaira(pay.amountKobo), formatNaira(amtParsed.kobo)]);
    compareRows.push(['Debt balance due', formatNaira(sale.balanceDueKobo), formatNaira(newDue)]);
    impactLines.push(`Receipts on ${pay.lagosDate} change from ${formatNaira(pay.amountKobo)} to ${formatNaira(amtParsed.kobo)} for this collection.`);
    impactLines.push(`Customer debt balance becomes ${formatNaira(newDue)}. Sales and profit stay unchanged.`);
  } else if (type === 'restock') {
    const lot = state.stockLots.find((l) => l.id === id);
    const prod = state.products.find((p) => p.id === lot.productId);
    const unitsParsed = parseWholeUnits(document.getElementById('corrRestockUnitsInput').value, {
      min: 1,
      label: 'Added units',
    });
    if (!unitsParsed.ok) {
      showAlert(els.correctError, unitsParsed.error);
      return;
    }
    const chk = document.getElementById('corrRestockCostUnknownChk');
    let newCost = null;
    if (!chk.checked) {
      const cParsed = parseNairaToKobo(document.getElementById('corrRestockCostInput').value);
      if (!cParsed.ok) {
        showAlert(els.correctError, `Unit cost: ${cParsed.error}`);
        return;
      }
      newCost = cParsed.kobo;
    }
    const usedUnits = lot.initialUnits - lot.remainingUnits;
    if (unitsParsed.value < usedUnits) {
      showAlert(
        els.correctError,
        `${usedUnits} unit(s) from this restock have already been sold or damaged. Cannot reduce below ${usedUnits}.`
      );
      return;
    }
    if (usedUnits > 0 && newCost !== lot.unitCostKobo) {
      showAlert(
        els.correctError,
        `${usedUnits} unit(s) from this restock were already used in other transactions. Unit cost cannot be changed while used units exist.`
      );
      return;
    }
    if (unitsParsed.value === lot.initialUnits && newCost === lot.unitCostKobo) {
      showAlert(els.correctError, 'Change the added units or unit cost before previewing.');
      return;
    }
    const delta = unitsParsed.value - lot.initialUnits;
    if (prod.units + delta < 0) {
      showAlert(els.correctError, 'Cannot reduce this restock because it would make stock negative.');
      return;
    }
    patch = { addedUnits: unitsParsed.value, unitCostKobo: newCost };
    compareRows.push(['Added units', String(lot.initialUnits), String(unitsParsed.value)]);
    compareRows.push([
      'Unit cost',
      lot.unitCostKobo === null ? 'Missing' : formatNaira(lot.unitCostKobo),
      newCost === null ? 'Missing' : formatNaira(newCost),
    ]);
    compareRows.push(['Current stock', String(prod.units), String(prod.units + delta)]);
    impactLines.push(`Stock for ${prod.name} updates from ${prod.units} to ${prod.units + delta} units.`);
  } else if (type === 'damage') {
    const dmg = state.damages.find((d) => d.id === id);
    const prod = state.products.find((p) => p.id === dmg.productId);
    const qtyParsed = parseWholeUnits(document.getElementById('corrDmgQtyInput').value, {
      min: 1,
      label: 'Damaged units',
    });
    if (!qtyParsed.ok) {
      showAlert(els.correctError, qtyParsed.error);
      return;
    }
    const note = document.getElementById('corrDmgNoteInput').value.trim() || 'Damaged stock';
    if (qtyParsed.value === dmg.quantity && note === dmg.note) {
      showAlert(els.correctError, 'Change units or note before previewing.');
      return;
    }
    const delta = qtyParsed.value - dmg.quantity;
    if (delta > 0 && prod.units < delta) {
      showAlert(els.correctError, `Only ${prod.units} more unit(s) available in stock.`);
      return;
    }
    patch = { quantity: qtyParsed.value, note };
    compareRows.push(['Damaged units', String(dmg.quantity), String(qtyParsed.value)]);
    compareRows.push(['Product stock', String(prod.units), String(prod.units - delta)]);
    impactLines.push(`Stock updates from ${prod.units} to ${prod.units - delta} units, and damage cost recalculates on ${dmg.lagosDate}.`);
  } else if (type === 'sale') {
    const sale = state.sales.find((s) => s.id === id);
    const prod = state.products.find((p) => p.id === sale.productId);
    const qtyParsed = parseWholeUnits(document.getElementById('corrSaleQtyInput').value, {
      min: 1,
      label: 'Quantity',
    });
    if (!qtyParsed.ok) {
      showAlert(els.correctError, qtyParsed.error);
      return;
    }
    const priceParsed = parseNairaToKobo(document.getElementById('corrSalePriceInput').value);
    if (!priceParsed.ok) {
      showAlert(els.correctError, `Unit price: ${priceParsed.error}`);
      return;
    }
    const paidParsed = parseNairaToKobo(document.getElementById('corrSalePaidInput').value);
    if (!paidParsed.ok) {
      showAlert(els.correctError, `Amount paid: ${paidParsed.error}`);
      return;
    }

    const salePayments = state.payments.filter((p) => p.saleId === sale.id);
    const initialRow = salePayments.find((p) => p.kind === 'sale_payment');
    const laterCollected = salePayments
      .filter((p) => p.kind === 'debt_collection')
      .reduce((sum, p) => sum + p.amountKobo, 0);
    const oldInitialPaid = initialRow
      ? initialRow.amountKobo
      : Math.max(0, sale.paidKobo - laterCollected);

    const newTotal = qtyParsed.value * priceParsed.kobo;
    if (paidParsed.kobo > newTotal) {
      showAlert(els.correctError, 'Amount paid at sale cannot exceed the corrected sale total.');
      return;
    }
    if (paidParsed.kobo + laterCollected > newTotal) {
      showAlert(
        els.correctError,
        `This sale already has ${formatNaira(laterCollected)} in later debt collections. Reducing total below paid + collected would create a negative debt balance.`
      );
      return;
    }
    const newDue = newTotal - (paidParsed.kobo + laterCollected);
    const alias = document.getElementById('corrSaleAliasInput').value.trim();
    if (newDue > 0 && !alias && !sale.customerId) {
      showAlert(els.correctError, 'Enter a customer name or alias for the unpaid balance.');
      return;
    }
    const deltaQty = qtyParsed.value - sale.quantity;
    if (deltaQty > 0 && prod.units < deltaQty) {
      showAlert(
        els.correctError,
        `Cannot increase sale to ${qtyParsed.value} units because only ${prod.units} more unit(s) remain in stock.`
      );
      return;
    }
    if (
      qtyParsed.value === sale.quantity &&
      priceParsed.kobo === sale.unitPriceKobo &&
      paidParsed.kobo === oldInitialPaid &&
      (!alias || alias === sale.customerAlias)
    ) {
      showAlert(els.correctError, 'Change a field before previewing.');
      return;
    }

    patch = {
      quantity: qtyParsed.value,
      unitPriceKobo: priceParsed.kobo,
      initialPaidKobo: paidParsed.kobo,
      customerId: sale.customerId && (!alias || alias === sale.customerAlias) ? sale.customerId : null,
      customerAlias: alias,
    };

    compareRows.push(['Quantity', String(sale.quantity), String(qtyParsed.value)]);
    compareRows.push(['Unit price', formatNaira(sale.unitPriceKobo), formatNaira(priceParsed.kobo)]);
    compareRows.push(['Sale total', formatNaira(sale.totalKobo), formatNaira(newTotal)]);
    compareRows.push(['Paid at sale', formatNaira(oldInitialPaid), formatNaira(paidParsed.kobo)]);
    compareRows.push(['Debt balance due', formatNaira(sale.balanceDueKobo), formatNaira(newDue)]);
    compareRows.push(['Product stock', String(prod.units), String(prod.units - deltaQty)]);

    if (deltaQty < 0) {
      impactLines.push(`${Math.abs(deltaQty)} unit(s) return to ${prod.name} stock (from ${prod.units} to ${prod.units - deltaQty}).`);
    } else if (deltaQty > 0) {
      impactLines.push(`${deltaQty} additional unit(s) deducted from ${prod.name} stock (from ${prod.units} to ${prod.units - deltaQty}).`);
    }
    impactLines.push(`Sales on ${sale.lagosDate} adjust from ${formatNaira(sale.totalKobo)} to ${formatNaira(newTotal)}; profit and debt recalculate automatically.`);
  }

  state.corrPreparedPayload = {
    shopId: state.activeShop.id,
    targetType: type,
    targetId: id,
    patch,
    reason,
    lagosDate: state.activeLagosDate,
    clientRequestId: state.correctionRequestId,
  };

  els.correctPreviewTableBody.innerHTML = '';
  compareRows.forEach(([label, oldVal, newVal]) => {
    const tr = document.createElement('tr');
    const td1 = document.createElement('td');
    td1.textContent = label;
    const td2 = document.createElement('td');
    td2.className = 'num';
    td2.textContent = oldVal;
    const td3 = document.createElement('td');
    td3.className = 'num';
    td3.style.fontWeight = '700';
    td3.textContent = newVal;
    tr.append(td1, td2, td3);
    els.correctPreviewTableBody.appendChild(tr);
  });

  els.correctImpactBox.innerHTML = '';
  impactLines.forEach((line) => {
    const p = document.createElement('p');
    p.style.margin = '0';
    p.style.fontSize = '13px';
    p.textContent = line;
    els.correctImpactBox.appendChild(p);
  });

  els.correctStepEdit.classList.add('hidden');
  els.correctStepPreview.classList.remove('hidden');
}

async function advanceSimulatedDay(delta) {
  try {
    const nextOffset = delta === 0 ? 0 : state.simulatedDayOffset + delta;
    await setSimulatedDateOffset(nextOffset);
    await refreshState();
  } catch (err) {
    showAlert(els.globalAlert, err.message);
  }
}

function bindEvents() {
  els.navButtons.forEach((btn) => {
    btn.addEventListener('click', () => setTab(btn.dataset.tab));
  });

  els.emptyAddProductBtn.addEventListener('click', openProductModal);
  els.sellAddProductBtn.addEventListener('click', openProductModal);
  els.stockAddProductBtn.addEventListener('click', openProductModal);
  els.closeProductModalBtn.addEventListener('click', () => (els.productModal.hidden = true));

  els.homeRecordSaleBtn.addEventListener('click', () => {
    state.lastReceipt = null;
    if (getSelectedProduct()) {
      resetSaleDraftForProduct(getSelectedProduct());
    }
    showAlert(els.sellError, '');
    setTab('sell');
  });
  els.homeAddStockBtn.addEventListener('click', () => openRestockModal());
  els.stockAddStockBtn.addEventListener('click', () => openRestockModal());
  els.closeRestockModalBtn.addEventListener('click', () => (els.restockModal.hidden = true));

  els.homeRecordExpenseBtn.addEventListener('click', openExpenseModal);
  els.closeExpenseModalBtn.addEventListener('click', () => (els.expenseModal.hidden = true));

  els.homeCollectPayBtn.addEventListener('click', () => setTab('debts'));
  els.homeCheckBusinessBtn.addEventListener('click', () => openCheckModal());
  els.homeCloseDayBtn.addEventListener('click', openCloseDayModal);
  els.homeRecountPendingBtn.addEventListener('click', () => {
    const pending = getPendingStockChecks(state.stockChecks);
    openCheckModal(pending[0]?.productId || '');
  });
  els.homeViewLowStockBtn.addEventListener('click', () => setTab('stock'));
  els.homeOpenReportsBtn.addEventListener('click', () => setTab('reports'));

  // Check My Business handlers
  els.closeCheckModalBtn.addEventListener('click', closeCheckModal);
  els.checkCancelBtn.addEventListener('click', closeCheckModal);
  els.checkPreviewCancelBtn.addEventListener('click', closeCheckModal);
  els.checkBackBtn.addEventListener('click', () => {
    showAlert(els.checkError, '');
    els.checkStepPreview.classList.add('hidden');
    els.checkStepEdit.classList.remove('hidden');
  });
  els.checkRecountBtn.addEventListener('click', () => {
    const product = getCheckProduct();
    resetCheckFieldsForProduct(product);
    updateCheckView();
    els.checkCountedInput.focus();
  });
  els.checkProductSelect.addEventListener('change', () => {
    const product = state.products.find((p) => p.id === els.checkProductSelect.value);
    resetCheckFieldsForProduct(product);
    updateCheckView();
  });
  els.checkCountedInput.addEventListener('input', () => {
    showAlert(els.checkError, '');
    updateCheckView();
  });
  els.chkOptionHeads.forEach((head) => {
    head.addEventListener('click', (ev) => {
      const targetId = head.dataset.chkFocus;
      const input = document.getElementById(targetId);
      if (!input || ev.target === input) return;
      input.focus();
      input.select();
    });
  });
  [
    els.chkSaleQtyInput,
    els.chkDamageQtyInput,
    els.chkPersonalQtyInput,
    els.chkUnexplainedQtyInput,
    els.chkSalePriceInput,
  ].forEach((inp) => {
    inp.addEventListener('input', () => {
      showAlert(els.checkError, '');
      updateCheckView();
    });
  });
  els.chkSalePaidInput.addEventListener('input', () => {
    state.chkPaidTouched = true;
    showAlert(els.checkError, '');
    updateCheckView();
  });
  els.chkPayFullBtn.addEventListener('click', () => {
    const q = parseWholeUnits(els.chkSaleQtyInput.value || '0', { min: 0 });
    const p = parseNairaToKobo(els.chkSalePriceInput.value);
    if (q.ok && p.ok) {
      state.chkPaidTouched = false;
      els.chkSalePaidInput.value = koboToInputString(q.value * p.kobo);
      updateCheckView();
    }
  });
  els.chkPayZeroBtn.addEventListener('click', () => {
    state.chkPaidTouched = true;
    els.chkSalePaidInput.value = '0';
    updateCheckView();
  });
  els.chkSaleCustomerSelect.addEventListener('change', updateCheckView);
  els.chkSaleUncertainChk.addEventListener('change', updateCheckView);
  els.checkPrimaryActionBtn.addEventListener('click', showCheckPreview);
  els.checkConfirmSaveBtn.addEventListener('click', async () => {
    if (state.isSavingCheck || !state.chkPreparedPayload) return;
    showAlert(els.checkError, '');
    state.isSavingCheck = true;
    els.checkConfirmSaveBtn.disabled = true;
    els.checkConfirmSaveBtn.textContent = 'Saving...';

    try {
      await commitStockCheck(state.chkPreparedPayload);
      state.checkRequestId = newRequestId('chk');
      closeCheckModal();
      await refreshState();
    } catch (err) {
      showAlert(els.checkError, err.message || 'Could not save stock check. Your draft is kept.');
    } finally {
      state.isSavingCheck = false;
      els.checkConfirmSaveBtn.disabled = false;
      els.checkConfirmSaveBtn.textContent = 'Confirm and Save';
    }
  });

  // Close the Day handlers
  els.closeDayModalCloseBtn.addEventListener('click', () => (els.closeDayModal.hidden = true));

  // Correct a Mistake handlers
  els.closeCorrectModalBtn.addEventListener('click', closeCorrectModal);
  els.correctCancelBtn.addEventListener('click', closeCorrectModal);
  els.correctPreviewCancelBtn.addEventListener('click', closeCorrectModal);
  els.correctBackBtn.addEventListener('click', () => {
    showAlert(els.correctError, '');
    els.correctStepPreview.classList.add('hidden');
    els.correctStepEdit.classList.remove('hidden');
  });
  els.correctPreviewBtn.addEventListener('click', previewCorrection);
  els.correctConfirmBtn.addEventListener('click', async () => {
    if (state.isSavingCorrection || !state.corrPreparedPayload) return;
    showAlert(els.correctError, '');
    state.isSavingCorrection = true;
    els.correctConfirmBtn.disabled = true;
    els.correctConfirmBtn.textContent = 'Applying...';

    try {
      await correctTransaction(state.corrPreparedPayload);
      state.correctionRequestId = newRequestId('corr');
      closeCorrectModal();
      await refreshState();
    } catch (err) {
      showAlert(els.correctError, err.message || 'Could not apply correction. Your draft is kept.');
    } finally {
      state.isSavingCorrection = false;
      els.correctConfirmBtn.disabled = false;
      els.correctConfirmBtn.textContent = 'Confirm and Apply Correction';
    }
  });
  els.closeGoExpenseBtn.addEventListener('click', () => {
    els.closeDayModal.hidden = true;
    openExpenseModal();
  });
  els.closeGoSaleBtn.addEventListener('click', () => {
    els.closeDayModal.hidden = true;
    state.lastReceipt = null;
    if (getSelectedProduct()) resetSaleDraftForProduct(getSelectedProduct());
    setTab('sell');
  });
  els.closeGoCollectBtn.addEventListener('click', () => {
    els.closeDayModal.hidden = true;
    setTab('debts');
  });
  els.saveDayCloseBtn.addEventListener('click', async () => {
    if (state.isSavingClose) return;
    showAlert(els.closeDayError, '');
    state.isSavingClose = true;
    els.saveDayCloseBtn.disabled = true;
    els.saveDayCloseBtn.textContent = 'Saving...';

    try {
      await saveDayClose({
        shopId: state.activeShop.id,
        lagosDate: state.activeLagosDate,
        summaryText: els.saveDayCloseBtn.dataset.summaryText || '',
        openIssuesCount: Number.parseInt(els.saveDayCloseBtn.dataset.issuesCount || '0', 10),
        clientRequestId: state.closeRequestId,
      });
      state.closeRequestId = newRequestId('close');
      await refreshState();
      openCloseDayModal();
    } catch (err) {
      showAlert(els.closeDayError, err.message || 'Could not save day close.');
    } finally {
      state.isSavingClose = false;
      els.saveDayCloseBtn.disabled = false;
      els.saveDayCloseBtn.textContent = 'Save day close';
    }
  });

  els.closeDamageModalBtn.addEventListener('click', () => (els.damageModal.hidden = true));
  els.closeCollectModalBtn.addEventListener('click', () => (els.collectModal.hidden = true));

  els.shopSwitcherBtn.addEventListener('click', openShopModal);
  els.emptyNewShopBtn.addEventListener('click', openShopModal);
  els.closeShopModalBtn.addEventListener('click', closeShopModal);

  els.simResetBtn.addEventListener('click', async () => {
    await advanceSimulatedDay(0);
    state.reportDate = state.activeLagosDate;
    renderReportsView();
  });
  els.modalSimNextBtn.addEventListener('click', async () => {
    await advanceSimulatedDay(1);
    state.reportDate = state.activeLagosDate;
    renderReportsView();
  });
  els.modalSimResetBtn.addEventListener('click', async () => {
    await advanceSimulatedDay(0);
    state.reportDate = state.activeLagosDate;
    renderReportsView();
  });

  els.reportDateSelect.addEventListener('change', () => {
    state.reportDate = els.reportDateSelect.value;
    renderReportsView();
  });

  els.reportPanelBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.reportPanel = btn.dataset.reportPanel;
      renderReportsView();
    });
  });

  els.presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      els.newShopNameInput.value = btn.dataset.shopPreset || '';
      els.newShopNameInput.focus();
    });
  });

  els.newShopForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (state.isCreatingShop) return;
    showAlert(els.shopFormError, '');
    state.isCreatingShop = true;
    els.createShopBtn.disabled = true;

    try {
      await createTestShop(els.newShopNameInput.value);
      els.newShopNameInput.value = '';
      state.lastReceipt = null;
      state.selectedProductId = '';
      state.saleDraftPrice = '';
      state.saleRequestId = newRequestId('sale');
      showAlert(els.sellError, '');
      await refreshState();
      closeShopModal();
    } catch (err) {
      showAlert(els.shopFormError, err.message);
    } finally {
      state.isCreatingShop = false;
      els.createShopBtn.disabled = false;
    }
  });

  els.prodCostUnknownChk.addEventListener('change', () => {
    els.prodCostInput.disabled = els.prodCostUnknownChk.checked;
    if (els.prodCostUnknownChk.checked) {
      els.prodCostInput.value = '';
    }
  });

  els.productForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (state.isSavingProduct) return;
    showAlert(els.productFormError, '');

    const name = els.prodNameInput.value.trim();
    if (!name) {
      showAlert(els.productFormError, 'Enter a product name.');
      return;
    }

    const unitsParsed = parseWholeUnits(els.prodUnitsInput.value, { min: 0, label: 'Opening units' });
    if (!unitsParsed.ok) {
      showAlert(els.productFormError, unitsParsed.error);
      return;
    }

    let costKobo = null;
    if (!els.prodCostUnknownChk.checked) {
      const costParsed = parseNairaToKobo(els.prodCostInput.value);
      if (!costParsed.ok) {
        showAlert(els.productFormError, `Unit cost: ${costParsed.error}`);
        return;
      }
      costKobo = costParsed.kobo;
    }

    const priceParsed = parseNairaToKobo(els.prodPriceInput.value);
    if (!priceParsed.ok) {
      showAlert(els.productFormError, `Selling price: ${priceParsed.error}`);
      return;
    }

    let lowStockThreshold = null;
    const rawThreshold = els.prodThresholdInput.value.trim();
    if (rawThreshold !== '') {
      const threshParsed = parseWholeUnits(rawThreshold, { min: 0, label: 'Low-stock alert' });
      if (!threshParsed.ok) {
        showAlert(els.productFormError, threshParsed.error);
        return;
      }
      lowStockThreshold = threshParsed.value;
    }

    state.isSavingProduct = true;
    els.saveProductBtn.disabled = true;
    els.saveProductBtn.textContent = 'Saving...';

    try {
      const created = await addProduct({
        shopId: state.activeShop.id,
        name,
        units: unitsParsed.value,
        costKobo,
        priceKobo: priceParsed.kobo,
        lowStockThreshold,
        clientRequestId: state.productRequestId,
      });

      els.productForm.reset();
      els.prodCostInput.disabled = false;
      state.selectedProductId = created.id;
      resetSaleDraftForProduct(created);
      state.productRequestId = '';
      els.productModal.hidden = true;
      await refreshState();
    } catch (err) {
      showAlert(els.productFormError, err.message || 'Save failed. Your draft is kept.');
    } finally {
      state.isSavingProduct = false;
      els.saveProductBtn.disabled = false;
      els.saveProductBtn.textContent = 'Save product';
    }
  });

  els.restockProductSelect.addEventListener('change', () => {
    const prod = state.products.find((p) => p.id === els.restockProductSelect.value);
    if (prod) {
      els.restockPriceInput.value = koboToInputString(prod.priceKobo);
    }
  });

  els.restockCostUnknownChk.addEventListener('change', () => {
    els.restockCostInput.disabled = els.restockCostUnknownChk.checked;
    if (els.restockCostUnknownChk.checked) {
      els.restockCostInput.value = '';
    }
  });

  els.restockForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (state.isSavingRestock) return;
    showAlert(els.restockFormError, '');

    const unitsParsed = parseWholeUnits(els.restockUnitsInput.value, { min: 1, label: 'Added units' });
    if (!unitsParsed.ok) {
      showAlert(els.restockFormError, unitsParsed.error);
      return;
    }

    let unitCostKobo = null;
    if (!els.restockCostUnknownChk.checked) {
      const costParsed = parseNairaToKobo(els.restockCostInput.value);
      if (!costParsed.ok) {
        showAlert(els.restockFormError, `New unit cost: ${costParsed.error}`);
        return;
      }
      unitCostKobo = costParsed.kobo;
    }

    let newPriceKobo = null;
    if (els.restockPriceInput.value.trim() !== '') {
      const priceParsed = parseNairaToKobo(els.restockPriceInput.value);
      if (!priceParsed.ok) {
        showAlert(els.restockFormError, `Selling price: ${priceParsed.error}`);
        return;
      }
      newPriceKobo = priceParsed.kobo;
    }

    state.isSavingRestock = true;
    els.saveRestockBtn.disabled = true;
    els.saveRestockBtn.textContent = 'Saving...';

    try {
      await restockProduct({
        shopId: state.activeShop.id,
        productId: els.restockProductSelect.value,
        addedUnits: unitsParsed.value,
        unitCostKobo,
        newPriceKobo,
        lagosDate: state.activeLagosDate,
        clientRequestId: state.restockRequestId,
      });
      els.restockForm.reset();
      els.restockModal.hidden = true;
      await refreshState();
    } catch (err) {
      showAlert(els.restockFormError, err.message || 'Restock failed. Your draft is kept.');
    } finally {
      state.isSavingRestock = false;
      els.saveRestockBtn.disabled = false;
      els.saveRestockBtn.textContent = 'Save restock';
    }
  });

  els.expenseForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (state.isSavingExpense) return;
    showAlert(els.expenseFormError, '');

    const title = els.expenseTitleInput.value.trim();
    if (!title) {
      showAlert(els.expenseFormError, 'Enter what the expense was for.');
      return;
    }
    const amtParsed = parseNairaToKobo(els.expenseAmountInput.value);
    if (!amtParsed.ok || amtParsed.kobo <= 0) {
      showAlert(els.expenseFormError, amtParsed.ok ? 'Amount must be greater than zero.' : amtParsed.error);
      return;
    }

    state.isSavingExpense = true;
    els.saveExpenseBtn.disabled = true;
    els.saveExpenseBtn.textContent = 'Saving...';

    try {
      await recordExpense({
        shopId: state.activeShop.id,
        title,
        amountKobo: amtParsed.kobo,
        lagosDate: state.activeLagosDate,
        clientRequestId: state.expenseRequestId,
      });
      els.expenseForm.reset();
      els.expenseModal.hidden = true;
      await refreshState();
    } catch (err) {
      showAlert(els.expenseFormError, err.message || 'Save failed. Your draft is kept.');
    } finally {
      state.isSavingExpense = false;
      els.saveExpenseBtn.disabled = false;
      els.saveExpenseBtn.textContent = 'Save expense';
    }
  });

  els.damageForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (state.isSavingDamage) return;
    showAlert(els.damageFormError, '');

    const qtyParsed = parseWholeUnits(els.damageQtyInput.value, { min: 1, label: 'Damaged units' });
    if (!qtyParsed.ok) {
      showAlert(els.damageFormError, qtyParsed.error);
      return;
    }

    state.isSavingDamage = true;
    els.saveDamageBtn.disabled = true;
    els.saveDamageBtn.textContent = 'Saving...';

    try {
      await recordStockDamage({
        shopId: state.activeShop.id,
        productId: els.damageProductSelect.value,
        quantity: qtyParsed.value,
        note: els.damageNoteInput.value,
        lagosDate: state.activeLagosDate,
        clientRequestId: state.damageRequestId,
      });
      els.damageForm.reset();
      els.damageQtyInput.value = '1';
      els.damageModal.hidden = true;
      await refreshState();
    } catch (err) {
      showAlert(els.damageFormError, err.message || 'Could not record damage. Your draft is kept.');
    } finally {
      state.isSavingDamage = false;
      els.saveDamageBtn.disabled = false;
      els.saveDamageBtn.textContent = 'Save damage';
    }
  });

  els.collectForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (state.isSavingCollect) return;
    showAlert(els.collectFormError, '');

    const amtParsed = parseNairaToKobo(els.collectAmountInput.value);
    if (!amtParsed.ok || amtParsed.kobo <= 0) {
      showAlert(
        els.collectFormError,
        amtParsed.ok ? 'Collection amount must be greater than zero.' : amtParsed.error
      );
      return;
    }

    state.isSavingCollect = true;
    els.saveCollectBtn.disabled = true;
    els.saveCollectBtn.textContent = 'Saving...';

    try {
      await collectDebtPayment({
        shopId: state.activeShop.id,
        saleId: state.collectSaleId,
        amountKobo: amtParsed.kobo,
        lagosDate: state.activeLagosDate,
        clientRequestId: state.collectRequestId,
      });
      els.collectModal.hidden = true;
      await refreshState();
    } catch (err) {
      showAlert(els.collectFormError, err.message || 'Could not save payment. Your draft is kept.');
    } finally {
      state.isSavingCollect = false;
      els.saveCollectBtn.disabled = false;
      els.saveCollectBtn.textContent = 'Save payment';
    }
  });

  // Sell form interactions
  els.sellProductSelect.addEventListener('change', () => {
    state.selectedProductId = els.sellProductSelect.value;
    const prod = getSelectedProduct();
    if (prod) {
      state.saleDraftPrice = koboToInputString(prod.priceKobo);
      els.sellPriceInput.value = state.saleDraftPrice;
      state.salePaidTouched = false;
    }
    showAlert(els.sellError, '');
    updateSalePreview();
  });

  els.sellQtyInput.addEventListener('input', () => {
    state.saleDraftQty = els.sellQtyInput.value;
    showAlert(els.sellError, '');
    updateSalePreview();
  });

  els.sellPriceInput.addEventListener('input', () => {
    state.saleDraftPrice = els.sellPriceInput.value;
    showAlert(els.sellError, '');
    updateSalePreview();
  });

  els.sellPaidInput.addEventListener('input', () => {
    state.salePaidTouched = true;
    state.saleDraftPaid = els.sellPaidInput.value;
    showAlert(els.sellError, '');
    updateSalePreview();
  });

  els.payFullChip.addEventListener('click', () => {
    const qtyParsed = parseWholeUnits(els.sellQtyInput.value, { min: 1 });
    const priceParsed = parseNairaToKobo(els.sellPriceInput.value);
    if (qtyParsed.ok && priceParsed.ok) {
      state.salePaidTouched = false;
      els.sellPaidInput.value = koboToInputString(qtyParsed.value * priceParsed.kobo);
      state.saleDraftPaid = els.sellPaidInput.value;
      updateSalePreview();
    }
  });

  els.payZeroChip.addEventListener('click', () => {
    state.salePaidTouched = true;
    els.sellPaidInput.value = '0';
    state.saleDraftPaid = '0';
    updateSalePreview();
  });

  els.sellCustomerSelect.addEventListener('change', () => {
    state.saleCustomerSelect = els.sellCustomerSelect.value;
    updateSalePreview();
  });

  els.sellCustomerAliasInput.addEventListener('input', () => {
    state.saleCustomerAlias = els.sellCustomerAliasInput.value;
  });

  els.qtyMinusBtn.addEventListener('click', () => {
    const parsed = parseWholeUnits(els.sellQtyInput.value, { min: 1 });
    const next = parsed.ok ? Math.max(1, parsed.value - 1) : 1;
    els.sellQtyInput.value = String(next);
    state.saleDraftQty = String(next);
    showAlert(els.sellError, '');
    updateSalePreview();
  });

  els.qtyPlusBtn.addEventListener('click', () => {
    const parsed = parseWholeUnits(els.sellQtyInput.value, { min: 1 });
    const product = getSelectedProduct();
    const current = parsed.ok ? parsed.value : 0;
    const next = product ? Math.min(Math.max(1, product.units), current + 1) : current + 1;
    els.sellQtyInput.value = String(next);
    state.saleDraftQty = String(next);
    showAlert(els.sellError, '');
    updateSalePreview();
  });

  els.sellForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (state.isSavingSale) return;
    showAlert(els.sellError, '');

    const product = getSelectedProduct();
    if (!product) {
      showAlert(els.sellError, 'Select a product first.');
      return;
    }

    const qtyParsed = parseWholeUnits(els.sellQtyInput.value, { min: 1, label: 'Quantity' });
    if (!qtyParsed.ok) {
      showAlert(els.sellError, qtyParsed.error);
      return;
    }

    const priceParsed = parseNairaToKobo(els.sellPriceInput.value);
    if (!priceParsed.ok) {
      showAlert(els.sellError, `Unit price: ${priceParsed.error}`);
      return;
    }

    const paidParsed = parseNairaToKobo(els.sellPaidInput.value);
    if (!paidParsed.ok) {
      showAlert(els.sellError, `Amount paid: ${paidParsed.error}`);
      return;
    }

    const totalKobo = qtyParsed.value * priceParsed.kobo;
    if (paidParsed.kobo > totalKobo) {
      showAlert(els.sellError, 'Amount paid cannot exceed the sale total.');
      return;
    }

    const balanceDue = totalKobo - paidParsed.kobo;
    const customerId = state.saleCustomerSelect === '__new__' ? null : state.saleCustomerSelect;
    const customerAlias =
      state.saleCustomerSelect === '__new__' ? els.sellCustomerAliasInput.value.trim() : '';

    if (balanceDue > 0 && !customerId && !customerAlias) {
      showAlert(els.sellError, 'Enter a customer alias for partial or credit sales.');
      return;
    }

    state.isSavingSale = true;
    els.saveSaleBtn.disabled = true;
    els.saveSaleBtn.textContent = 'Saving...';

    try {
      const saved = await recordSale({
        shopId: state.activeShop.id,
        productId: product.id,
        quantity: qtyParsed.value,
        unitPriceKobo: priceParsed.kobo,
        paidKobo: paidParsed.kobo,
        customerId,
        customerAlias,
        lagosDate: state.activeLagosDate,
        clientRequestId: state.saleRequestId,
      });

      state.lastReceipt = saved;
      resetSaleDraftForProduct(saved.product);
      await refreshState();
    } catch (err) {
      showAlert(els.sellError, err.message || 'Could not save sale. Your draft is kept.');
    } finally {
      state.isSavingSale = false;
      els.saveSaleBtn.disabled = false;
      els.saveSaleBtn.textContent = 'Save sale';
    }
  });

  els.receiptSellAgainBtn.addEventListener('click', () => {
    state.lastReceipt = null;
    resetSaleDraftForProduct(getSelectedProduct());
    showAlert(els.sellError, '');
    renderSellView();
  });

  els.receiptHomeBtn.addEventListener('click', () => {
    state.lastReceipt = null;
    setTab('home');
  });

  window.addEventListener('online', updateOfflineBadge);
  window.addEventListener('offline', updateOfflineBadge);
}

async function boot() {
  bindEvents();
  await refreshState();
  await verifyOfflineReadiness();
}

boot();
