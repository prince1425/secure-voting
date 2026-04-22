import { useState, useMemo } from "react";
import { Contract } from "ethers";
import contractInfo from "../contract.json";
import { motion, AnimatePresence } from "framer-motion";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { Loader2, CheckCircle2, AlertTriangle, X } from "lucide-react";

export default function Ballot({
  election,
  provider,
  walletAddress,
  voterStatus,
  onVoted,
  notify,
}) {
  const [selectedId, setSelectedId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const canVote =
    election?.status === "active" &&
    voterStatus?.registered &&
    !voterStatus?.voted;

  const totalVotes = election?.totalVotes || 0;

  // Chart data formatting
  const chartData = useMemo(() => {
    if (!election?.candidates) return [];
    return election.candidates.map(c => ({
      name: c.name,
      votes: Number(c.voteCount),
      pct: totalVotes > 0 ? (Number(c.voteCount) / totalVotes) * 100 : 0
    })).sort((a, b) => b.votes - a.votes);
  }, [election, totalVotes]);

  async function castVote() {
    if (!selectedId) {
      notify("Select a candidate first.", "error");
      return;
    }
    if (!provider) {
      notify("Wallet not connected.", "error");
      return;
    }
    
    setSubmitting(true);
    setShowConfirmModal(false);
    
    try {
      const signer = await provider.getSigner();
      const contract = new Contract(contractInfo.address, contractInfo.abi, signer);
      const tx = await contract.castVote(selectedId);
      notify(`Vote submitted. Awaiting confirmation…`, "success");
      await tx.wait();
      notify(`Vote confirmed in block ${tx.blockNumber ?? "—"}`, "success");
      onVoted?.();
    } catch (e) {
      notify(e.shortMessage || e.message || "Vote failed", "error");
    } finally {
      setSubmitting(false);
    }
  }

  const selectedCandidate = election?.candidates?.find(c => c.id === selectedId);

  return (
    <section>
      <div className="flex justify-between items-center border-b border-border pb-3 mb-6">
        <span className="text-sm font-bold tracking-widest uppercase">§ The Ballot</span>
        <span className="text-xs font-mono bg-muted px-2 py-1 rounded text-muted-foreground">{election?.candidates?.length || 0} candidates</span>
      </div>

      {election?.candidates?.length === 0 && (
        <div className="text-center py-12 border border-dashed border-border rounded-xl text-muted-foreground">
          No candidates have been added yet.
        </div>
      )}

      <motion.div 
        variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.1 } } }}
        initial="hidden"
        animate="show"
        className="space-y-4 mb-8"
      >
        {election?.candidates?.map((c) => {
          const pct = totalVotes > 0 ? (c.voteCount / totalVotes) * 100 : 0;
          const isSelected = selectedId === c.id;
          
          return (
            <motion.div
              variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } }}
              whileHover={canVote ? { scale: 1.02, y: -2 } : {}}
              whileTap={canVote ? { scale: 0.98 } : {}}
              key={c.id}
              className={`relative overflow-hidden border rounded-xl transition-all duration-300 ${
                isSelected 
                  ? "border-primary bg-primary/5 shadow-[0_0_15px_rgba(var(--primary),0.15)] z-10 scale-[1.01]" 
                  : "border-border bg-card hover:border-primary/50 hover:shadow-lg"
              }`}
              onClick={() => canVote && setSelectedId(c.id)}
              style={{ cursor: canVote ? "pointer" : "default" }}
            >
              <div className="p-5 flex justify-between items-center relative z-10">
                <div className="max-w-[70%]">
                  <div className="text-xs font-mono text-muted-foreground mb-1 uppercase tracking-widest flex items-center gap-2">
                    Candidate №{String(c.id).padStart(2, "0")}
                    {isSelected && <span className="bg-primary/20 text-primary px-1.5 py-0.5 rounded text-[0.65rem]">SELECTED</span>}
                  </div>
                  <h3 className="text-xl font-serif font-bold mb-1 group-hover:text-primary transition-colors">{c.name}</h3>
                  <motion.p 
                    initial={false}
                    animate={{ color: isSelected ? "var(--foreground)" : "var(--muted-foreground)" }}
                    className="text-sm leading-relaxed"
                  >
                    {c.description}
                  </motion.p>
                </div>
                <div className="text-right flex flex-col items-end">
                  <div className="text-3xl font-bold font-mono tracking-tighter">{c.voteCount}</div>
                  <div className="text-xs text-muted-foreground uppercase tracking-widest">votes</div>
                  <AnimatePresence>
                    {isSelected && (
                      <motion.div 
                        initial={{ scale: 0, opacity: 0 }} 
                        animate={{ scale: 1, opacity: 1 }} 
                        exit={{ scale: 0, opacity: 0 }}
                        transition={{ type: "spring", stiffness: 300, damping: 20 }}
                        className="mt-2 text-primary bg-primary/10 rounded-full p-1"
                      >
                        <CheckCircle2 className="w-5 h-5" />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
              
              {/* Progress bar background */}
              <motion.div 
                className="absolute bottom-0 left-0 h-1 bg-gradient-to-r from-primary to-primary/60"
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 1.5, ease: "easeOut", delay: 0.2 }}
              />
            </motion.div>
          );
        })}
      </motion.div>

      {canVote && (
        <motion.button
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.3 }}
          whileHover={{ scale: selectedId && !submitting ? 1.02 : 1 }}
          whileTap={{ scale: selectedId && !submitting ? 0.98 : 1 }}
          onClick={() => setShowConfirmModal(true)}
          disabled={!selectedId || submitting}
          className="relative overflow-hidden w-full py-4 px-6 bg-primary text-primary-foreground font-bold text-lg rounded-xl shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex justify-center items-center gap-2 transition-all group"
        >
          {/* Animated glow effect on button */}
          {selectedId && !submitting && (
            <motion.div
              animate={{ x: ["-100%", "200%"] }}
              transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
              className="absolute top-0 left-0 w-1/2 h-full bg-white/20 skew-x-12"
            />
          )}
          
          <span className="relative z-10 flex items-center gap-2">
            {submitting ? (
              <><Loader2 className="w-5 h-5 animate-spin" /> Submitting to blockchain…</>
            ) : (
              <>
                Cast ballot for {selectedCandidate?.name || "..."} 
                <motion.span animate={{ x: selectedId ? [0, 4, 0] : 0 }} transition={{ repeat: Infinity, duration: 1.5 }}>
                  ⚑
                </motion.span>
              </>
            )}
          </span>
        </motion.button>
      )}

      {/* Status messages */}
      <div className="mt-6 space-y-3">
        {!voterStatus?.registered && voterStatus !== null && (
          <div className="bg-destructive/10 text-destructive border border-destructive/20 p-4 rounded-lg flex gap-3 items-start">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <strong className="block font-bold">Not yet approved.</strong>
              An administrator must whitelist your wallet before you can vote.
            </div>
          </div>
        )}

        {voterStatus?.voted && (
          <div className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300 border border-green-200 dark:border-green-800 p-4 rounded-lg flex gap-3 items-start">
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-green-600 dark:text-green-400" />
            <div>
              <strong className="block font-bold">Ballot on record.</strong>
              Your vote has been immutably recorded on-chain.
            </div>
          </div>
        )}

        {election?.status !== "active" && (
          <div className="bg-muted text-muted-foreground p-4 rounded-lg">
            <strong className="font-bold text-foreground">Voting is not open right now.</strong>{" "}
            Current status: <span className="font-mono uppercase text-xs border border-border px-1.5 py-0.5 rounded ml-1 bg-background">{election?.status}</span>
          </div>
        )}
      </div>

      {/* Live Results Chart (only show if there are votes) */}
      {totalVotes > 0 && (
        <div className="mt-12 pt-8 border-t border-border">
          <h3 className="text-xl font-serif font-bold mb-6">Live Election Results</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'currentColor', opacity: 0.7 }} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'currentColor', opacity: 0.7 }} />
                <Tooltip 
                  cursor={{ fill: 'var(--muted)', opacity: 0.2 }}
                  contentStyle={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', borderRadius: '8px', color: 'var(--foreground)' }}
                  formatter={(value, name, props) => [`${value} votes (${props.payload.pct.toFixed(1)}%)`, "Tally"]}
                />
                <Bar dataKey="votes" radius={[4, 4, 0, 0]}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={index === 0 ? 'hsl(var(--primary))' : 'hsl(var(--muted-foreground))'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      <AnimatePresence>
        {showConfirmModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-card border border-border rounded-xl shadow-2xl p-6 w-full max-w-md relative"
            >
              <button 
                onClick={() => setShowConfirmModal(false)}
                className="absolute top-4 right-4 text-muted-foreground hover:text-foreground"
              >
                <X className="w-5 h-5" />
              </button>
              
              <div className="mb-6 mt-2">
                <div className="w-12 h-12 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-4">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <h3 className="text-2xl font-serif font-bold mb-2">Confirm Your Vote</h3>
                <p className="text-muted-foreground">
                  You are about to cast your ballot for <strong className="text-foreground">{selectedCandidate?.name}</strong>. 
                  This action cannot be undone and will be permanently recorded on the blockchain.
                </p>
              </div>
              
              <div className="flex gap-3">
                <button 
                  onClick={() => setShowConfirmModal(false)}
                  className="flex-1 py-2.5 px-4 border border-border rounded-lg font-medium hover:bg-muted transition-colors"
                >
                  Cancel
                </button>
                <button 
                  onClick={castVote}
                  className="flex-1 py-2.5 px-4 bg-primary text-primary-foreground rounded-lg font-bold hover:bg-primary/90 transition-colors"
                >
                  Confirm Vote
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}
