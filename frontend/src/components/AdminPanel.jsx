import { useState, useEffect, useRef } from "react";
import { Contract } from "ethers";
import { api } from "../utils/api";
import contractInfo from "../contract.json";
import { Loader2, Upload, FileText, Users, CheckSquare, Settings } from "lucide-react";
import Papa from "papaparse";

export default function AdminPanel({ provider, election, onChange, notify }) {
  const [pending, setPending] = useState([]);
  const [candName, setCandName] = useState("");
  const [candDesc, setCandDesc] = useState("");
  const [busy, setBusy] = useState(false);
  const [csvBusy, setCsvBusy] = useState(false);
  const fileInputRef = useRef(null);

  async function loadPending() {
    try {
      const rows = await api.pendingVoters();
      setPending(rows);
    } catch (e) {
      notify(e.message, "error");
    }
  }

  useEffect(() => {
    loadPending();
  }, []);

  async function approve(username) {
    setBusy(true);
    try {
      const { txHash } = await api.approveVoter(username);
      notify(`Approved. tx: ${txHash.slice(0, 10)}…`, "success");
      await loadPending();
      onChange?.();
    } catch (e) {
      notify(e.message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function approveAll() {
    if (pending.length === 0) return;
    setBusy(true);
    let successCount = 0;
    try {
      for (const u of pending) {
        await api.approveVoter(u.username);
        successCount++;
      }
      notify(`Successfully approved ${successCount} voters.`, "success");
      await loadPending();
      onChange?.();
    } catch (e) {
      notify(`Bulk approval stopped: ${e.message}`, "error");
    } finally {
      setBusy(false);
    }
  }

  function handleCsvUpload(e) {
    const file = e.target.files[0];
    if (!file) return;

    setCsvBusy(true);
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const rows = results.data;
        if (!rows.length) {
          notify("CSV is empty", "error");
          setCsvBusy(false);
          return;
        }

        let success = 0;
        let errors = 0;
        
        // Expected CSV header: username (we will bulk approve them)
        // Note: The API only allows approving existing pending users by username
        // If they want true 'upload', they might need to register them first, 
        // but typically admins just approve the pending queue. We'll use CSV to approve specific usernames.
        for (const row of rows) {
          const username = row.username || row.Username || row.USERNAME;
          if (username) {
            try {
              await api.approveVoter(username);
              success++;
            } catch (err) {
              errors++;
            }
          } else {
             errors++;
          }
        }
        
        notify(`CSV Processed: ${success} approved, ${errors} failed/skipped.`, success > 0 ? "success" : "error");
        await loadPending();
        onChange?.();
        setCsvBusy(false);
        if(fileInputRef.current) fileInputRef.current.value = "";
      },
      error: (err) => {
        notify(`CSV Error: ${err.message}`, "error");
        setCsvBusy(false);
      }
    });
  }

  async function addCandidate() {
    if (!candName) {
      notify("Candidate name required.", "error");
      return;
    }
    if (!provider) {
      notify("Connect your admin wallet.", "error");
      return;
    }
    setBusy(true);
    try {
      const signer = await provider.getSigner();
      const contract = new Contract(contractInfo.address, contractInfo.abi, signer);
      const tx = await contract.addCandidate(candName, candDesc);
      notify("Submitting candidate…", "success");
      await tx.wait();
      notify(`Candidate "${candName}" added.`, "success");
      setCandName("");
      setCandDesc("");
      onChange?.();
    } catch (e) {
      notify(e.shortMessage || e.message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function finalize() {
    if (!provider) return;
    setBusy(true);
    try {
      const signer = await provider.getSigner();
      const contract = new Contract(contractInfo.address, contractInfo.abi, signer);
      const tx = await contract.finalizeElection();
      notify("Finalizing…", "success");
      await tx.wait();
      notify("Election finalized.", "success");
      onChange?.();
    } catch (e) {
      notify(e.shortMessage || e.message, "error");
    } finally {
      setBusy(false);
    }
  }

  const canAddCandidates = election?.status === "pending";
  const canFinalize = election?.status === "ended";

  return (
    <section className="mt-8">
      <div className="flex justify-between items-center border-b border-border pb-3 mb-6">
        <span className="text-sm font-bold tracking-widest uppercase flex items-center gap-2 text-primary">
          <Settings className="w-4 h-4" /> Administration
        </span>
        <span className="text-xs font-mono bg-primary/10 text-primary px-2 py-1 rounded">
          {pending.length} awaiting approval
        </span>
      </div>

      <div className="space-y-6">
        {/* Candidates Box */}
        <div className="bg-card border border-border rounded-xl p-5 shadow-sm">
          <h3 className="text-lg font-serif font-bold mb-4 flex items-center gap-2">
            <Users className="w-5 h-5 text-muted-foreground" /> Add Candidate
          </h3>
          {!canAddCandidates && (
            <p className="text-xs text-muted-foreground bg-muted p-3 rounded-md mb-4 border border-border">
              Candidates can only be added before the election starts. Current status:{" "}
              <span className="font-mono text-foreground">{election?.status}</span>
            </p>
          )}
          <div className="space-y-3">
            <div>
              <label className="text-xs font-bold text-muted-foreground uppercase">Name</label>
              <input 
                className="w-full flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm mt-1 focus:ring-1 focus:ring-primary outline-none disabled:opacity-50"
                value={candName} 
                onChange={(e) => setCandName(e.target.value)} 
                disabled={!canAddCandidates} 
              />
            </div>
            <div>
              <label className="text-xs font-bold text-muted-foreground uppercase">Platform / Description</label>
              <input 
                className="w-full flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm mt-1 focus:ring-1 focus:ring-primary outline-none disabled:opacity-50"
                value={candDesc} 
                onChange={(e) => setCandDesc(e.target.value)} 
                disabled={!canAddCandidates} 
              />
            </div>
            <button 
              onClick={addCandidate} 
              disabled={busy || !canAddCandidates}
              className="w-full mt-2 py-2 bg-secondary text-secondary-foreground hover:bg-secondary/80 rounded-md text-sm font-bold transition-colors disabled:opacity-50 flex justify-center items-center gap-2"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Add Candidate
            </button>
          </div>
        </div>

        {/* Approvals Box */}
        <div className="bg-card border border-border rounded-xl p-5 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-serif font-bold flex items-center gap-2">
              <CheckSquare className="w-5 h-5 text-muted-foreground" /> Pending Voters
            </h3>
            {pending.length > 0 && (
              <button 
                onClick={approveAll} 
                disabled={busy}
                className="text-xs bg-primary text-primary-foreground px-2 py-1 rounded hover:bg-primary/90 transition-colors"
              >
                Approve All
              </button>
            )}
          </div>
          
          {/* CSV Bulk Upload */}
          <div className="mb-5 p-4 border border-dashed border-border rounded-lg bg-muted/30">
            <label className="text-xs font-bold text-muted-foreground uppercase mb-2 block">Bulk Approve via CSV</label>
            <div className="flex items-center gap-3">
              <input 
                type="file" 
                accept=".csv" 
                ref={fileInputRef}
                onChange={handleCsvUpload} 
                className="hidden" 
                id="csv-upload"
              />
              <label 
                htmlFor="csv-upload" 
                className={`flex-1 flex justify-center items-center gap-2 py-2 border border-border bg-background rounded-md text-sm cursor-pointer hover:bg-muted transition-colors ${csvBusy ? 'opacity-50 pointer-events-none' : ''}`}
              >
                {csvBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />} 
                Select CSV File
              </label>
              <a 
                href="data:text/csv;charset=utf-8,username%0Ajdoe%0Aasmith" 
                download="voters_template.csv"
                className="p-2 text-muted-foreground hover:text-foreground border border-transparent hover:border-border rounded bg-muted/50 transition-colors"
                title="Download Template"
              >
                <FileText className="w-4 h-4" />
              </a>
            </div>
            <p className="text-[0.65rem] text-muted-foreground mt-2">CSV format: header `username`, one per line.</p>
          </div>

          {pending.length === 0 ? (
            <div className="text-center py-6 text-muted-foreground text-sm italic border border-dashed border-border rounded-md">
              Nobody waiting in queue.
            </div>
          ) : (
            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {pending.map((u) => (
                <div key={u.id} className="flex items-center justify-between p-3 border border-border rounded-md bg-background hover:border-primary/30 transition-colors">
                  <div className="overflow-hidden">
                    <div className="font-bold text-sm truncate">{u.username}</div>
                    <div className="text-xs text-muted-foreground font-mono truncate max-w-[150px] sm:max-w-none" title={u.wallet_address}>
                      {u.wallet_address}
                    </div>
                  </div>
                  <button 
                    onClick={() => approve(u.username)} 
                    disabled={busy}
                    className="shrink-0 bg-secondary text-secondary-foreground hover:bg-primary hover:text-primary-foreground px-3 py-1.5 rounded-md text-xs font-bold transition-colors disabled:opacity-50"
                  >
                    Approve
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Finalize Box */}
        {canFinalize && (
          <div className="bg-destructive/5 border border-destructive/30 rounded-xl p-5 shadow-sm relative overflow-hidden">
            <div className="absolute top-0 left-0 w-1 h-full bg-destructive"></div>
            <h3 className="text-lg font-serif font-bold text-destructive mb-2">
              Finalize Election
            </h3>
            <p className="text-sm text-foreground/80 mb-4 leading-relaxed">
              Voting has ended. Finalize to lock the result on-chain and emit the winner. This action is irreversible.
            </p>
            <button 
              onClick={finalize} 
              disabled={busy}
              className="w-full py-2.5 bg-destructive text-destructive-foreground hover:bg-destructive/90 rounded-md font-bold transition-colors flex justify-center items-center gap-2"
            >
              {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : null} Finalize Now
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
