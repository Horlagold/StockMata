import { formatNaira, getLagosDateString, shiftLagosDate } from './money.js';

const DB_NAME = 'stockmata_db';
const DB_VERSION = 4;

function makeId(prefix) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function reqToPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Database request failed.'));
  });
}

function ensureStore(db, name, options, indexes = []) {
  let store;
  if (!db.objectStoreNames.contains(name)) {
    store = db.createObjectStore(name, options);
  } else {
    store = db._upgradeTx.objectStore(name);
  }
  indexes.forEach(([idxName, keyPath, idxOpts]) => {
    if (!store.indexNames.contains(idxName)) {
      store.createIndex(idxName, keyPath, idxOpts);
    }
  });
  return store;
}

export function openDb() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB is not supported in this browser.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      db._upgradeTx = event.target.transaction;

      // Preserve all existing records across upgrades; only add missing stores/indexes.
      ensureStore(db, 'shops', { keyPath: 'id' });
      ensureStore(db, 'meta', { keyPath: 'key' });
      ensureStore(db, 'products', { keyPath: 'id' }, [
        ['by_shop', 'shopId', { unique: false }],
        ['by_request', 'clientRequestId', { unique: true }],
      ]);
      ensureStore(db, 'sales', { keyPath: 'id' }, [
        ['by_shop', 'shopId', { unique: false }],
        ['by_request', 'clientRequestId', { unique: true }],
      ]);
      ensureStore(db, 'stockLots', { keyPath: 'id' }, [
        ['by_shop', 'shopId', { unique: false }],
        ['by_product', 'productId', { unique: false }],
        ['by_request', 'clientRequestId', { unique: true }],
      ]);
      ensureStore(db, 'customers', { keyPath: 'id' }, [
        ['by_shop', 'shopId', { unique: false }],
      ]);
      ensureStore(db, 'payments', { keyPath: 'id' }, [
        ['by_shop', 'shopId', { unique: false }],
        ['by_sale', 'saleId', { unique: false }],
        ['by_request', 'clientRequestId', { unique: true }],
      ]);
      ensureStore(db, 'expenses', { keyPath: 'id' }, [
        ['by_shop', 'shopId', { unique: false }],
        ['by_request', 'clientRequestId', { unique: true }],
      ]);
      ensureStore(db, 'damages', { keyPath: 'id' }, [
        ['by_shop', 'shopId', { unique: false }],
        ['by_request', 'clientRequestId', { unique: true }],
      ]);

      // Stage 3 stores
      ensureStore(db, 'personalUses', { keyPath: 'id' }, [
        ['by_shop', 'shopId', { unique: false }],
        ['by_request', 'clientRequestId', { unique: true }],
      ]);
      ensureStore(db, 'stockChecks', { keyPath: 'id' }, [
        ['by_shop', 'shopId', { unique: false }],
        ['by_product', 'productId', { unique: false }],
        ['by_request', 'clientRequestId', { unique: true }],
      ]);
      ensureStore(db, 'dayCloses', { keyPath: 'id' }, [
        ['by_shop', 'shopId', { unique: false }],
        ['by_request', 'clientRequestId', { unique: true }],
      ]);

      // Stage 3 Correction History store
      ensureStore(db, 'corrections', { keyPath: 'id' }, [
        ['by_shop', 'shopId', { unique: false }],
        ['by_target', 'targetId', { unique: false }],
        ['by_request', 'clientRequestId', { unique: true }],
      ]);
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open local storage.'));
    request.onblocked = () => reject(new Error('Local storage upgrade is blocked by another open tab.'));
  });
}

export async function ensureStageIntegrity() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(
      ['shops', 'meta', 'products', 'sales', 'stockLots', 'payments'],
      'readwrite'
    );
    const shopsStore = tx.objectStore('shops');
    const metaStore = tx.objectStore('meta');
    const productsStore = tx.objectStore('products');
    const salesStore = tx.objectStore('sales');
    const lotsStore = tx.objectStore('stockLots');
    const paymentsStore = tx.objectStore('payments');

    let resultShop = null;

    tx.oncomplete = () => {
      db.close();
      resolve(resultShop);
    };
    tx.onerror = () => {
      const err = tx.error || new Error('Failed to initialize shop.');
      db.close();
      reject(err);
    };
    tx.onabort = () => {
      const err = tx.error || new Error('Shop initialization aborted.');
      db.close();
      reject(err);
    };

    shopsStore.getAll().onsuccess = (ev) => {
      const shops = ev.target.result || [];
      if (shops.length === 0) {
        const defaultShop = {
          id: makeId('shop'),
          name: 'Stage 1 Practice',
          createdAt: new Date().toISOString(),
        };
        shopsStore.add(defaultShop);
        metaStore.put({ key: 'activeShopId', value: defaultShop.id });
        resultShop = defaultShop;
        return;
      }

      metaStore.get('activeShopId').onsuccess = (metaEv) => {
        const activeId = metaEv.target.result?.value;
        const found = shops.find((s) => s.id === activeId) || shops[0];
        if (!metaEv.target.result || found.id !== activeId) {
          metaStore.put({ key: 'activeShopId', value: found.id });
        }
        resultShop = found;

        productsStore.getAll().onsuccess = (prodEv) => {
          const allProducts = prodEv.target.result || [];
          lotsStore.getAll().onsuccess = (lotEv) => {
            const allLots = lotEv.target.result || [];
            const productsWithLots = new Set(allLots.map((l) => l.productId));

            allProducts.forEach((product) => {
              if (!productsWithLots.has(product.id) && product.units > 0) {
                lotsStore.add({
                  id: makeId('lot'),
                  clientRequestId: `backfill_lot_${product.id}`,
                  shopId: product.shopId,
                  productId: product.id,
                  initialUnits: product.units,
                  remainingUnits: product.units,
                  unitCostKobo:
                    product.costKobo === null || product.costKobo === undefined
                      ? null
                      : product.costKobo,
                  source: 'opening',
                  createdAt: product.createdAt,
                });
              }
            });
          };
        };

        salesStore.getAll().onsuccess = (saleEv) => {
          const allSales = saleEv.target.result || [];
          paymentsStore.getAll().onsuccess = (payEv) => {
            const allPayments = payEv.target.result || [];
            const salesWithPayments = new Set(allPayments.map((p) => p.saleId));

            allSales.forEach((sale) => {
              let changed = false;
              const updated = { ...sale };

              if (updated.balanceDueKobo === undefined) {
                updated.balanceDueKobo = Math.max(0, updated.totalKobo - (updated.paidKobo || 0));
                changed = true;
              }
              if (updated.costComplete === undefined) {
                if (updated.unitCostKobo === null || updated.unitCostKobo === undefined) {
                  updated.costOfGoodsKobo = null;
                  updated.costComplete = false;
                } else {
                  updated.costOfGoodsKobo = updated.unitCostKobo * updated.quantity;
                  updated.costComplete = true;
                }
                changed = true;
              }
              if (changed) {
                salesStore.put(updated);
              }

              if ((updated.paidKobo || 0) > 0 && !salesWithPayments.has(updated.id)) {
                paymentsStore.add({
                  id: makeId('pay'),
                  clientRequestId: `backfill_pay_${updated.id}`,
                  shopId: updated.shopId,
                  saleId: updated.id,
                  customerId: updated.customerId || null,
                  customerAlias: updated.customerAlias || 'Walk-in',
                  customerCode: updated.customerCode || null,
                  amountKobo: updated.paidKobo,
                  kind: 'sale_payment',
                  lagosDate: updated.lagosDate,
                  createdAt: updated.createdAt,
                });
              }
            });
          };
        };
      };
    };
  });
}

export async function setSimulatedDateOffset(offsetDays) {
  const safeOffset = Number.isInteger(offsetDays) ? Math.max(0, Math.min(365, offsetDays)) : 0;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['meta'], 'readwrite');
    tx.oncomplete = () => {
      db.close();
      resolve(safeOffset);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Could not update practice date.'));
    };
    tx.objectStore('meta').put({ key: 'simulatedDayOffset', value: safeOffset });
  });
}

