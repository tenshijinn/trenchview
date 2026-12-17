```text
              .....                                          ..:::.
          .:::.....:::::.          .:::::::.            .::::.....:##:
         ##.....        ..::::::.####::::...:::  ..::::.    ....:::####
        ####:###::::::.    ..:::..      .:####:::..     ..:::###########
        ###############::::................ .:#     ...:###############:
         #############|###################:::...:::::#|################
          ############|##########:. :#.   .:##########|###############.
          #::::######\|/#####:   .:#::::::. :#######\|/#######::..:#
         ##:::.:##----*----. .::.         .:: .##----*----###:...:##
         #:###...####/|\#: .::.  ..........   :: .###/|\###:.  .:####
         ####.  .:####|..::...::#:::#::::::::..:. :.:#|###:.  ..:##:###
        ###:    .::##: ::...###:##########:###:.:: :. .::. ...:## :#:#:
       ##:.........:: #:::::##################:::::.#..  ....:##..:####.
      :#####:::::::#::##############################:#::::::###:::#####:
 _____##################################################################_______
                     \##/\##/\##/\##/\##/\##/\##/\##/
                      \/  \/  \/  \/  \/  \/  \/  \/
```

# TrenchView

TrenchView is a relative-strength charting platform for crypto, tokenized stocks, and commodity pairs.

Most charts only compare tokens against USD, SOL, or ETH. TrenchView lets you chart any token directly against another token (Token A vs. Token B) or any liquidity pool against another pool (Pool A vs. Pool B). This helps traders spot capital rotation before it shows up on standard charts.

- **Live Application:** [https://trenchview.app](https://trenchview.app)
- **Live App Interface:** [https://trenchview.app/app](https://trenchview.app/app)

---

## 🦖 Tyranno Trenches Mode (Dec 1, 2026+ Showcase)

**Tyranno Trenches** is an advanced pro mode built for on-chain traders who need deeper liquidity pool analysis, smart wallet tracking, and catalyst detection.

### How Tyranno Mode is Different
- **Direct Head-to-Head Ratio Charts:** Most charting tools only let you look at one token priced in USD. Most DEX screeners only let you view one liquidity pool at a time. Tyranno Trenches charts **Token A vs. Token B** or **Pool A vs. Pool B** directly as full candlestick (OHLCV) charts. You can apply technical indicators, test strategies, and use trailing stoploss settings directly on the ratio.
- **In-Chart Wallet Tracking (No Extra Tabs):** Instead of opening a block explorer or separate portfolio app, Tyranno checks if smart money wallets hold the coins on your chart. Labels appear directly inside the chart window (for example: `"SOL held by Cented +8 more"`).
- **Timeline News Events:** Instead of searching news feeds, relevant news articles appear as small circles on the bottom of the chart at the exact date and time the news happened.
- **One-Click In-Chart Execution:** When you spot a setup, you can swap tokens immediately without leaving the screen using Solana Blinks, Jupiter routing, or Raydium DEX pools.

---

### CoinGecko API Integration
Tyranno Trenches integrates CoinGecko's advanced endpoints to power its on-chain data and market history:

| Feature | CoinGecko API Endpoint | How It Works in Tyranno Mode |
| :--- | :--- | :--- |
| **On-Chain LP Ratio Charts** | `/onchain/networks/{network}/pools/{address}/ohlcv` | Fetches real-time DEX pool candle data across networks (Raydium, Uniswap, Orca) to chart relative pool strength. Automatically loads top trending pools on mode switch. |
| **Smart Wallet Tracking** | `/onchain/wallets/{address}/balances` | Scans live token balances of tracked Solana wallets to show who holds the tokens you are currently charting. |
| **News Catalyst Circles** | `/news` (filtered by `coin_id`) | Places clickable event icons on the chart's time axis matching exact candle timestamps. |
| **Deep Historical Lookback** | Analyst Tier Deep History (`/coins/{id}/market_chart`) | Unlocks deep historical ranges (1M, 3M, 6M, 1Y, 2Y, Max) so traders can backtest ratios over multiple years. |

---

### Superteam & Solana Ecosystem Integration
Tyranno Trenches includes native Solana tooling designed for high-speed discovery and execution:

* **Solana Smart Money Tracking:**
  * **Dedicated Tracking Tab:** A side-dock panel pre-loaded with 10 prominent Solana wallets (Ansem, Cupsey, Cented, Theo, and others). Users can also track their own custom Solana addresses.
  * **Interactive Chart Badges:** Clean badges at the bottom-left (Token A) and bottom-right (Token B). Clicking or hovering expands the badge to reveal all tracked holders and their balances.
* **Solana DeFi Execution:**
  * **Solana Blinks:** Direct swap execution using Dialect action URLs (`actions.json`).
  * **Jupiter & Raydium Routing:** The built-in swap card quotes live rates and execution routes.
  * **Solana Pay:** Crypto payment integration for TrenchView membership subscriptions.

---

### Interface Polish & Motion
- **Tyranno Visual Identity:** Turning on Tyranno Trenches triggers an eye-laser flare animation across the chart, a light streak along the button border, and switches the background watermark to the Tyranno dinosaur.
- **Tokens vs. LPs Switch:** Instant toggle between single-token ratios and DEX pool-price ratios.
- **Animated Event Nodes:** News circles pop up sequentially from the bottom of the chart after candle data loads.
- **Adaptive Mobile Layout:** Uses a phone-friendly 5-tile dock with floating bottom sheets, keeping the full chart visible.

---

### Quick Verification Guide (60-Second Walkthrough)
1. Open [https://trenchview.app/app](https://trenchview.app/app).
2. Click the **Tyranno Trenches** button in the top toolbar to activate the mode and trigger the laser animation.
3. Select any Solana pair (e.g. `$SOL` vs `$USDC`) to view the **"Held by"** wallet badges and the **News circles** along the bottom.
4. Click the **Tracking** tab in the right dock to review or edit the tracked wallet list.
5. Click **LPs** at the top left to switch into pool-to-pool ratio charting with trending pairs.

### Reviewer Access
Some features need a member account. Reviewers receive a member login with the submission, so no payment is needed. On the live app, choose **Sign in → Use a password instead** and enter the supplied reviewer credentials. Other users can choose **Continue with Google** or **Email me a sign-in link**. Member features update after sign-in without refreshing the page.

---

## Development

You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

Private keys (CoinGecko, payments, Telegram and others) are not in this repository. They are stored as server secrets.

This project was built with [Lovable](https://lovable.dev).

---

## Licensing

TrenchView is a product of Arubaito Labs Ltd. Its original source code is source-available under [BUSL-1.1](LICENSE), not open source before the applicable change date. Version 1.0 changes to GPL-3.0-only on 14 December 2028, subject to the terms in LICENSE. Non-production copying, modification, redistribution and evaluation are permitted under BUSL; production use, including internal production and hosted services, requires separate authorisation before conversion. Each release has its own licence and change date. Previously granted rights are not reset by newer releases.

See [commercial licensing](COMMERCIAL.md), [AI reuse guidance](AGENTS.md), and [copyright](COPYRIGHT). Third-party software, data and services remain subject to their own terms. The controlling licence and applicable law prevail over these summaries.
