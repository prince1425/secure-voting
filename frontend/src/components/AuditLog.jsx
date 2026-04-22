import { useEffect, useState } from "react";
import { api } from "../utils/api";
import { motion, AnimatePresence } from "framer-motion";

export default function AuditLog({ refreshKey }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const data = await api.auditVotes();
      setEvents(data.reverse());
    } catch {
      // swallow
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [refreshKey]);

  return (
    <section className="mt-12 border-t border-border pt-8">
      <div className="flex justify-between items-center border-b border-border pb-3 mb-6">
        <span className="text-sm font-bold tracking-widest uppercase">§ Audit ledger</span>
        <span className="text-xs font-mono bg-muted px-2 py-1 rounded text-muted-foreground">{events.length} records</span>
      </div>
      
      {loading && <div className="text-muted-foreground text-sm py-4">Loading ledger…</div>}
      
      {!loading && events.length === 0 && (
        <div className="text-muted-foreground text-sm py-4 italic border border-dashed border-border rounded-lg text-center">
          No ballots cast yet.
        </div>
      )}
      
      <div className="space-y-2">
        <AnimatePresence>
          {events.map((e, index) => (
            <motion.div 
              key={e.txHash} 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(index * 0.05, 0.5) }}
              className="flex flex-col sm:flex-row sm:items-center justify-between p-3 bg-card border border-border rounded-md text-sm hover:bg-muted/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs font-bold text-muted-foreground w-16">#{e.block}</span>
                <span className="font-mono bg-muted px-1.5 py-0.5 rounded text-xs">
                  {e.voter.slice(0, 10)}…{e.voter.slice(-6)}
                </span>
                <span className="text-muted-foreground">→</span>
                <span className="font-medium">Candidate {e.candidateId}</span>
              </div>
              <span className="text-muted-foreground text-xs mt-2 sm:mt-0 font-mono">
                {new Date(e.timestamp * 1000).toLocaleString()}
              </span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </section>
  );
}