export async function getAppState() {
  const activeShop = await ensureStageIntegrity();
  const db = await openDb();
  try {
    const tx = db.transaction(
      [
        'shops',
        'meta',
        'products',
        'sales',
        'stockLots',
        'customers',
        'payments',
        'expenses',
        'damages',
        'personalUses',
        'stockChecks',
        'dayCloses',
        'corrections',
      ],
      'readonly'
    );
    const [
      shops,
      offsetRow,
      products,
      sales,
      stockLots,
      customers,
      payments,
      expenses,
      damages,
      personalUses,
      stockChecks,
      dayCloses,
      corrections,
    ] = await Promise.all([
      reqToPromise(tx.objectStore('shops').getAll()),
      reqToPromise(tx.objectStore('meta').get('simulatedDayOffset')),
      reqToPromise(tx.objectStore('products').index('by_shop').getAll(activeShop.id)),
      reqToPromise(tx.objectStore('sales').index('by_shop').getAll(activeShop.id)),
      reqToPromise(tx.objectStore('stockLots').index('by_shop').getAll(activeShop.id)),
      reqToPromise(tx.objectStore('customers').index('by_shop').getAll(activeShop.id)),
      reqToPromise(tx.objectStore('payments').index('by_shop').getAll(activeShop.id)),
      reqToPromise(tx.objectStore('expenses').index('by_shop').getAll(activeShop.id)),
      reqToPromise(tx.objectStore('damages').index('by_shop').getAll(activeShop.id)),
      reqToPromise(tx.objectStore('personalUses').index('by_shop').getAll(activeShop.id)),
      reqToPromise(tx.objectStore('stockChecks').index('by_shop').getAll(activeShop.id)),
      reqToPromise(tx.objectStore('dayCloses').index('by_shop').getAll(activeShop.id)),
      reqToPromise(tx.objectStore('corrections').index('by_shop').getAll(activeShop.id)),
    ]);

    shops.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    products.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    stockLots.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    customers.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    sales.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    payments.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    expenses.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    damages.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    personalUses.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    stockChecks.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    dayCloses.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    corrections.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const realToday = getLagosDateString(new Date());
    const simulatedDayOffset = Number.isInteger(offsetRow?.value) ? offsetRow.value : 0;
    const activeLagosDate =
      simulatedDayOffset === 0 ? realToday : shiftLagosDate(realToday, simulatedDayOffset);

    return {
      shops,
      activeShop,
      realToday,
      simulatedDayOffset,
      activeLagosDate,
      products,
      stockLots,
      customers,
      sales,
      payments,
      expenses,
      damages,
      personalUses,
      stockChecks,
      dayCloses,
      corrections,
    };
  } finally {
    db.close();
  }
}

export async function createTestShop(rawName) {
  const name = String(rawName ?? '').trim();
  if (!name) {
    throw new Error('Enter a name for the new test shop.');
  }
  if (name.length > 40) {
    throw new Error('Shop name must be 40 characters or less.');
  }

  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['shops', 'meta'], 'readwrite');
    const shopsStore = tx.objectStore('shops');
    const metaStore = tx.objectStore('meta');
    let created = null;
    let customErr = null;

    tx.oncomplete = () => {
      db.close();
      resolve(created);
    };
    tx.onerror = () => {
      db.close();
      reject(customErr || tx.error || new Error('Could not create test shop.'));
    };
    tx.onabort = () => {
      db.close();
      reject(customErr || tx.error || new Error('Test shop creation aborted.'));
    };

    shopsStore.getAll().onsuccess = (ev) => {
      const existing = ev.target.result || [];
      const dup = existing.find((s) => s.name.toLowerCase() === name.toLowerCase());
      if (dup) {
        customErr = new Error(`"${dup.name}" already exists. Choose a different name or switch to it.`);
        tx.abort();
        return;
      }
      const shop = {
        id: makeId('shop'),
        name,
        createdAt: new Date().toISOString(),
      };
      shopsStore.add(shop);
      metaStore.put({ key: 'activeShopId', value: shop.id });
      created = shop;
    };
  });
}

export async function switchShop(shopId) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['shops', 'meta'], 'readwrite');
    const shopsStore = tx.objectStore('shops');
    const metaStore = tx.objectStore('meta');
    let targetShop = null;
    let customErr = null;

    tx.oncomplete = () => {
      db.close();
      resolve(targetShop);
    };
    tx.onerror = () => {
      db.close();
      reject(customErr || tx.error || new Error('Could not switch shop.'));
    };
    tx.onabort = () => {
      db.close();
      reject(customErr || tx.error || new Error('Shop switch aborted.'));
    };

    shopsStore.get(shopId).onsuccess = (ev) => {
      if (!ev.target.result) {
        customErr = new Error('Selected shop was not found.');
        tx.abort();
        return;
      }
      targetShop = ev.target.result;
      metaStore.put({ key: 'activeShopId', value: targetShop.id });
    };
  });
}

export async function addProduct({
  shopId,
  name,
  units,
  costKobo,
  priceKobo,
  lowStockThreshold,
  clientRequestId,
}) {
  const cleanName = String(name ?? '').trim();
  if (!cleanName) {
    throw new Error('Product name is required.');
  }
  if (!Number.isInteger(units) || units < 0) {
    throw new Error('Opening units must be a whole number (0 or more).');
  }
  if (costKobo !== null && (!Number.isInteger(costKobo) || costKobo < 0)) {
    throw new Error('Unit cost cannot be negative.');
  }
  if (!Number.isInteger(priceKobo) || priceKobo < 0) {
    throw new Error('Selling price cannot be negative.');
  }
  if (
    lowStockThreshold !== null &&
    (!Number.isInteger(lowStockThreshold) || lowStockThreshold < 0)
  ) {
    throw new Error('Low-stock threshold must be a whole number (0 or more).');
  }

  const reqId = clientRequestId || makeId('prodreq');
  const db = await openDb();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(['products', 'stockLots'], 'readwrite');
    const productsStore = tx.objectStore('products');
    const lotsStore = tx.objectStore('stockLots');
    let savedProduct = null;
    let customErr = null;

    tx.oncomplete = () => {
      db.close();
      resolve(savedProduct);
    };
    tx.onerror = () => {
      db.close();
      reject(customErr || tx.error || new Error('Failed to save product. Your draft is kept.'));
    };
    tx.onabort = () => {
      db.close();
      reject(customErr || tx.error || new Error('Product save was cancelled. Your draft is kept.'));
    };

    productsStore.index('by_request').get(reqId).onsuccess = (dupEv) => {
      if (dupEv.target.result) {
        customErr = new Error('This product was already saved.');
        tx.abort();
        return;
      }

      productsStore.index('by_shop').getAll(shopId).onsuccess = (shopEv) => {
        const existing = shopEv.target.result || [];
        const sameName = existing.find((p) => p.name.toLowerCase() === cleanName.toLowerCase());
        if (sameName) {
          customErr = new Error(`"${sameName.name}" is already in this shop.`);
          tx.abort();
          return;
        }

        const now = new Date().toISOString();
        savedProduct = {
          id: makeId('prod'),
          clientRequestId: reqId,
          shopId,
          name: cleanName,
          units,
          costKobo,
          priceKobo,
          lowStockThreshold,
          createdAt: now,
          updatedAt: now,
        };
        productsStore.add(savedProduct);

        if (units > 0) {
          lotsStore.add({
            id: makeId('lot'),
            clientRequestId: `init_${reqId}`,
            shopId,
            productId: savedProduct.id,
            initialUnits: units,
            remainingUnits: units,
            unitCostKobo: costKobo,
            source: 'opening',
            createdAt: now,
          });
        }
      };
    };
  });
}

export async function restockProduct({
  shopId,
  productId,
  addedUnits,
  unitCostKobo,
  newPriceKobo,
  lagosDate,
  clientRequestId,
}) {
  if (!shopId || !productId) {
    throw new Error('Select a product to restock.');
  }
  if (!Number.isInteger(addedUnits) || addedUnits < 1) {
    throw new Error('Added units must be a whole number of at least 1.');
  }
  if (unitCostKobo !== null && (!Number.isInteger(unitCostKobo) || unitCostKobo < 0)) {
    throw new Error('Unit cost cannot be negative.');
  }
  if (newPriceKobo !== null && (!Number.isInteger(newPriceKobo) || newPriceKobo < 0)) {
    throw new Error('Selling price cannot be negative.');
  }

  const reqId = clientRequestId || makeId('restockreq');
  const db = await openDb();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(['products', 'stockLots'], 'readwrite');
    const productsStore = tx.objectStore('products');
    const lotsStore = tx.objectStore('stockLots');
    let result = null;
    let customErr = null;

    tx.oncomplete = () => {
      db.close();
      resolve(result);
    };
    tx.onerror = () => {
      db.close();
      reject(customErr || tx.error || new Error('Failed to add stock. Your draft is kept.'));
    };
    tx.onabort = () => {
      db.close();
      reject(customErr || tx.error || new Error('Restock cancelled. Your draft is kept.'));
    };

    lotsStore.index('by_request').get(reqId).onsuccess = (dupEv) => {
      if (dupEv.target.result) {
        customErr = new Error('This restock was already saved.');
        tx.abort();
        return;
      }

      productsStore.get(productId).onsuccess = (prodEv) => {
        const product = prodEv.target.result;
        if (!product || product.shopId !== shopId) {
          customErr = new Error('Product not found in the active shop.');
          tx.abort();
          return;
        }

        const now = new Date();
        const nowIso = now.toISOString();
        const updatedProduct = {
          ...product,
          units: product.units + addedUnits,
          costKobo: unitCostKobo,
          priceKobo: newPriceKobo === null ? product.priceKobo : newPriceKobo,
          updatedAt: nowIso,
        };
        const lot = {
          id: makeId('lot'),
          clientRequestId: reqId,
          shopId,
          productId: product.id,
          productName: product.name,
          initialUnits: addedUnits,
          remainingUnits: addedUnits,
          unitCostKobo,
          source: 'restock',
          lagosDate: lagosDate || getLagosDateString(now),
          createdAt: nowIso,
        };

        productsStore.put(updatedProduct);
        lotsStore.add(lot);
        result = { product: updatedProduct, lot };
      };
    };
  });
}

