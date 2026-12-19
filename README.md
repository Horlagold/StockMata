# StockMata

StockMata helps small sellers track stock, sales, expenses and debts offline and explain why the number of items on the shelf differs from their records.

[Open the live demo](https://damp-silence-0715.veiledvcc.workers.dev/)

Individual project for the Kwara AI Summit 2.0 Hackathon, December 2026.

## Try it

1. Open the demo in Chrome or Edge while connected. Wait for **Offline ready**. Use fictional data.
2. Create a new test shop. Add 20 bottles of Perfume at ₦3,000 cost and ₦5,000 selling price per bottle.
3. Sell 8 bottles paid in full. The app should show 12 left and ₦16,000 profit.
4. Open **Check My Business** and enter a shelf count of 9. Record 2 forgotten sales at ₦5,000 each, with ₦6,000 paid by Customer A in total. Mark 1 bottle damaged.
5. Review the explanation before saving. The two sales add ₦4,000 profit. The damaged bottle costs ₦3,000, leaving a ₦1,000 increase.
6. Save once and record a ₦2,000 delivery expense. Expect 9 bottles, ₦50,000 sales, ₦46,000 received, ₦4,000 owed and ₦15,000 profit.
7. Collect ₦4,000 through **Debts**. Receipts rise to ₦50,000 and debt falls to zero. Profit remains ₦15,000.

## Run locally

Download the repository. In the directory containing index.html, run the following command if Python 3 is available.

```sh
python -m http.server 4173 --bind 127.0.0.1
```

Open http://127.0.0.1:4173/ in a modern browser. Keep the assets folder alongside index.html. No build step or API key is required. Use localhost or HTTPS for service worker support.

## How I directed and checked the AI

I used Google Antigravity with Gemini 4 Hydrogen High to plan the stages, build the app and run browser checks. I used ChatGPT to help prepare instructions, review results, troubleshoot and draft documentation. I tested each stage using separate sample shops.

- I checked that selling two bottles from 20 left 18 and recorded ₦10,000 received.
- I checked that collecting a ₦4,000 balance increased receipts without increasing sales or profit.
- I found the ₦1,000 profit increase hard to understand. I asked the agent to explain the sales margin and damage cost in plain English before saving.
- I asked for a way to correct typing mistakes. I corrected a rider expense from ₦20,000 to ₦2,000 and checked the ₦18,000 adjustment in Reports. The agent also found and fixed a bug that hid correction history on days with no sales.

## Technology and open-source code

The app uses HTML, CSS, JavaScript, IndexedDB and a service worker. Cloudflare Workers serves the static files. No third-party open-source libraries or borrowed code were identified in the build reports. Python's standard HTTP server is an optional local preview tool.

## Storage and testing limits

Records stay in the current browser profile on this device. There is no cloud sync or backup and restore feature. Clearing site data can erase records. Use sample data only.

The agent tested a 360 × 720 browser view, duplicate saves, overselling, excess payments and conflicting edits in two tabs. The deployed app opened on Android and displayed Offline ready. To verify offline persistence, disable mobile data and Wi-Fi, close and reopen the app, save a sale and reopen it again while disconnected. Check that the sale and stock count remain.
