import { Link } from "@tanstack/react-router";
import { BrandLogo } from "@/components/BrandLogo";
import demo from "@/assets/trenchview-story-demo.mp4.asset.json";
import media0poster from "@/assets/story-00-poster.jpg.asset.json";
import media1src from "@/assets/story-01-src.jpg.asset.json";
import media2src from "@/assets/story-02-src.jpg.asset.json";
import media3src from "@/assets/story-03-src.jpg.asset.json";
import media4src from "@/assets/story-04-src.mp4.asset.json";
import media5src from "@/assets/story-05-src.jpg.asset.json";
import media6src from "@/assets/story-06-src.jpg.asset.json";
import media7src from "@/assets/story-07-src.jpg.asset.json";
import media8src from "@/assets/story-08-src.jpg.asset.json";
import media9src from "@/assets/story-09-src.jpg.asset.json";
import media10src from "@/assets/story-10-src.jpg.asset.json";
import media11src from "@/assets/story-11-src.jpg.asset.json";
import media12src from "@/assets/story-12-src.jpg.asset.json";
import media13src from "@/assets/story-13-src.jpg.asset.json";

// The owner’s supplied editorial markup; media is externalized without changing the article.
export function BuildStory() {
  return (
    <div className="tv-build-story">
      <nav>
        <Link className="brand" to="/">
          <BrandLogo imageClassName="h-[30px] w-auto object-contain" />
        </Link>
        <Link className="cta" to="/app">
          {"Open the app →"}
        </Link>
      </nav>
      <header>
        <div className="kicker">{"Build story · CoinGecko × Superteam Long Tail hackathon"}</div>
        <h1>
          {"I built TradingView "}
          <em>{"for the trenches."}</em>
        </h1>
        <p className="dek">
          {
            "How I chart 400 million token pairs with the CoinGecko API, why I dropped Binance and CoinMarketCap, and the mode I built just for this hackathon."
          }
        </p>
        <div className="byline">
          <span>
            {"By "}
            <b>{"Wayne Anthony"}</b>
            {", founder of Arubaito Labs"}
          </span>
          <span>{"·"}</span>
          <span>{"22 Dec 2026"}</span>
          <span>{"·"}</span>
          <span>{"9 min read"}</span>
        </div>
      </header>
      <div className="video">
        <video
          controls
          preload="none"
          playsInline
          poster={media0poster.url}
          aria-label="TrenchView demo video"
          width="1280"
          height="720"
        >
          <source src={demo.url} type="video/mp4" />
        </video>
        <div className="cap">{"The 2-minute version, if you'd rather watch than read."}</div>
      </div>
      <main>
        <div className="tldr">
          <div className="label">{"TL;DR"}</div>
          <ul>
            <li>
              <strong>{"TrenchView"}</strong>
              {
                " charts any token priced in any other token (A/B ratio charts), so you can see which one is stronger and when to rotate."
              }
            </li>
            <li>
              {"I moved my data layer to the "}
              <strong>{"CoinGecko API"}</strong>
              {
                " because one API gave me crypto, stocks, commodities and RWAs: about 20,000 assets, which is 400 million possible pairs."
              }
            </li>
            <li>
              {"For the Long Tail hackathon I built "}
              <strong>{"Tyranno Trenches mode"}</strong>
              {
                ": live DEX pools charted against each other, with pool stats, up to 2 years of history, and backtesting."
              }
            </li>
            <li>
              {"You can trade from the chart with "}
              <strong>{"Drag-n-Swap"}</strong>
              {" (Solana Blinks), and AI agents can use it all through the "}
              <strong>{"TrenchView MCP"}</strong>
              {"."}
            </li>
          </ul>
        </div>
        <h2>
          <span className="num">{"01 —"}</span>
          {"The problem: everything is priced in "}
          <em>{"dollars."}</em>
        </h2>
        <p>
          {
            "I trade, and for a long time my biggest problem was rotation. A token would top out against USD, and I never knew where to move next. When Bitcoin dumps, everything dumps, so watching the USD chart of every token just shows you the same red candle twenty times."
          }
        </p>
        <p>
          {"Then I noticed something. If you stop pricing tokens in dollars and price them in "}
          <em>{"each other"}</em>
          {
            ", a different picture appears. Tokens against tokens have their own rallies, even when the whole market is red."
          }
        </p>
        <figure>
          <img
            src={media1src.url}
            alt="TrenchView ratio chart of PEPE priced in ONDO, rising over 30 days"
            width="1568"
            height="622"
            loading="lazy"
          />
          <figcaption>
            {
              "PEPE priced in ONDO. When I checked on 20 December, PEPE was up 71% against ONDO over 30 days, while both were bleeding against USD."
            }
          </figcaption>
        </figure>
        <p>
          {
            "Whatever tokens do against USD, there's always something pumping against something else. That's the trade I wanted to find."
          }
        </p>
        <h2>
          <span className="num">{"02 —"}</span>
          {"Why I stopped "}
          <em>{"renting"}</em>
          {" my charts."}
        </h2>
        <p>
          {
            "My first try was TradingView. You can build ratio charts there, but only for pairs it already lists, it gets fiddly fast, and the plan I needed cost "
          }
          <strong>{"$69.95 a month"}</strong>
          {
            ". After paying that for a while, I decided to build my own private app, just for my own trading. Nobody knew it existed."
          }
        </p>
        <div className="pull">
          {
            "The app was never meant to be a product. It was meant to answer one question: what is strong right now, against what?"
          }
        </div>
        <h2>
          <span className="num">{"03 —"}</span>
          {"Why I went "}
          <em>{"full CoinGecko."}</em>
        </h2>
        <p>
          {
            "The first version of my app pulled prices from the Binance and CoinMarketCap APIs. In the back end, I dropped both and moved everything to the CoinGecko API."
          }
        </p>
        <p>
          <strong>{"Binance"}</strong>
          {
            " only tells you what happens on Binance. It can't see DEXs, or what's happening onchain in general, and that's exactly where the long tail lives. The October 10th crash also worried me. During the biggest liquidation day in crypto history, traders reported Binance's API failing, and USDe briefly traded at $0.65 on Binance's own order book while it held $1 onchain, which set off even more liquidations. Building my whole data layer on one exchange's feed felt too centralised."
          }
        </p>
        <p>
          <strong>{"CoinMarketCap"}</strong>
          {
            " is good, but it didn't pack everything I wanted into one API. CoinGecko did: centralised and onchain prices, DEX pools through GeckoTerminal, tokenized stocks, and "
          }
          <strong>{"crypto news"}</strong>
          {"."}
        </p>
        <p>
          {
            "News matters more than people think. Some traders build their whole strategy around it. In TrenchView, when the chart moves and a news icon flashes under that exact candle, you can decide on the spot whether it's just FUD or the end of the world, like the recent quantum scare."
          }
        </p>
        <figure>
          <img
            src={media2src.url}
            alt="TrenchView chart with a news story pinned to the candle it happened on"
            width="1174"
            height="662"
            loading="lazy"
          />
          <figcaption>
            {"News pinned to the candle it happened on, from CoinGecko's news endpoint."}
          </figcaption>
        </figure>
        <p>
          {
            "The biggest win was coverage. With the Analyst plan that CoinGecko lent me for the hackathon, TrenchView now covers about "
          }
          <strong>{"20,000 assets"}</strong>
          {
            ": crypto, but also tokenized stocks, commodities and real-world assets. That matters, because some of the best rotations are exotic: a meme coin against a stock, or a stock against gold."
          }
        </p>
        <figure className="narrow">
          <img
            src={media3src.url}
            alt="TrenchView token picker searching TSLA, showing tokenized stock listings"
            width="1038"
            height="818"
            loading="lazy"
          />
          <figcaption>
            {'One picker, one API: searching "TSLA" brings up tokenized stocks next to crypto.'}
          </figcaption>
        </figure>
        <div className="stats">
          <div className="stat">
            <div className="big">{"20,000"}</div>
            <div className="lbl">{"assets: crypto, stocks, commodities, RWAs"}</div>
          </div>
          <div className="stat">
            <div className="big">{"400M"}</div>
            <div className="lbl">{"possible pairs (20k × 20k)"}</div>
          </div>
          <div className="stat story-accent-stat">
            <div className="big">{"2 yrs"}</div>
            <div className="lbl">{"of history on the Analyst plan"}</div>
          </div>
        </div>
        <h3>{"How ratio charts work (for builders)"}</h3>
        <p>
          {
            "A ratio chart is simple in principle: take token A's price history and token B's price history, line them up on the same timestamps, and divide A by B. The line goes up when A is beating B."
          }
        </p>
        <p>
          {
            "The hard part is scale. 20,000 assets means 400 million possible pairs, so you can't store them all. TrenchView builds each pair on demand from the two USD histories, then runs indicators and backtests on the result as if it were any normal chart."
          }
        </p>
        <h3>{"The CoinGecko endpoints behind it"}</h3>
        <table>
          <tbody>
            <tr>
              <th>{"Endpoint"}</th>
              <th>{"What TrenchView uses it for"}</th>
            </tr>
            <tr>
              <td>
                {"/coins/markets"}
                <br />
                {"/coins/{id}"}
              </td>
              <td>{"Token discovery, and resolving the same asset's contracts across chains"}</td>
            </tr>
            <tr>
              <td>{"/coins/{id}/market_chart"}</td>
              <td>{"Deep, multi-year price histories for every ratio chart"}</td>
            </tr>
            <tr>
              <td>{"/onchain/networks/trending_pools"}</td>
              <td>{"The live DEX pool list in Tyranno mode"}</td>
            </tr>
            <tr>
              <td>{"/pools/{address}/ohlcv/{timeframe}"}</td>
              <td>{"Candles for each liquidity pool (GeckoTerminal onchain data)"}</td>
            </tr>
            <tr>
              <td>{"/news"}</td>
              <td>{"Headlines pinned to the candle they happened on"}</td>
            </tr>
          </tbody>
        </table>
        <p>
          {
            "To stay well inside the rate limits and keep charts loading instantly, every request goes through in-flight deduplication in memory first, so two users asking for the same chart trigger one call. The result is then saved to a Postgres cache under source-qualified keys like "
          }
          <code>{"feed-v2:<source>:<window>"}</code>
          {", with tiered TTLs: 5 minutes for trending pools, up to 24 hours for daily closes."}
        </p>
        <h3>{"The hardest bug: timestamps that don't line up"}</h3>
        <p>
          {
            "The hardest problem was lining up timestamps when building A/B ratio candles between an illiquid long-tail token and a major asset. CoinGecko drops periods with zero volume, and different coins get downsampled to different timeframes. So dividing the raw series gave me phantom spikes and broke the indicator math."
          }
        </p>
        <p>
          {
            "I fixed it with an alignment engine. It reconciles the two time series onto the same UTC intervals and carries forward aligned USD closes without lookahead bias. That means trailing stops and backtests run on exactly the same historical timestamps for both sides of the pair."
          }
        </p>
        <h2>
          <span className="num">{"04 —"}</span>
          {"Tyranno Trenches: built "}
          <em>{"for this hackathon."}</em>
        </h2>
        <p>
          {
            "When I found the Superteam × CoinGecko Long Tail hackathon, I didn't just enter the app I already had. I built something new for it: "
          }
          <strong>{"Tyranno Trenches mode"}</strong>
          {'. You switch it on with the little dino toggle next to "Connect AI".'}
        </p>
        <figure>
          <video
            src={media4src.url}
            muted
            playsInline
            style={{
              width: "100%",
              display: "block",
              borderRadius: "14px",
              border: "1px solid var(--border)",
            }}
            controls
            preload="none"
            aria-label="Tyranno Trenches animation"
          ></video>
          <figcaption>
            {
              "Flip the dino switch and the T-rex fires up, laser eyes and all, before switching the app onto the full CoinGecko API."
            }
          </figcaption>
        </figure>
        <h3>{"Pool against pool"}</h3>
        <p>
          {"Normal mode charts tokens against tokens. Tyranno mode also lets you chart "}
          <strong>{"live DEX liquidity pools against each other"}</strong>
          {
            ", on any network. You can sort the pool list by trending, volume, TVL or fee APR, and search by pair, token or pool address."
          }
        </p>
        <figure className="narrow">
          <img
            src={media5src.url}
            alt="Pool picker listing live DEX pools with 24h volume, fee APR and TVL"
            width="1042"
            height="836"
            loading="lazy"
          />
          <figcaption>
            {"The pool picker: live DEX pools across networks, with 24h volume, fee APR and TVL."}
          </figcaption>
        </figure>
        <figure>
          <img
            src={media6src.url}
            alt="Bonk/SOL Orca pool charted against WIF/SOL Raydium pool, with EMA and Supertrend indicators"
            width="1568"
            height="675"
            loading="lazy"
          />
          <figcaption>
            {"Bonk's Orca pool against WIF's Raydium pool, with EMA 21/55 and Supertrend on top."}
          </figcaption>
        </figure>
        <p>
          {"Every pool shows its "}
          <strong>{"volume to TVL, fee APR, volatility and range"}</strong>
          {
            " right in the header. So you're not just comparing prices, you're comparing how alive each pool is."
          }
        </p>
        <figure>
          <img
            src={media7src.url}
            alt="Header stats for two pools: Vol/TVL, fee APR, volatility, range"
            width="1484"
            height="172"
            loading="lazy"
          />
        </figure>
        <h3>{"Two years of history, and a backtest"}</h3>
        <p>
          {"The Analyst plan gives you up to "}
          <strong>{"2 years of history"}</strong>
          {", so you can zoom out far enough to see whole cycles, not just last week."}
        </p>
        <figure>
          <img
            src={media8src.url}
            alt="Two years of a token ratio chart in Tyranno mode"
            width="1568"
            height="673"
            loading="lazy"
          />
          <figcaption>
            {"Two years of META priced in FRAX, straight from the CoinGecko API."}
          </figcaption>
        </figure>
        <p>
          {
            "Then you can run your indicators on any pair, pool or token, and backtest them. One thing I care about: TrenchView doesn't give buy or sell signals. You pick the indicators and test the strategy yourself. The backtest even "
          }
          <strong>{"ranks which indicator combo worked best"}</strong>
          {" on that pair."}
        </p>
        <figure>
          <img
            src={media9src.url}
            alt="Backtest results: strategy return +2.11% against buy and hold −36.24%"
            width="1568"
            height="301"
            loading="lazy"
          />
          <figcaption>
            {
              "Bonk/SOL vs WIF/SOL over the available history: EMA 21/55 + Supertrend returned +2.11%, while buy and hold lost 36.24%."
            }
          </figcaption>
        </figure>
        <figure>
          <img
            src={media10src.url}
            alt="Rank Combos table comparing indicator combinations"
            width="1010"
            height="118"
            loading="lazy"
          />
          <figcaption>{"Rank Combos: the same pair, three indicator combos, ranked."}</figcaption>
        </figure>
        <h2>
          <span className="num">{"05 —"}</span>
          {"From chart to trade, and the "}
          <em>{"onchain"}</em>
          {" side."}
        </h2>
        <p>
          {
            "TrenchView is a charting platform, not an exchange. It never holds your funds. Think of DEXs as its brokers. With "
          }
          <strong>{"Drag-n-Swap"}</strong>
          {
            ", you drag a token on the chart and you're sent to sign the swap on a DEX like Jupiter or Raydium, or through a "
          }
          <strong>{"Solana Blink"}</strong>
          {". You don't connect a wallet to TrenchView at all."}
        </p>
        <figure className="narrow">
          <img
            src={media11src.url}
            alt="TrenchView swap card showing Solana Blink with the best rate"
            width="956"
            height="1082"
            loading="lazy"
          />
          <figcaption>
            {"The swap card shows each route's fees side by side, like broker routing."}
          </figcaption>
        </figure>
        <p>
          {
            "There's more onchain data too. TrenchView pins token news to the candle it happened on, and tracks Solana wallets, so you can see which wallets you follow hold the token you're charting."
          }
        </p>
        <figure className="tall">
          <img
            src={media12src.url}
            alt="Holder tracking panel showing which tracked wallets hold the charted token"
            width="678"
            height="1386"
            loading="lazy"
          />
          <figcaption>
            {"Wallet tracking: which of your tracked wallets hold this token."}
          </figcaption>
        </figure>
        <h2>
          <span className="num">{"06 —"}</span>
          {"Built for "}
          <em>{"agents"}</em>
          {" too."}
        </h2>
        <p>
          {"Anything you can look up in TrenchView, an AI agent can look up through the "}
          <strong>{"TrenchView MCP"}</strong>
          {". Connect Claude, ChatGPT, Hermes or any other agent to "}
          <code>{"https://trenchview.app/mcp"}</code>
          {
            ", and you can ask for the day's top gainers, compare two tokens, run a backtest, or set alerts, right from the chat."
          }
        </p>
        <figure className="narrow">
          <img
            src={media13src.url}
            alt="Connect AI panel: bring TrenchView into your AI assistant"
            width="1008"
            height="1188"
            loading="lazy"
          />
          <figcaption>
            {"The Connect AI panel: three steps to plug TrenchView into Claude, ChatGPT or Hermes."}
          </figcaption>
        </figure>
        <p>
          <strong>{"What's next:"}</strong>
          {" my next mission is to get our own AI agent, "}
          <a href="https://rei.chat">{"Rei"}</a>
          {
            ", to build up a community rewards wallet by trading with zero human intervention. She'll read the market with the TrenchView MCP and trade with the "
          }
          <strong>{"Jupiter MCP"}</strong>
          {", so we're testing native DEX tools mixed with TrenchView tools in one agent."}
        </p>
        <p>
          {
            "That's something I always wished TradingView could do. To act on a TradingView alert automatically, you need a middleman bot platform like "
          }
          <strong>{"3Commas"}</strong>
          {", "}
          <strong>{"Cryptohopper"}</strong>
          {" or "}
          <strong>{"WunderTrading"}</strong>
          {
            " to catch the webhook and place the order for you. With MCPs, the agent can go straight from the chart to the DEX. As an algo trader, I think I can teach her, and I'll share how it goes."
          }
        </p>
        <h2>
          <span className="num">{"07 —"}</span>
          {"What I'd tell "}
          <em>{"other builders."}</em>
        </h2>
        <ul>
          <li>
            <strong>{"Build for yourself first."}</strong>
            {
              " TrenchView started as a private tool for my own trading. Every feature exists because I needed it."
            }
          </li>
          <li>
            <strong>{"Pick the data source with the widest coverage you can afford."}</strong>
            {
              " The interesting stuff is in the long tail: small tokens, onchain pools, tokenized stocks. One API that covers all of it saves you from stitching three together."
            }
          </li>
          <li>
            <strong>{"Compute the pairs, cache the inputs."}</strong>
            {
              " With 400 million pairs, building each chart on demand from two cached price histories was the only sane option."
            }
          </li>
          <li>
            <strong>{"Don't tell users what to buy."}</strong>
            {" Give them the indicators and a backtest, and let them decide."}
          </li>
          <li>
            <strong>{"Make your app a tool, not a walled garden."}</strong>
            {
              " An MCP lets people plug your data into whatever agent and DEX tools they already use."
            }
          </li>
        </ul>
        <h3>{"The lesson that surprised me most"}</h3>
        <p>
          {
            "Duplicate assets across chains. The same token can live on Ethereum, Solana and a handful of EVM layer 2s, each with its own pools and a very different amount of liquidity on each. That changes the chart a lot, a bit like a penny stock on a small exchange trading wildly differently from the same stock on a big one. It made it almost impossible to build a clean token picker without first asking which chain you mean."
          }
        </p>
        <p>
          {
            "Next time, I'll add liquidity filters from day one, so you can choose how illiquid you want to go."
          }
        </p>
        <div className="end">
          <h2>
            {"Know when to "}
            <em>{"rotate."}</em>
          </h2>
          <p>
            {"TrenchView is live at "}
            <Link to="/">{"trenchview.app"}</Link>
            {". The top 3 trending pairs are free forever, and full access is $15 a month."}
          </p>
          <Link className="btn" to="/app">
            {"Try TrenchView"}
          </Link>
          <a className="btn ghost" href="https://x.com/WayneAnthonyD">
            {"Follow my build on X"}
          </a>
        </div>
      </main>
      <footer>
        {
          "TrenchView · built by Wayne Anthony (Arubaito Labs) for the CoinGecko × Superteam Long Tail hackathon · charts and analysis only, not financial advice."
        }
      </footer>
    </div>
  );
}