/**
 * Pure FIFO consumption across ordered lots. Returns updated lot pool + consumed cost details.
 */
export function consumeFifoFromPool(lotsPool, quantity, fallbackUnitCostKobo) {
  const sorted = [...lotsPool].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  let remainingToTake = quantity;
  const nextPool = [];
  const changedLots = [];
  const consumed = [];
  let costOfGoodsKobo = 0;
  let costComplete = true;

  for (const lot of sorted) {
    if (remainingToTake <= 0 || lot.remainingUnits <= 0) {
      nextPool.push(lot);
      continue;
    }
    const take = Math.min(lot.remainingUnits, remainingToTake);
    remainingToTake -= take;
    const updatedLot = { ...lot, remainingUnits: lot.remainingUnits - take };
    nextPool.push(updatedLot);
    changedLots.push(updatedLot);
    consumed.push({ lotId: lot.id, units: take, unitCostKobo: lot.unitCostKobo });
    if (lot.unitCostKobo === null || lot.unitCostKobo === undefined) {
      costComplete = false;
    } else {
      costOfGoodsKobo += take * lot.unitCostKobo;
    }
  }

  if (remainingToTake > 0) {
    if (fallbackUnitCostKobo === null || fallbackUnitCostKobo === undefined) {
      costComplete = false;
    } else {
      costOfGoodsKobo += remainingToTake * fallbackUnitCostKobo;
    }
    consumed.push({ lotId: null, units: remainingToTake, unitCostKobo: fallbackUnitCostKobo });
  }

  return {
    nextPool,
    changedLots,
    consumed,
    costOfGoodsKobo: costComplete ? costOfGoodsKobo : null,
    costComplete,
  };
}

function resolveCustomerInTx({ customersStore, shopCustomers, shopId, customerId, cleanAlias, nowIso }) {
  if (customerId) {
    const found = shopCustomers.find((c) => c.id === customerId) || null;
    if (!found) {
      throw new Error('Selected customer was not found.');
    }
    return found;
  }
  if (!cleanAlias) {
    return null;
  }
  const existing =
    shopCustomers.find((c) => c.alias.toLowerCase() === cleanAlias.toLowerCase()) || null;
  if (existing) {
    return existing;
  }
  const nextNum = shopCustomers.length + 1;
  const created = {
    id: makeId('cust'),
    code: `C-${String(nextNum).padStart(3, '0')}`,
    shopId,
    alias: cleanAlias,
    createdAt: nowIso,
  };
  customersStore.add(created);
  return created;
}

export async function recordSale({
  shopId,
  productId,
  quantity,
  unitPriceKobo,
  paidKobo,
  customerId,
  customerAlias,
  lagosDate,
  clientRequestId,
}) {
  if (!shopId || !productId) {
    throw new Error('Select a product to sell.');
  }
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new Error('Quantity must be a whole number of at least 1.');
  }
  if (!Number.isInteger(unitPriceKobo) || unitPriceKobo < 0) {
    throw new Error('Unit price cannot be negative.');
  }
  if (!Number.isInteger(paidKobo) || paidKobo < 0) {
    throw new Error('Amount paid cannot be negative.');
  }

  const totalKobo = unitPriceKobo * quantity;
  if (paidKobo > totalKobo) {
    throw new Error('Amount paid cannot be more than the sale total.');
  }

  const balanceDueKobo = totalKobo - paidKobo;
  const cleanAlias = String(customerAlias ?? '').trim();
  if (balanceDueKobo > 0 && !customerId && !cleanAlias) {
    throw new Error('Enter a customer name or alias for partial or credit sales.');
  }

  const reqId = clientRequestId || makeId('salereq');
  const db = await openDb();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(
      ['products', 'stockLots', 'customers', 'sales', 'payments'],
      'readwrite'
    );
    const productsStore = tx.objectStore('products');
    const lotsStore = tx.objectStore('stockLots');
    const customersStore = tx.objectStore('customers');
    const salesStore = tx.objectStore('sales');
    const paymentsStore = tx.objectStore('payments');

    let result = null;
    let customErr = null;

    tx.oncomplete = () => {
      db.close();
      resolve(result);
    };
    tx.onerror = () => {
      db.close();
      reject(customErr || tx.error || new Error('Could not save sale. Your draft is kept.'));
    };
    tx.onabort = () => {
      db.close();
      reject(customErr || tx.error || new Error('Sale was not saved. Your draft is kept.'));
    };

    salesStore.index('by_request').get(reqId).onsuccess = (dupEv) => {
      if (dupEv.target.result) {
        customErr = new Error('This sale was already saved.');
        tx.abort();
        return;
      }

      productsStore.get(productId).onsuccess = (prodEv) => {
        const product = prodEv.target.result;
        if (!product || product.shopId !== shopId) {
          customErr = new Error('Product not found in the active shop.');
          tx.abort();
          return;
        }
        if (product.units < quantity) {
          customErr = new Error(
            product.units === 0
              ? `"${product.name}" is out of stock (0 left).`
              : `Only ${product.units} unit${product.units === 1 ? '' : 's'} of "${product.name}" left in stock.`
          );
          tx.abort();
          return;
        }

        lotsStore.index('by_product').getAll(product.id).onsuccess = (lotEv) => {
          const productLots = (lotEv.target.result || []).filter((l) => l.shopId === shopId);
          customersStore.index('by_shop').getAll(shopId).onsuccess = (custEv) => {
            const shopCustomers = custEv.target.result || [];
            const now = new Date();
            const nowIso = now.toISOString();
            const saleDate = lagosDate || getLagosDateString(now);

            let resolvedCustomer = null;
            try {
              resolvedCustomer = resolveCustomerInTx({
                customersStore,
                shopCustomers,
                shopId,
                customerId,
                cleanAlias,
                nowIso,
              });
            } catch (e) {
              customErr = e;
              tx.abort();
              return;
            }

            const fifo = consumeFifoFromPool(productLots, quantity, product.costKobo);
            fifo.changedLots.forEach((lot) => lotsStore.put(lot));

            const updatedProduct = {
              ...product,
              units: product.units - quantity,
              updatedAt: nowIso,
            };
            productsStore.put(updatedProduct);

            const sale = {
              id: makeId('sale'),
              clientRequestId: reqId,
              shopId,
              productId: product.id,
              productName: product.name,
              quantity,
              unitPriceKobo,
              unitCostKobo:
                fifo.costComplete && quantity > 0
                  ? Math.round(fifo.costOfGoodsKobo / quantity)
                  : null,
              costOfGoodsKobo: fifo.costOfGoodsKobo,
              costComplete: fifo.costComplete,
              lotsConsumed: fifo.consumed,
              totalKobo,
              paidKobo,
              balanceDueKobo,
              customerId: resolvedCustomer ? resolvedCustomer.id : null,
              customerAlias: resolvedCustomer ? resolvedCustomer.alias : 'Walk-in',
              customerCode: resolvedCustomer ? resolvedCustomer.code : null,
              lagosDate: saleDate,
              createdAt: nowIso,
            };
            salesStore.add(sale);

            let payment = null;
            if (paidKobo > 0) {
              payment = {
                id: makeId('pay'),
                clientRequestId: `salepay_${reqId}`,
                shopId,
                saleId: sale.id,
                customerId: sale.customerId,
                customerAlias: sale.customerAlias,
                customerCode: sale.customerCode,
                amountKobo: paidKobo,
                kind: 'sale_payment',
                lagosDate: saleDate,
                createdAt: nowIso,
              };
              paymentsStore.add(payment);
            }

            result = { sale, product: updatedProduct, payment, customer: resolvedCustomer };
          };
        };
      };
    };
  });
}

