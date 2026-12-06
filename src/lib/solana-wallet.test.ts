import { afterEach, expect, it, vi } from "vitest";
import { watchSolanaWallets, type SolanaWallet } from "./solana-wallet";

afterEach(() => vi.unstubAllGlobals());

it("detects a wallet without connecting, signing or exposing its wallet methods", () => {
  const target = new EventTarget();
  vi.stubGlobal("window", target);
  const connect = vi.fn();
  const sign = vi.fn();
  let detected: SolanaWallet[] = [];
  target.addEventListener("wallet-standard:app-ready", (event) => {
    const api = (event as CustomEvent<{ register: (...wallets: unknown[]) => void }>).detail;
    api.register({ name: "Phantom", icon: "data:image/png;base64,AA==", chains: ["solana:mainnet"], features: {
      "standard:connect": { connect }, "solana:signAndSendTransaction": { signAndSendTransaction: sign },
    } });
  });
  const stop = watchSolanaWallets((wallets) => { detected = wallets; });
  expect(detected).toEqual([{ name: "Phantom", icon: "data:image/png;base64,AA==" }]);
  expect(connect).not.toHaveBeenCalled();
  expect(sign).not.toHaveBeenCalled();
  stop();
});