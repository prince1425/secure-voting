import { useEffect, useState, useCallback } from "react";
import { useWallet } from "./hooks/useWallet";
import { api, clearToken } from "./utils/api";
import AuthBox from "./components/AuthBox";
import Ballot from "./components/Ballot";
import AdminPanel from "./components/AdminPanel";
import AuditLog from "./components/AuditLog";
import ThemeToggle from "./components/ThemeToggle";
import { BallotSkeleton } from "./components/SkeletonLoader";
import { motion, AnimatePresence } from "framer-motion";
import { LogOut, Wallet, AlertCircle, Info, Landmark } from "lucide-react";

const EXPECTED_CHAIN_ID = Number(import.meta.env.VITE_CHAIN_ID || 31337);

export default function App() {
  const { address, chainId, provider, error: walletError, connect } = useWallet();
  const [user, setUser] = useState(null);
  const [election, setElection] = useState(null);
  const [voterStatus, setVoterStatus] = useState(null);
  const [toast, setToast] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  function notify(msg, kind = "success") {
    setToast({ msg, kind });
    setTimeout(() => setToast(null), 4000);
  }

  const refresh = useCallback(() => setRefreshKey((k) => k + 1), []);

  useEffect(() => {
    api.election()
      .then(setElection)
      .catch((e) => console.warn("election load:", e.message))
      .finally(() => setIsInitialLoad(false));
  }, [refreshKey]);

  useEffect(() => {
    const id = setInterval(refresh, 10_000);
    return () => clearInterval(id);
  }, [refresh]);

  useEffect(() => {
    if (!address) { setVoterStatus(null); return; }
    api.voterStatus(address)
      .then(setVoterStatus)
      .catch(() => setVoterStatus(null));
  }, [address, refreshKey]);

  useEffect(() => {
    api.me().then(setUser).catch(() => {});
  }, []);

  function logout() {
    clearToken();
    setUser(null);
    notify("Logged out", "success");
  }

  const wrongChain = chainId !== null && chainId !== EXPECTED_CHAIN_ID;

  return (
    <div className="min-h-screen bg-background text-foreground transition-colors duration-300 pb-20 relative overflow-hidden">
      
      {/* Animated Background */}
      <div className="fixed inset-0 pointer-events-none -z-10">
        <motion.div 
          animate={{ 
            opacity: [0.3, 0.5, 0.3],
            scale: [1, 1.1, 1],
            x: [0, 50, 0],
            y: [0, -50, 0]
          }}
          transition={{ duration: 15, repeat: Infinity, ease: "linear" }}
          className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-primary/5 blur-3xl"
        />
        <motion.div 
          animate={{ 
            opacity: [0.2, 0.4, 0.2],
            scale: [1, 1.2, 1],
            x: [0, -50, 0],
            y: [0, 50, 0]
          }}
          transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
          className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-secondary/10 blur-3xl"
        />
      </div>

      <div className="max-w-6xl mx-auto px-4 md:px-8 py-8 relative z-10">
        
        {/* Header Section */}
        <motion.header 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="border-b border-border pb-8 mb-8"
        >
          <div className="flex justify-between items-start md:items-center flex-col md:flex-row gap-4 mb-6">
            <div>
              <h1 className="text-4xl md:text-5xl font-serif font-bold flex items-center gap-3 relative inline-block">
                <motion.div
                  initial={{ rotate: -90, opacity: 0 }}
                  animate={{ rotate: 0, opacity: 1 }}
                  transition={{ duration: 0.7, type: "spring", bounce: 0.5 }}
                >
                  <Landmark className="w-10 h-10 text-primary" />
                </motion.div>
                The Ballot.
              </h1>
              <div className="flex items-center gap-2 text-sm text-muted-foreground font-mono mt-2 uppercase tracking-wider">
                <span>Volume I</span>
                <span className="w-1.5 h-1.5 bg-primary rounded-full"></span>
                <span>On-chain civic registry</span>
                <span className="w-1.5 h-1.5 bg-primary rounded-full hidden md:block"></span>
                <span className="hidden md:block">
                  {new Date().toLocaleDateString(undefined, {
                    weekday: "long", year: "numeric", month: "long", day: "numeric"
                  })}
                </span>
              </div>
            </div>
            <ThemeToggle />
          </div>
          <p className="text-lg md:text-xl text-muted-foreground max-w-3xl leading-relaxed">
            A transparent, tamper-evident voting record — each ballot signed, sealed, and indelibly recorded on the blockchain.
          </p>
        </motion.header>

        {/* Wallet Bar */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, delay: 0.2 }}
          className="flex flex-col md:flex-row justify-between items-center bg-card/80 backdrop-blur border border-border rounded-lg p-4 mb-8 shadow-sm relative overflow-hidden"
        >
          <div className="absolute top-0 left-0 w-1 h-full bg-primary/50"></div>
          <div className="font-mono text-sm flex items-center gap-2 mb-4 md:mb-0">
            <Wallet className="w-4 h-4 text-muted-foreground" />
            {address ? (
              <span className="flex items-center gap-2">
                <span className="text-muted-foreground">WALLET</span>
                <span className="font-medium bg-background px-2 py-1 rounded border border-border">
                  {address.slice(0, 8)}…{address.slice(-6)}
                </span>
                <span className={`px-2 py-1 rounded text-xs font-bold ${wrongChain ? "bg-destructive/10 text-destructive border border-destructive/20" : "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 border border-green-200 dark:border-green-800"}`}>
                  chain {chainId}
                </span>
              </span>
            ) : (
              <span className="text-muted-foreground font-medium">NO WALLET CONNECTED</span>
            )}
          </div>
          <div className="flex items-center gap-3">
            {!address && (
              <button 
                onClick={connect}
                className="bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2 rounded-md text-sm font-medium transition-colors"
              >
                Connect Wallet
              </button>
            )}
            {user && (
              <button 
                onClick={logout}
                className="flex items-center gap-2 text-muted-foreground hover:text-foreground hover:bg-muted px-3 py-2 rounded-md text-sm font-medium transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            )}
          </div>
        </motion.div>

        {/* Warnings */}
        <AnimatePresence>
          {walletError && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="bg-destructive/10 border border-destructive/20 text-destructive px-4 py-3 rounded-lg mb-6 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <strong className="font-semibold block">Wallet Error</strong>
                {walletError}
              </div>
            </motion.div>
          )}

          {wrongChain && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="bg-amber-100 border border-amber-200 text-amber-800 dark:bg-amber-900/30 dark:border-amber-800 dark:text-amber-300 px-4 py-3 rounded-lg mb-6 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <strong className="font-semibold block">Wrong Network</strong>
                Please switch your wallet to chain ID {EXPECTED_CHAIN_ID}.
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Content */}
        {!user ? (
          <div className="py-12">
            <AuthBox walletAddress={address} onAuthed={setUser} notify={notify} />
          </div>
        ) : isInitialLoad && !election ? (
          <div className="py-12 max-w-4xl">
            <BallotSkeleton />
          </div>
        ) : !election ? (
          <div className="py-20 text-center text-muted-foreground border border-dashed border-border rounded-xl">
            <Info className="w-8 h-8 mx-auto mb-3 opacity-50" />
            <p className="text-lg">Waiting for contract deployment info…</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
            {/* Left Column: Ballot & Audit */}
            <main className="lg:col-span-2 space-y-12">
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <div className="text-sm font-bold text-primary tracking-widest uppercase mb-2">Front Page</div>
                <h2 className="text-3xl md:text-4xl font-serif font-bold mb-4">{election.title}</h2>
                <div className="mb-8">
                  <span className={`status-${election.status}`}>
                    {election.status === 'active' ? 'Live Election' : election.status}
                  </span>
                </div>

                <Ballot
                  election={election}
                  provider={provider}
                  walletAddress={address}
                  voterStatus={voterStatus}
                  onVoted={refresh}
                  notify={notify}
                />

                <AuditLog refreshKey={refreshKey} />
              </motion.div>
            </main>

            {/* Right Column: Info & Admin */}
            <aside className="space-y-8">
              <div className="bg-paper dark:bg-paper border border-border rounded-xl p-6 shadow-sm">
                <div className="text-sm font-bold tracking-widest uppercase border-b border-border pb-3 mb-4 flex items-center justify-between">
                  <span>§ Registry Status</span>
                </div>
                
                <dl className="space-y-3 text-sm">
                  <div className="flex justify-between items-center py-1 border-b border-border/50">
                    <dt className="text-muted-foreground">Signed in as</dt>
                    <dd className="font-medium">{user.username}</dd>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-border/50">
                    <dt className="text-muted-foreground">Role</dt>
                    <dd className="font-medium">{user.isAdmin ? "Administrator" : "Voter"}</dd>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-border/50">
                    <dt className="text-muted-foreground">On-chain status</dt>
                    <dd className="font-medium">
                      {voterStatus?.voted ? (
                        <span className="text-green-600 dark:text-green-400 font-bold">Voted ✓</span>
                      ) : voterStatus?.registered ? (
                        <span className="text-primary font-bold">Approved</span>
                      ) : (
                        <span className="text-muted-foreground">Unapproved</span>
                      )}
                    </dd>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-border/50">
                    <dt className="text-muted-foreground">Total registered</dt>
                    <dd className="font-medium font-mono">{election.totalRegistered}</dd>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-border/50">
                    <dt className="text-muted-foreground">Ballots cast</dt>
                    <dd className="font-medium font-mono">{election.totalVotes}</dd>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-border/50">
                    <dt className="text-muted-foreground">Opens</dt>
                    <dd className="font-medium">{new Date(election.startTime * 1000).toLocaleString()}</dd>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-border/50">
                    <dt className="text-muted-foreground">Closes</dt>
                    <dd className="font-medium">{new Date(election.endTime * 1000).toLocaleString()}</dd>
                  </div>
                  <div className="flex justify-between items-center pt-2">
                    <dt className="text-muted-foreground">Contract</dt>
                    <dd className="font-mono text-[0.65rem] truncate max-w-[150px] bg-muted px-1.5 py-0.5 rounded" title={election.address}>
                      {election.address}
                    </dd>
                  </div>
                </dl>
              </div>

              {user.isAdmin && (
                <AdminPanel
                  provider={provider}
                  election={election}
                  onChange={refresh}
                  notify={notify}
                />
              )}
            </aside>
          </div>
        )}

        <footer className="mt-24 pt-8 border-t border-border text-center md:text-left text-sm text-muted-foreground leading-relaxed max-w-4xl mx-auto">
          Built with Solidity · Hardhat · ethers.js · Express · React · SQLite.
          Every ballot is a public blockchain event — anyone can independently
          verify the count by reading the contract directly. The off-chain
          registry binds real identities to wallet addresses; the on-chain
          contract enforces one-vote-per-address and time-bounded voting.
        </footer>

      </div>
      
      {/* Toast Notifications */}
      <div className="toast-container">
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, x: 50, scale: 0.9 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
              className={`toast ${toast.kind}`}
            >
              {toast.msg}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