export async function collectDebtPayment({
  shopId,
  saleId,
  amountKobo,
  lagosDate,
  clientRequestId,
}) {
  if (!shopId || !saleId) {
    throw new Error('Select a debt to collect.');
  }
  if (!Number.isInteger(amountKobo) || amountKobo <= 0) {
    throw new Error('Collection amount must be greater than zero.');
  }

  const reqId = clientRequestId || makeId('collectreq');
  const db = await openDb();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(['sales', 'payments'], 'readwrite');
    const salesStore = tx.objectStore('sales');
    const paymentsStore = tx.objectStore('payments');
    let result = null;
    let customErr = null;

    tx.oncomplete = () => {
      db.close();
      resolve(result);
    };
    tx.onerror = () => {
      db.close();
      reject(customErr || tx.error || new Error('Could not save payment. Your draft is kept.'));
    };
    tx.onabort = () => {
      db.close();
      reject(customErr || tx.error || new Error('Payment collection cancelled. Your draft is kept.'));
    };

    paymentsStore.index('by_request').get(reqId).onsuccess = (dupEv) => {
      if (dupEv.target.result) {
        customErr = new Error('This payment was already recorded.');
        tx.abort();
        return;
      }

      salesStore.get(saleId).onsuccess = (saleEv) => {
        const sale = saleEv.target.result;
        if (!sale || sale.shopId !== shopId) {
          customErr = new Error('Sale record not found in the active shop.');
          tx.abort();
          return;
        }
        const due = sale.balanceDueKobo ?? Math.max(0, sale.totalKobo - sale.paidKobo);
        if (due <= 0) {
          customErr = new Error('This debt is already paid in full.');
          tx.abort();
          return;
        }
        if (amountKobo > due) {
          customErr = new Error('Payment cannot exceed the amount due.');
          tx.abort();
          return;
        }

        const now = new Date();
        const nowIso = now.toISOString();
        const updatedSale = {
          ...sale,
          paidKobo: sale.paidKobo + amountKobo,
          balanceDueKobo: due - amountKobo,
        };
        const payment = {
          id: makeId('pay'),
          clientRequestId: reqId,
          shopId,
          saleId: sale.id,
          customerId: sale.customerId || null,
          customerAlias: sale.customerAlias || 'Customer',
          customerCode: sale.customerCode || null,
          amountKobo,
          kind: 'debt_collection',
          lagosDate: lagosDate || getLagosDateString(now),
          createdAt: nowIso,
        };

        salesStore.put(updatedSale);
        paymentsStore.add(payment);
        result = { sale: updatedSale, payment };
      };
    };
  });
}

export async function recordExpense({
  shopId,
  title,
  amountKobo,
  lagosDate,
  clientRequestId,
}) {
  const cleanTitle = String(title ?? '').trim();
  if (!cleanTitle) {
    throw new Error('Enter what the expense was for.');
  }
  if (!Number.isInteger(amountKobo) || amountKobo <= 0) {
    throw new Error('Expense amount must be greater than zero.');
  }

  const reqId = clientRequestId || makeId('expreq');
  const db = await openDb();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(['expenses'], 'readwrite');
    const store = tx.objectStore('expenses');
    let saved = null;
    let customErr = null;

    tx.oncomplete = () => {
      db.close();
      resolve(saved);
    };
    tx.onerror = () => {
      db.close();
      reject(customErr || tx.error || new Error('Could not save expense. Your draft is kept.'));
    };
    tx.onabort = () => {
      db.close();
      reject(customErr || tx.error || new Error('Expense save cancelled. Your draft is kept.'));
    };

    store.index('by_request').get(reqId).onsuccess = (dupEv) => {
      if (dupEv.target.result) {
        customErr = new Error('This expense was already saved.');
        tx.abort();
        return;
      }

      const now = new Date();
      saved = {
        id: makeId('exp'),
        clientRequestId: reqId,
        shopId,
        title: cleanTitle,
        amountKobo,
        lagosDate: lagosDate || getLagosDateString(now),
        createdAt: now.toISOString(),
      };
      store.add(saved);
    };
  });
}

export async function recordStockDamage({
  shopId,
  productId,
  quantity,
  note,
  lagosDate,
  clientRequestId,
}) {
  if (!shopId || !productId) {
    throw new Error('Select a product.');
  }
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new Error('Damaged units must be a whole number of at least 1.');
  }

  const reqId = clientRequestId || makeId('dmgreq');
  const db = await openDb();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(['products', 'stockLots', 'damages'], 'readwrite');
    const productsStore = tx.objectStore('products');
    const lotsStore = tx.objectStore('stockLots');
    const damagesStore = tx.objectStore('damages');
    let result = null;
    let customErr = null;

    tx.oncomplete = () => {
      db.close();
      resolve(result);
    };
    tx.onerror = () => {
      db.close();
      reject(customErr || tx.error || new Error('Could not record damage. Your draft is kept.'));
    };
    tx.onabort = () => {
      db.close();
      reject(customErr || tx.error || new Error('Damage record cancelled. Your draft is kept.'));
    };

    damagesStore.index('by_request').get(reqId).onsuccess = (dupEv) => {
      if (dupEv.target.result) {
        customErr = new Error('This damage entry was already saved.');
        tx.abort();
        return;
      }

      productsStore.get(productId).onsuccess = (prodEv) => {
        const product = prodEv.target.result;
        if (!product || product.shopId !== shopId) {
          customErr = new Error('Product not found in the active shop.');
          tx.abort();
          return;
        }
        if (product.units < quantity) {
          customErr = new Error(
            `Only ${product.units} unit${product.units === 1 ? '' : 's'} of "${product.name}" in stock.`
          );
          tx.abort();
          return;
        }

        lotsStore.index('by_product').getAll(product.id).onsuccess = (lotEv) => {
          const productLots = (lotEv.target.result || []).filter((l) => l.shopId === shopId);
          const fifo = consumeFifoFromPool(productLots, quantity, product.costKobo);
          fifo.changedLots.forEach((lot) => lotsStore.put(lot));

          const now = new Date();
          const nowIso = now.toISOString();
          const updatedProduct = {
            ...product,
            units: product.units - quantity,
            updatedAt: nowIso,
          };
          productsStore.put(updatedProduct);

          const damage = {
            id: makeId('dmg'),
            clientRequestId: reqId,
            shopId,
            productId: product.id,
            productName: product.name,
            quantity,
            costKobo: fifo.costOfGoodsKobo,
            costComplete: fifo.costComplete,
            lotsConsumed: fifo.consumed,
            note: String(note ?? '').trim() || 'Damaged stock',
            lagosDate: lagosDate || getLagosDateString(now),
            createdAt: nowIso,
          };
          damagesStore.add(damage);
          result = { damage, product: updatedProduct };
        };
      };
    };
  });
}

/**
 * Atomically commit a Check My Business shelf reconciliation in one transaction.
 * Rejects stale expected counts and duplicate clientRequestIds.
 * Unexplained/missing units and excess units are left on the books and flagged for review.
 */
