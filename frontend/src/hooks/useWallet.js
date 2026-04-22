// frontend/src/hooks/useWallet.js
import { useState, useEffect, useCallback } from "react";
import { BrowserProvider } from "ethers";

export function useWallet() {
  const [address, setAddress] = useState(null);
  const [chainId, setChainId] = useState(null);
  const [provider, setProvider] = useState(null);
  const [error, setError] = useState(null);

  const connect = useCallback(async () => {
    if (!window.ethereum) {
      setError("MetaMask (or compatible wallet) not detected.");
      return;
    }
    try {
      const bp = new BrowserProvider(window.ethereum);
      const accounts = await bp.send("eth_requestAccounts", []);
      const network = await bp.getNetwork();
      setProvider(bp);
      setAddress(accounts[0]);
      setChainId(Number(network.chainId));
      setError(null);
    } catch (e) {
      setError(e.message || "Wallet connection failed");
    }
  }, []);

  useEffect(() => {
    if (!window.ethereum) return;
    const onAccountsChanged = (accts) => setAddress(accts[0] || null);
    const onChainChanged = (cid) => setChainId(Number(cid));
    window.ethereum.on("accountsChanged", onAccountsChanged);
    window.ethereum.on("chainChanged", onChainChanged);
    return () => {
      window.ethereum.removeListener("accountsChanged", onAccountsChanged);
      window.ethereum.removeListener("chainChanged", onChainChanged);
    };
  }, []);

  return { address, chainId, provider, error, connect };
}
