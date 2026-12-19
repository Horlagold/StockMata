# StockMata — Offline Stock and Sales Tracker

[Open the live demo](https://damp-silence-0715.veiledvcc.workers.dev/) · [See Android screenshots and testing notes (PDF)](./TESTING.pdf)

**The records say 12 bottles. The seller counts 9. What happened to the other three?**

While teaching small business owners about record-keeping, I saw how easily a sale could go unrecorded on a busy day. I built StockMata to help sellers work backwards from what is on the shelf.

With **Check My Business**, the seller can explain a shortage one item at a time. Two bottles might have been sold and one broken. A bottle taken for personal use reduces stock without recording a sale. If the seller is unsure, the app keeps those units on the books and flags them for a recount.

## Try the three-bottle example

Open the demo online and wait for **Offline ready**. A new browser starts with an empty shop. Use sample data.

1. Choose **New test shop** and name it Demo. Tap **Add product** and enter Perfume, 20 units, ₦3,000 cost and ₦5,000 selling price per bottle.
2. **Record sale** of 8 bottles, paid in full. There should be 12 left.
3. Open **Check My Business**, choose Perfume and enter a shelf count of **9**. Assign **2** to Forgotten Sale and **1** to Damaged Goods.
4. Use today’s date and ₦5,000 per bottle. Enter **₦6,000 paid in total** for Customer A. Preview the correction and read **What this means for your business**.
5. Confirm once. Record a ₦2,000 delivery expense. Then open **Debts** and collect Customer A’s ₦4,000 balance.

| Checkpoint | Bottles left | Sales | Received | Owed | Profit |
|---|---:|---:|---:|---:|---:|
| First 8 bottles sold | 12 | ₦40,000 | ₦40,000 | ₦0 | ₦16,000 |
| After the shelf check | 9 | ₦50,000 | ₦46,000 | ₦4,000 | ₦17,000 |
| After delivery | 9 | ₦50,000 | ₦46,000 | ₦4,000 | ₦15,000 |
| After collecting the balance | 9 | ₦50,000 | ₦50,000 | ₦0 | ₦15,000 |

**Why did profit rise by only ₦1,000 at the shelf check?** The two sales earned ₦4,000 after product costs. The broken bottle cost ₦3,000. Collecting the balance later changes receipts and debt because the sale has already been counted.

## How I directed and tested the AI

I built this individual project during the Kwara AI Summit 2.0 Hackathon, 18–19 December 2026. I used Google Antigravity with Gemini 4 Hydrogen High for implementation and browser testing. ChatGPT helped me plan tests, review results, troubleshoot and prepare documentation. The app uses local calculations and rules to explain figures offline.

| Stage | What I asked for | What I checked or decided |
|---|---|---|
| 1. Sales | Save sales and keep test shops separate. | I sold two bottles from 20 and checked for 18 left and ₦10,000 received. |
| 2. Debt | Separate money received from sales. | I collected ₦4,000 and verified that profit stayed at ₦4,000 in a separate test shop. |
| 3. Stock checks | Preview a correction before saving. | I struggled to explain the ₦1,000 increase, so I asked for a plain-English breakdown. I also requested correction history and verified an ₦18,000 adjustment after changing a rider expense from ₦20,000 to ₦2,000. |
| 4. Verification | Check unsafe entries and protect existing records. | The agent reported that duplicate taps saved once, excess payments and overselling were blocked, and an outdated shelf count was rejected after a sale in another tab. |

**My Android test used a separate shop.** In Airplane Mode I recorded a sale of four bottles for ₦20,000 and checked ₦8,000 profit. The phone showed 13 bottles left from 20 after two earlier sales, one bottle for personal use and four sold that day. [View the test evidence](./TESTING.pdf).

## Run locally

Download and extract the repository. In the folder containing `index.html`, run the following command if Python 3 is available.

```sh
python -m http.server 4173 --bind 127.0.0.1
```

Open http://127.0.0.1:4173/ in Chrome or Edge. Keep the `assets` folder beside `index.html`. Use localhost or HTTPS for the service worker. No build step or API key is required.

## Technology and limits

The app uses HTML, CSS, JavaScript, IndexedDB and a service worker. GitHub hosts the code and Cloudflare Workers serves the demo. The build reports identified no third-party open-source libraries or borrowed code. Python’s standard HTTP server is an optional preview tool.

Records stay in one browser profile on one device. Clearing site data or losing the device can erase them. The prototype has no backup, restore or cloud sync. My next priorities are testing with traders during a busy day and adding backup and restore.