export async function commitStockCheck({
  shopId,
  productId,
  expectedUnitsAtStart,
  countedUnits,
  forgottenSaleUnits = 0,
  forgottenSalePriceKobo = 0,
  forgottenSalePaidKobo = 0,
  forgottenSaleCustomerId = null,
  forgottenSaleCustomerAlias = '',
  forgottenSaleUncertain = false,
  damagedUnits = 0,
  personalUseUnits = 0,
  unexplainedUnits = 0,
  lagosDate,
  clientRequestId,
}) {
  if (!shopId || !productId) {
    throw new Error('Select a product to check.');
  }
  if (!Number.isInteger(expectedUnitsAtStart) || expectedUnitsAtStart < 0) {
    throw new Error('Invalid expected stock count.');
  }
  if (!Number.isInteger(countedUnits) || countedUnits < 0) {
    throw new Error('Counted stock must be 0 or a positive whole number.');
  }
  for (const [label, val] of [
    ['Forgotten Sale', forgottenSaleUnits],
    ['Damaged Goods', damagedUnits],
    ['Personal Use', personalUseUnits],
    ['Unexplained/Missing Stock', unexplainedUnits],
  ]) {
    if (!Number.isInteger(val) || val < 0) {
      throw new Error(`${label} quantity must be a whole number (0 or more).`);
    }
  }

  const diff = countedUnits - expectedUnitsAtStart;
  const shortage = diff < 0 ? Math.abs(diff) : 0;
  const excess = diff > 0 ? diff : 0;

  if (shortage > 0) {
    const sum = forgottenSaleUnits + damagedUnits + personalUseUnits + unexplainedUnits;
    if (sum !== shortage) {
      throw new Error(`Allocated units (${sum}) must equal the shortage (${shortage}).`);
    }
  } else if (
    forgottenSaleUnits + damagedUnits + personalUseUnits + unexplainedUnits >
    0
  ) {
    throw new Error('Shortage allocations only apply when counted stock is below expected stock.');
  }

  const confirmSaleToday = forgottenSaleUnits > 0 && !forgottenSaleUncertain;
  let saleTotalKobo = 0;
  let saleBalanceKobo = 0;
  const cleanAlias = String(forgottenSaleCustomerAlias ?? '').trim();

  if (confirmSaleToday) {
    if (!Number.isInteger(forgottenSalePriceKobo) || forgottenSalePriceKobo < 0) {
      throw new Error('Forgotten sale unit price cannot be negative.');
    }
    if (!Number.isInteger(forgottenSalePaidKobo) || forgottenSalePaidKobo < 0) {
      throw new Error('Amount paid cannot be negative.');
    }
    saleTotalKobo = forgottenSaleUnits * forgottenSalePriceKobo;
    if (forgottenSalePaidKobo > saleTotalKobo) {
      throw new Error('Amount paid cannot exceed the forgotten sale total.');
    }
    saleBalanceKobo = saleTotalKobo - forgottenSalePaidKobo;
    if (saleBalanceKobo > 0 && !forgottenSaleCustomerId && !cleanAlias) {
      throw new Error('Enter a customer name or alias for the unpaid balance.');
    }
  }

  const reqId = clientRequestId || makeId('checkreq');
  const db = await openDb();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(
      [
        'products',
        'stockLots',
        'customers',
        'sales',
        'payments',
        'damages',
        'personalUses',
        'stockChecks',
      ],
      'readwrite'
    );

    const productsStore = tx.objectStore('products');
    const lotsStore = tx.objectStore('stockLots');
    const customersStore = tx.objectStore('customers');
    const salesStore = tx.objectStore('sales');
    const paymentsStore = tx.objectStore('payments');
    const damagesStore = tx.objectStore('damages');
    const personalStore = tx.objectStore('personalUses');
    const checksStore = tx.objectStore('stockChecks');

    let result = null;
    let customErr = null;

    tx.oncomplete = () => {
      db.close();
      resolve(result);
    };
    tx.onerror = () => {
      db.close();
      reject(customErr || tx.error || new Error('Could not save stock check. Your draft is kept.'));
    };
    tx.onabort = () => {
      db.close();
      reject(customErr || tx.error || new Error('Stock check cancelled. Your draft is kept.'));
    };

    checksStore.index('by_request').get(reqId).onsuccess = (dupEv) => {
      if (dupEv.target.result) {
        customErr = new Error('This stock check was already saved.');
        tx.abort();
        return;
      }

      productsStore.get(productId).onsuccess = (prodEv) => {
        const product = prodEv.target.result;
        if (!product || product.shopId !== shopId) {
          customErr = new Error('Product not found in the active shop.');
          tx.abort();
          return;
        }
        // Reject stale count if stock changed after user started counting.
        if (product.units !== expectedUnitsAtStart) {
          customErr = new Error(
            `Stock changed while you were counting (now ${product.units} units). Recount before saving.`
          );
          tx.abort();
          return;
        }

        const confirmedReduction =
          (confirmSaleToday ? forgottenSaleUnits : 0) + damagedUnits + personalUseUnits;
        if (confirmedReduction > product.units) {
          customErr = new Error('Confirmed deductions exceed available stock.');
          tx.abort();
          return;
        }

        lotsStore.index('by_product').getAll(product.id).onsuccess = (lotEv) => {
          const initialLots = (lotEv.target.result || []).filter((l) => l.shopId === shopId);
          customersStore.index('by_shop').getAll(shopId).onsuccess = (custEv) => {
            const shopCustomers = custEv.target.result || [];
            checksStore.index('by_product').getAll(product.id).onsuccess = (prevChecksEv) => {
              const priorChecks = (prevChecksEv.target.result || []).filter(
                (c) => c.shopId === shopId && c.status === 'pending_review'
              );

              const now = new Date();
              const nowIso = now.toISOString();
              const activeDate = lagosDate || getLagosDateString(now);

              let lotPool = initialLots;
              const modifiedLotIds = new Set();
              let createdSale = null;
              let createdPayment = null;
              let createdDamage = null;
              let createdPersonal = null;

              if (confirmSaleToday) {
                let resolvedCustomer = null;
                try {
                  resolvedCustomer = resolveCustomerInTx({
                    customersStore,
                    shopCustomers,
                    shopId,
                    customerId: forgottenSaleCustomerId,
                    cleanAlias,
                    nowIso,
                  });
                } catch (e) {
                  customErr = e;
                  tx.abort();
                  return;
                }

                const fifoSale = consumeFifoFromPool(lotPool, forgottenSaleUnits, product.costKobo);
                lotPool = fifoSale.nextPool;
                fifoSale.changedLots.forEach((l) => modifiedLotIds.add(l.id));

                createdSale = {
                  id: makeId('sale'),
                  clientRequestId: `chksale_${reqId}`,
                  shopId,
                  productId: product.id,
                  productName: product.name,
                  quantity: forgottenSaleUnits,
                  unitPriceKobo: forgottenSalePriceKobo,
                  unitCostKobo:
                    fifoSale.costComplete && forgottenSaleUnits > 0
                      ? Math.round(fifoSale.costOfGoodsKobo / forgottenSaleUnits)
                      : null,
                  costOfGoodsKobo: fifoSale.costOfGoodsKobo,
                  costComplete: fifoSale.costComplete,
                  lotsConsumed: fifoSale.consumed,
                  totalKobo: saleTotalKobo,
                  paidKobo: forgottenSalePaidKobo,
                  balanceDueKobo: saleBalanceKobo,
                  customerId: resolvedCustomer ? resolvedCustomer.id : null,
                  customerAlias: resolvedCustomer ? resolvedCustomer.alias : 'Walk-in',
                  customerCode: resolvedCustomer ? resolvedCustomer.code : null,
                  source: 'check_my_business',
                  lagosDate: activeDate,
                  createdAt: nowIso,
                };
                salesStore.add(createdSale);

                if (forgottenSalePaidKobo > 0) {
                  createdPayment = {
                    id: makeId('pay'),
                    clientRequestId: `chkpay_${reqId}`,
                    shopId,
                    saleId: createdSale.id,
                    customerId: createdSale.customerId,
                    customerAlias: createdSale.customerAlias,
                    customerCode: createdSale.customerCode,
                    amountKobo: forgottenSalePaidKobo,
                    kind: 'sale_payment',
                    lagosDate: activeDate,
                    createdAt: nowIso,
                  };
                  paymentsStore.add(createdPayment);
                }
              }

              if (damagedUnits > 0) {
                const fifoDmg = consumeFifoFromPool(lotPool, damagedUnits, product.costKobo);
                lotPool = fifoDmg.nextPool;
                fifoDmg.changedLots.forEach((l) => modifiedLotIds.add(l.id));

                createdDamage = {
                  id: makeId('dmg'),
                  clientRequestId: `chkdmg_${reqId}`,
                  shopId,
                  productId: product.id,
                  productName: product.name,
                  quantity: damagedUnits,
                  costKobo: fifoDmg.costOfGoodsKobo,
                  costComplete: fifoDmg.costComplete,
                  lotsConsumed: fifoDmg.consumed,
                  note: 'Damaged Goods (Check My Business)',
                  lagosDate: activeDate,
                  createdAt: nowIso,
                };
                damagesStore.add(createdDamage);
              }

              if (personalUseUnits > 0) {
                const fifoPers = consumeFifoFromPool(lotPool, personalUseUnits, product.costKobo);
                lotPool = fifoPers.nextPool;
                fifoPers.changedLots.forEach((l) => modifiedLotIds.add(l.id));

                createdPersonal = {
                  id: makeId('pers'),
                  clientRequestId: `chkpers_${reqId}`,
                  shopId,
                  productId: product.id,
                  productName: product.name,
                  quantity: personalUseUnits,
                  costKobo: fifoPers.costOfGoodsKobo,
                  lagosDate: activeDate,
                  createdAt: nowIso,
                };
                personalStore.add(createdPersonal);
              }

              lotPool
                .filter((l) => modifiedLotIds.has(l.id))
                .forEach((l) => lotsStore.put(l));

              const updatedProduct = {
                ...product,
                units: product.units - confirmedReduction,
                updatedAt: nowIso,
              };
              if (confirmedReduction > 0) {
                productsStore.put(updatedProduct);
              }

              const uncertainSaleUnits =
                forgottenSaleUnits > 0 && forgottenSaleUncertain ? forgottenSaleUnits : 0;
              const pendingUnits = unexplainedUnits + uncertainSaleUnits;
              const hasPending = excess > 0 || pendingUnits > 0;
              const checkId = makeId('chk');

              // A fresh shelf recount resolves or supersedes prior pending flags for this product.
              priorChecks.forEach((old) => {
                checksStore.put({
                  ...old,
                  status: hasPending ? 'superseded' : 'resolved',
                  resolvedByCheckId: checkId,
                  resolvedAt: nowIso,
                });
              });

              const checkRecord = {
                id: checkId,
                clientRequestId: reqId,
                shopId,
                productId: product.id,
                productName: product.name,
                expectedUnits: expectedUnitsAtStart,
                countedUnits,
                newBookUnits: updatedProduct.units,
                shortageUnits: shortage,
                excessUnits: excess,
                forgottenSaleUnits: confirmSaleToday ? forgottenSaleUnits : 0,
                uncertainSaleUnits,
                damagedUnits,
                personalUseUnits,
                unexplainedUnits,
                status: hasPending ? 'pending_review' : excess === 0 && shortage === 0 ? 'matched' : 'reconciled',
                lagosDate: activeDate,
                createdAt: nowIso,
              };
              checksStore.add(checkRecord);

              result = {
                check: checkRecord,
                product: updatedProduct,
                sale: createdSale,
                payment: createdPayment,
                damage: createdDamage,
                personalUse: createdPersonal,
              };
            };
          };
        };
      };
    };
  });
}

export async function saveDayClose({
  shopId,
  lagosDate,
  summaryText,
  openIssuesCount,
  clientRequestId,
}) {
  const reqId = clientRequestId || makeId('closereq');
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['dayCloses'], 'readwrite');
    const store = tx.objectStore('dayCloses');
    let saved = null;
    let customErr = null;

    tx.oncomplete = () => {
      db.close();
      resolve(saved);
    };
    tx.onerror = () => {
      db.close();
      reject(customErr || tx.error || new Error('Could not save day close.'));
    };
    tx.onabort = () => {
      db.close();
      reject(customErr || tx.error || new Error('Day close cancelled.'));
    };

    store.index('by_request').get(reqId).onsuccess = (dupEv) => {
      if (dupEv.target.result) {
        customErr = new Error('This day close was already saved.');
        tx.abort();
        return;
      }
      const now = new Date();
      saved = {
        id: makeId('close'),
        clientRequestId: reqId,
        shopId,
        lagosDate: lagosDate || getLagosDateString(now),
        summaryText,
        openIssuesCount,
        createdAt: now.toISOString(),
      };
      store.add(saved);
    };
  });
}


function clonePlain(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function restoreFifoConsumption(lotsPool, oldConsumed, unitsToRestore) {
  let left = unitsToRestore;
  const lotMap = new Map(lotsPool.map((l) => [l.id, { ...l }]));
  const nextConsumed = [];

  for (let i = oldConsumed.length - 1; i >= 0; i -= 1) {
    const entry = oldConsumed[i];
    const giveBack = Math.min(entry.units, left);
    left -= giveBack;
    if (giveBack > 0 && entry.lotId && lotMap.has(entry.lotId)) {
      const lot = lotMap.get(entry.lotId);
      const maxRoom = Math.max(0, lot.initialUnits - lot.remainingUnits);
      if (giveBack > maxRoom) {
        throw new Error('Cannot restore stock because the original inventory batch changed.');
      }
      lot.remainingUnits += giveBack;
    }
    const kept = entry.units - giveBack;
    if (kept > 0) {
      nextConsumed.unshift({ ...entry, units: kept });
    }
  }

  let costOfGoodsKobo = 0;
  let costComplete = true;
  for (const c of nextConsumed) {
    if (c.unitCostKobo === null || c.unitCostKobo === undefined) {
      costComplete = false;
    } else {
      costOfGoodsKobo += c.units * c.unitCostKobo;
    }
  }

  return {
    nextPool: Array.from(lotMap.values()),
    nextConsumed,
    costOfGoodsKobo: costComplete ? costOfGoodsKobo : null,
    costComplete,
  };
}

/**
 * Atomically correct a saved transaction (expense, sale, restock, damage, or debt_collection).
 * Preserves original snapshots, records an immutable correction entry, prevents negative stock
 * and invalid debt balances, and rejects duplicate requests or unsafe cross-transaction edits.
 */
export async function correctTransaction({
  shopId,
  targetType,
  targetId,
  patch,
  reason = '',
  lagosDate,
  clientRequestId,
}) {
  if (!shopId || !targetType || !targetId) {
    throw new Error('Select a record to correct.');
  }
  const reqId = clientRequestId || makeId('corrreq');
  const db = await openDb();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(
      [
        'products',
        'stockLots',
        'customers',
        'sales',
        'payments',
        'expenses',
        'damages',
        'corrections',
      ],
      'readwrite'
    );

    const productsStore = tx.objectStore('products');
    const lotsStore = tx.objectStore('stockLots');
    const customersStore = tx.objectStore('customers');
    const salesStore = tx.objectStore('sales');
    const paymentsStore = tx.objectStore('payments');
    const expensesStore = tx.objectStore('expenses');
    const damagesStore = tx.objectStore('damages');
    const correctionsStore = tx.objectStore('corrections');

    let result = null;
    let customErr = null;

    tx.oncomplete = () => {
      db.close();
      resolve(result);
    };
    tx.onerror = () => {
      db.close();
      reject(customErr || tx.error || new Error('Could not save correction. Your draft is kept.'));
    };
    tx.onabort = () => {
      db.close();
      reject(customErr || tx.error || new Error('Correction cancelled. Your draft is kept.'));
    };

    correctionsStore.index('by_request').get(reqId).onsuccess = (dupEv) => {
      if (dupEv.target.result) {
        customErr = new Error('This correction was already applied.');
        tx.abort();
        return;
      }

      const now = new Date();
      const nowIso = now.toISOString();
      const activeDate = lagosDate || getLagosDateString(now);
      const cleanReason = String(reason ?? '').trim();

      const recordCorrection = ({ targetLabel, beforeSnapshot, afterSnapshot, impactSummary }) => {
        const entry = {
          id: makeId('corr'),
          clientRequestId: reqId,
          shopId,
          targetType,
          targetId,
          targetLabel,
          reason: cleanReason || 'Mistake corrected',
          beforeSnapshot,
          afterSnapshot,
          impactSummary,
          lagosDate: activeDate,
          createdAt: nowIso,
        };
        correctionsStore.add(entry);
        return entry;
      };

      if (targetType === 'expense') {
        expensesStore.get(targetId).onsuccess = (ev) => {
          const exp = ev.target.result;
          if (!exp || exp.shopId !== shopId) {
            customErr = new Error('Expense record not found.');
            tx.abort();
            return;
          }
          const newTitle = String(patch.title ?? '').trim();
          const newAmount = patch.amountKobo;
          if (!newTitle) {
            customErr = new Error('Enter what the expense was for.');
            tx.abort();
            return;
          }
          if (!Number.isInteger(newAmount) || newAmount <= 0) {
            customErr = new Error('Expense amount must be greater than zero.');
            tx.abort();
            return;
          }
          if (newTitle === exp.title && newAmount === exp.amountKobo) {
            customErr = new Error('No changes made to this expense.');
            tx.abort();
            return;
          }

          const beforeSnapshot = { title: exp.title, amountKobo: exp.amountKobo };
          const afterSnapshot = { title: newTitle, amountKobo: newAmount };
          const orig = exp.originalSnapshot || clonePlain(beforeSnapshot);
          const diff = newAmount - exp.amountKobo;
          const impactSummary =
            diff < 0
              ? `Expense reduced by ${formatNaira(Math.abs(diff))}; recorded profit rises by ${formatNaira(Math.abs(diff))}.`
              : diff > 0
              ? `Expense increased by ${formatNaira(diff)}; recorded profit drops by ${formatNaira(diff)}.`
              : `Expense description updated to "${newTitle}".`;

          const corr = recordCorrection({
            targetLabel: `Expense: ${exp.title}`,
            beforeSnapshot,
            afterSnapshot,
            impactSummary,
          });
          expensesStore.put({
            ...exp,
            title: newTitle,
            amountKobo: newAmount,
            originalSnapshot: orig,
            correctedAt: nowIso,
            correctionCount: (exp.correctionCount || 0) + 1,
            lastCorrectionId: corr.id,
          });
          result = { correction: corr };
        };
        return;
      }

      if (targetType === 'debt_collection') {
        paymentsStore.get(targetId).onsuccess = (ev) => {
          const pay = ev.target.result;
          if (!pay || pay.shopId !== shopId || pay.kind !== 'debt_collection') {
            customErr = new Error('Debt payment record not found.');
            tx.abort();
            return;
          }
          const newAmount = patch.amountKobo;
          if (!Number.isInteger(newAmount) || newAmount <= 0) {
            customErr = new Error('Debt payment must be greater than zero.');
            tx.abort();
            return;
          }
          if (newAmount === pay.amountKobo) {
            customErr = new Error('No changes made to this payment.');
            tx.abort();
            return;
          }

          salesStore.get(pay.saleId).onsuccess = (sEv) => {
            const sale = sEv.target.result;
            if (!sale || sale.shopId !== shopId) {
              customErr = new Error('Linked sale record not found.');
              tx.abort();
              return;
            }
            const otherPaid = sale.paidKobo - pay.amountKobo;
            const maxAllowed = sale.totalKobo - otherPaid;
            if (newAmount > maxAllowed) {
              customErr = new Error(
                `Cannot set payment to ${formatNaira(newAmount)} because the remaining balance allows at most ${formatNaira(maxAllowed)}.`
              );
              tx.abort();
              return;
            }

            const newPaid = otherPaid + newAmount;
            const newDue = sale.totalKobo - newPaid;
            const beforeSnapshot = { amountKobo: pay.amountKobo, saleBalanceDueKobo: sale.balanceDueKobo };
            const afterSnapshot = { amountKobo: newAmount, saleBalanceDueKobo: newDue };
            const orig = pay.originalSnapshot || clonePlain({ amountKobo: pay.amountKobo });

            const corr = recordCorrection({
              targetLabel: `Debt payment: ${pay.customerAlias || 'Customer'}`,
              beforeSnapshot,
              afterSnapshot,
              impactSummary: `Receipt adjusted from ${formatNaira(pay.amountKobo)} to ${formatNaira(newAmount)}; debt balance is now ${formatNaira(newDue)}. Sales and profit remain unchanged.`,
            });

            paymentsStore.put({
              ...pay,
              amountKobo: newAmount,
              originalSnapshot: orig,
              correctedAt: nowIso,
              correctionCount: (pay.correctionCount || 0) + 1,
              lastCorrectionId: corr.id,
            });
            salesStore.put({
              ...sale,
              paidKobo: newPaid,
              balanceDueKobo: newDue,
            });
            result = { correction: corr };
          };
        };
        return;
      }

      if (targetType === 'restock') {
        lotsStore.get(targetId).onsuccess = (ev) => {
          const lot = ev.target.result;
          if (!lot || lot.shopId !== shopId || lot.source !== 'restock') {
            customErr = new Error('Stock addition record not found.');
            tx.abort();
            return;
          }
          const newUnits = patch.addedUnits;
          const newCost = patch.unitCostKobo;
          if (!Number.isInteger(newUnits) || newUnits < 1) {
            customErr = new Error('Added units must be a whole number of at least 1.');
            tx.abort();
            return;
          }
          if (newCost !== null && (!Number.isInteger(newCost) || newCost < 0)) {
            customErr = new Error('Unit cost cannot be negative.');
            tx.abort();
            return;
          }
          if (newUnits === lot.initialUnits && newCost === lot.unitCostKobo) {
            customErr = new Error('No changes made to this stock addition.');
            tx.abort();
            return;
          }

          const usedUnits = lot.initialUnits - lot.remainingUnits;
          if (newUnits < usedUnits) {
            customErr = new Error(
              `${usedUnits} unit(s) from this restock have already been sold or marked damaged. You cannot reduce added units below ${usedUnits} without correcting those transactions first.`
            );
            tx.abort();
            return;
          }
          if (usedUnits > 0 && newCost !== lot.unitCostKobo) {
            customErr = new Error(
              `${usedUnits} unit(s) from this restock were already used in sales or damage records. Changing its cost would affect those other transactions, so cost changes are blocked while used units exist.`
            );
            tx.abort();
            return;
          }

          productsStore.get(lot.productId).onsuccess = (pEv) => {
            const product = pEv.target.result;
            if (!product) {
              customErr = new Error('Product not found.');
              tx.abort();
              return;
            }
            const deltaStock = newUnits - lot.initialUnits;
            if (product.units + deltaStock < 0) {
              customErr = new Error('Cannot reduce this restock because it would make stock negative.');
              tx.abort();
              return;
            }

            const beforeSnapshot = {
              addedUnits: lot.initialUnits,
              unitCostKobo: lot.unitCostKobo,
              productUnits: product.units,
            };
            const afterSnapshot = {
              addedUnits: newUnits,
              unitCostKobo: newCost,
              productUnits: product.units + deltaStock,
            };
            const orig = lot.originalSnapshot || clonePlain({ addedUnits: lot.initialUnits, unitCostKobo: lot.unitCostKobo });

            const corr = recordCorrection({
              targetLabel: `Restock: ${lot.productName || product.name}`,
              beforeSnapshot,
              afterSnapshot,
              impactSummary: `Added units updated from ${lot.initialUnits} to ${newUnits}; stock is now ${product.units + deltaStock}.`,
            });

            lotsStore.put({
              ...lot,
              initialUnits: newUnits,
              remainingUnits: newUnits - usedUnits,
              unitCostKobo: newCost,
              originalSnapshot: orig,
              correctedAt: nowIso,
              correctionCount: (lot.correctionCount || 0) + 1,
              lastCorrectionId: corr.id,
            });
            productsStore.put({
              ...product,
              units: product.units + deltaStock,
              costKobo: newCost,
              updatedAt: nowIso,
            });
            result = { correction: corr };
          };
        };
        return;
      }

      if (targetType === 'damage') {
        damagesStore.get(targetId).onsuccess = (ev) => {
          const dmg = ev.target.result;
          if (!dmg || dmg.shopId !== shopId) {
            customErr = new Error('Damage record not found.');
            tx.abort();
            return;
          }
          const newQty = patch.quantity;
          const newNote = String(patch.note ?? '').trim() || 'Damaged stock';
          if (!Number.isInteger(newQty) || newQty < 1) {
            customErr = new Error('Damaged units must be a whole number of at least 1.');
            tx.abort();
            return;
          }
          if (newQty === dmg.quantity && newNote === dmg.note) {
            customErr = new Error('No changes made to this damage record.');
            tx.abort();
            return;
          }

          productsStore.get(dmg.productId).onsuccess = (pEv) => {
            const product = pEv.target.result;
            if (!product) {
              customErr = new Error('Product not found.');
              tx.abort();
              return;
            }
            const deltaQty = newQty - dmg.quantity;
            if (deltaQty > 0 && product.units < deltaQty) {
              customErr = new Error(
                `Cannot increase damaged units to ${newQty} because only ${product.units} more unit(s) remain in stock.`
              );
              tx.abort();
              return;
            }

            lotsStore.index('by_product').getAll(product.id).onsuccess = (lEv) => {
              const productLots = (lEv.target.result || []).filter((l) => l.shopId === shopId);
              let nextConsumed = dmg.lotsConsumed || [];
              let nextCostKobo = dmg.costKobo;
              let nextCostComplete = dmg.costComplete;
              let updatedLots = productLots;

              try {
                if (deltaQty < 0) {
                  const restored = restoreFifoConsumption(
                    productLots,
                    nextConsumed,
                    Math.abs(deltaQty)
                  );
                  updatedLots = restored.nextPool;
                  nextConsumed = restored.nextConsumed;
                  nextCostKobo = restored.costOfGoodsKobo;
                  nextCostComplete = restored.costComplete;
                } else if (deltaQty > 0) {
                  const extra = consumeFifoFromPool(productLots, deltaQty, product.costKobo);
                  updatedLots = extra.nextPool;
                  nextConsumed = [...nextConsumed, ...extra.consumed];
                  if (!dmg.costComplete || !extra.costComplete) {
                    nextCostKobo = null;
                    nextCostComplete = false;
                  } else {
                    nextCostKobo = (dmg.costKobo || 0) + extra.costOfGoodsKobo;
                    nextCostComplete = true;
                  }
                }
              } catch (err) {
                customErr = err;
                tx.abort();
                return;
              }

              updatedLots.forEach((l) => lotsStore.put(l));
              const newBookUnits = product.units - deltaQty;
              productsStore.put({ ...product, units: newBookUnits, updatedAt: nowIso });

              const beforeSnapshot = {
                quantity: dmg.quantity,
                costKobo: dmg.costKobo,
                note: dmg.note,
                productUnits: product.units,
              };
              const afterSnapshot = {
                quantity: newQty,
                costKobo: nextCostKobo,
                note: newNote,
                productUnits: newBookUnits,
              };
              const orig = dmg.originalSnapshot || clonePlain({ quantity: dmg.quantity, costKobo: dmg.costKobo, note: dmg.note });

              const corr = recordCorrection({
                targetLabel: `Damage: ${dmg.productName}`,
                beforeSnapshot,
                afterSnapshot,
                impactSummary: `Damaged units adjusted from ${dmg.quantity} to ${newQty}; stock is now ${newBookUnits}.`,
              });

              damagesStore.put({
                ...dmg,
                quantity: newQty,
                note: newNote,
                costKobo: nextCostKobo,
                costComplete: nextCostComplete,
                lotsConsumed: nextConsumed,
                originalSnapshot: orig,
                correctedAt: nowIso,
                correctionCount: (dmg.correctionCount || 0) + 1,
                lastCorrectionId: corr.id,
              });
              result = { correction: corr };
            };
          };
        };
        return;
      }

      if (targetType === 'sale') {
        salesStore.get(targetId).onsuccess = (ev) => {
          const sale = ev.target.result;
          if (!sale || sale.shopId !== shopId) {
            customErr = new Error('Sale record not found.');
            tx.abort();
            return;
          }

          const newQty = patch.quantity;
          const newPrice = patch.unitPriceKobo;
          const newInitialPaid = patch.initialPaidKobo;
          if (!Number.isInteger(newQty) || newQty < 1) {
            customErr = new Error('Sale quantity must be a whole number of at least 1.');
            tx.abort();
            return;
          }
          if (!Number.isInteger(newPrice) || newPrice < 0) {
            customErr = new Error('Unit price cannot be negative.');
            tx.abort();
            return;
          }
          if (!Number.isInteger(newInitialPaid) || newInitialPaid < 0) {
            customErr = new Error('Initial amount paid cannot be negative.');
            tx.abort();
            return;
          }

          const newTotal = newQty * newPrice;
          if (newInitialPaid > newTotal) {
            customErr = new Error('Amount paid cannot exceed the sale total.');
            tx.abort();
            return;
          }

          paymentsStore.index('by_sale').getAll(sale.id).onsuccess = (payEv) => {
            const salePayments = payEv.target.result || [];
            const initialPaymentRow = salePayments.find((p) => p.kind === 'sale_payment') || null;
            const laterCollections = salePayments.filter((p) => p.kind === 'debt_collection');
            const collectedLaterKobo = laterCollections.reduce((s, p) => s + p.amountKobo, 0);
            const oldInitialPaid = initialPaymentRow
              ? initialPaymentRow.amountKobo
              : Math.max(0, sale.paidKobo - collectedLaterKobo);

            if (newInitialPaid + collectedLaterKobo > newTotal) {
              customErr = new Error(
                `This sale already has ${formatNaira(collectedLaterKobo)} in later debt payments. Reducing the sale total or raising initial payment above ${formatNaira(newTotal - collectedLaterKobo)} would create a negative debt balance. Correct the debt payment first.`
              );
              tx.abort();
              return;
            }

            const newTotalPaid = newInitialPaid + collectedLaterKobo;
            const newDue = newTotal - newTotalPaid;
            const cleanAlias = String(patch.customerAlias ?? '').trim();
            if (newDue > 0 && !patch.customerId && !cleanAlias && !sale.customerId) {
              customErr = new Error('Enter a customer name or alias for the unpaid balance.');
              tx.abort();
              return;
            }

            if (
              newQty === sale.quantity &&
              newPrice === sale.unitPriceKobo &&
              newInitialPaid === oldInitialPaid &&
              (patch.customerId || sale.customerId || null) === (sale.customerId || null) &&
              (!cleanAlias || cleanAlias === sale.customerAlias)
            ) {
              customErr = new Error('No changes made to this sale.');
              tx.abort();
              return;
            }

            productsStore.get(sale.productId).onsuccess = (pEv) => {
              const product = pEv.target.result;
              if (!product) {
                customErr = new Error('Product not found.');
                tx.abort();
                return;
              }

              const deltaQty = newQty - sale.quantity;
              if (deltaQty > 0 && product.units < deltaQty) {
                customErr = new Error(
                  `Cannot increase sale to ${newQty} units because only ${product.units} more unit(s) remain in stock.`
                );
                tx.abort();
                return;
              }

              lotsStore.index('by_product').getAll(product.id).onsuccess = (lEv) => {
                const productLots = (lEv.target.result || []).filter((l) => l.shopId === shopId);
                customersStore.index('by_shop').getAll(shopId).onsuccess = (cEv) => {
                  const shopCustomers = cEv.target.result || [];

                  let nextConsumed =
                    sale.lotsConsumed ||
                    [{ lotId: null, units: sale.quantity, unitCostKobo: sale.unitCostKobo }];
                  let nextCogs = sale.costOfGoodsKobo;
                  let nextCostComplete = sale.costComplete;
                  let updatedLots = productLots;

                  try {
                    if (deltaQty < 0) {
                      const restored = restoreFifoConsumption(
                        productLots,
                        nextConsumed,
                        Math.abs(deltaQty)
                      );
                      updatedLots = restored.nextPool;
                      nextConsumed = restored.nextConsumed;
                      nextCogs = restored.costOfGoodsKobo;
                      nextCostComplete = restored.costComplete;
                    } else if (deltaQty > 0) {
                      const extra = consumeFifoFromPool(productLots, deltaQty, product.costKobo);
                      updatedLots = extra.nextPool;
                      nextConsumed = [...nextConsumed, ...extra.consumed];
                      if (!sale.costComplete || !extra.costComplete) {
                        nextCogs = null;
                        nextCostComplete = false;
                      } else {
                        nextCogs = (sale.costOfGoodsKobo || 0) + extra.costOfGoodsKobo;
                        nextCostComplete = true;
                      }
                    }
                  } catch (err) {
                    customErr = err;
                    tx.abort();
                    return;
                  }

                  let resolvedCustomer = null;
                  try {
                    if (patch.customerId || cleanAlias) {
                      resolvedCustomer = resolveCustomerInTx({
                        customersStore,
                        shopCustomers,
                        shopId,
                        customerId: patch.customerId || null,
                        cleanAlias,
                        nowIso,
                      });
                    } else if (sale.customerId) {
                      resolvedCustomer =
                        shopCustomers.find((c) => c.id === sale.customerId) || null;
                    }
                  } catch (err) {
                    customErr = err;
                    tx.abort();
                    return;
                  }

                  updatedLots.forEach((l) => lotsStore.put(l));
                  const newBookUnits = product.units - deltaQty;
                  productsStore.put({ ...product, units: newBookUnits, updatedAt: nowIso });

                  const customerId = resolvedCustomer ? resolvedCustomer.id : null;
                  const customerAlias = resolvedCustomer ? resolvedCustomer.alias : 'Walk-in';
                  const customerCode = resolvedCustomer ? resolvedCustomer.code : null;

                  if (initialPaymentRow) {
                    paymentsStore.put({
                      ...initialPaymentRow,
                      amountKobo: newInitialPaid,
                      customerId,
                      customerAlias,
                      customerCode,
                      correctedAt: nowIso,
                    });
                  } else if (newInitialPaid > 0) {
                    paymentsStore.add({
                      id: makeId('pay'),
                      clientRequestId: `corr_salepay_${reqId}`,
                      shopId,
                      saleId: sale.id,
                      customerId,
                      customerAlias,
                      customerCode,
                      amountKobo: newInitialPaid,
                      kind: 'sale_payment',
                      lagosDate: sale.lagosDate,
                      createdAt: nowIso,
                    });
                  }

                  const beforeSnapshot = {
                    quantity: sale.quantity,
                    unitPriceKobo: sale.unitPriceKobo,
                    totalKobo: sale.totalKobo,
                    initialPaidKobo: oldInitialPaid,
                    balanceDueKobo: sale.balanceDueKobo,
                    productUnits: product.units,
                  };
                  const afterSnapshot = {
                    quantity: newQty,
                    unitPriceKobo: newPrice,
                    totalKobo: newTotal,
                    initialPaidKobo: newInitialPaid,
                    balanceDueKobo: newDue,
                    productUnits: newBookUnits,
                  };
                  const orig =
                    sale.originalSnapshot ||
                    clonePlain({
                      quantity: sale.quantity,
                      unitPriceKobo: sale.unitPriceKobo,
                      totalKobo: sale.totalKobo,
                      paidKobo: sale.paidKobo,
                      balanceDueKobo: sale.balanceDueKobo,
                    });

                  const corr = recordCorrection({
                    targetLabel: `Sale: ${sale.productName}`,
                    beforeSnapshot,
                    afterSnapshot,
                    impactSummary: `Sale updated from ${sale.quantity} to ${newQty} unit(s) (${formatNaira(sale.totalKobo)} → ${formatNaira(newTotal)}); stock is now ${newBookUnits}, debt ${formatNaira(newDue)}.`,
                  });

                  salesStore.put({
                    ...sale,
                    quantity: newQty,
                    unitPriceKobo: newPrice,
                    unitCostKobo:
                      nextCostComplete && newQty > 0
                        ? Math.round(nextCogs / newQty)
                        : null,
                    costOfGoodsKobo: nextCogs,
                    costComplete: nextCostComplete,
                    lotsConsumed: nextConsumed,
                    totalKobo: newTotal,
                    paidKobo: newTotalPaid,
                    balanceDueKobo: newDue,
                    customerId,
                    customerAlias,
                    customerCode,
                    originalSnapshot: orig,
                    correctedAt: nowIso,
                    correctionCount: (sale.correctionCount || 0) + 1,
                    lastCorrectionId: corr.id,
                  });
                  result = { correction: corr };
                };
              };
            };
          };
        };
        return;
      }

      customErr = new Error(`Unsupported correction type: ${targetType}`);
      tx.abort();
    };
  });
}
