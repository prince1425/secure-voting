import { useState } from "react";
import { api, saveToken } from "../utils/api";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2 } from "lucide-react";

export default function AuthBox({ walletAddress, onAuthed, notify }) {
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!username || !password) {
      notify("Please fill in all fields", "error");
      return;
    }
    setLoading(true);
    try {
      if (mode === "register") {
        if (!walletAddress) {
          notify("Connect your wallet first.", "error");
          setLoading(false);
          return;
        }
        await api.register({ username, password, walletAddress });
        notify("Registered. Now logging in…", "success");
      }
      const { token, user } = await api.login({ username, password });
      saveToken(token);
      onAuthed(user);
      notify(`Welcome, ${user.username}`, "success");
    } catch (e) {
      notify(e.message, "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 30, scale: 0.95 }} 
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.5, type: "spring", stiffness: 100 }}
      className="max-w-md mx-auto bg-card border border-border rounded-xl shadow-xl overflow-hidden relative z-10"
    >
      {/* Decorative top accent */}
      <div className="h-1 w-full bg-gradient-to-r from-primary via-primary/50 to-background"></div>
      
      <div className="p-8">
        <h2 className="text-3xl font-serif font-bold mb-6 text-foreground tracking-tight">
          {mode === "login" ? "Voter Sign In" : "Voter Registry"}
        </h2>

        <div className="flex p-1 bg-muted rounded-lg mb-8 relative">
          <button
            type="button"
            className={`relative flex-1 py-2.5 text-sm font-bold rounded-md z-10 transition-colors ${
              mode === "login" ? "text-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => setMode("login")}
          >
            Sign In
            {mode === "login" && (
              <motion.div 
                layoutId="auth-tab"
                className="absolute inset-0 bg-background rounded shadow-sm -z-10"
                transition={{ type: "spring", stiffness: 300, damping: 25 }}
              />
            )}
          </button>
          <button
            type="button"
            className={`relative flex-1 py-2.5 text-sm font-bold rounded-md z-10 transition-colors ${
              mode === "register" ? "text-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => setMode("register")}
          >
            Register
            {mode === "register" && (
              <motion.div 
                layoutId="auth-tab"
                className="absolute inset-0 bg-background rounded shadow-sm -z-10"
                transition={{ type: "spring", stiffness: 300, damping: 25 }}
              />
            )}
          </button>
        </div>

        <motion.form 
          onSubmit={handleSubmit} 
          className="space-y-5"
          initial={false}
          animate={{ height: "auto" }}
          transition={{ duration: 0.3 }}
        >
          <div className="space-y-2 group">
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider group-focus-within:text-primary transition-colors">Username</label>
            <input
              className="w-full flex h-12 rounded-lg border border-input bg-background px-4 py-2 text-sm transition-all hover:border-primary/50 focus:border-primary focus:ring-1 focus:ring-primary outline-none"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            placeholder="e.g. jsmith24"
          />
        </div>

        <div className="space-y-2 group">
          <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider group-focus-within:text-primary transition-colors">Password</label>
          <input
            className="w-full flex h-12 rounded-lg border border-input bg-background px-4 py-2 text-sm transition-all hover:border-primary/50 focus:border-primary focus:ring-1 focus:ring-primary outline-none"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
          />
        </div>

        <AnimatePresence mode="popLayout">
          {mode === "register" && (
            <motion.div 
              initial={{ opacity: 0, height: 0, scale: 0.9 }}
              animate={{ opacity: 1, height: 'auto', scale: 1 }}
              exit={{ opacity: 0, height: 0, scale: 0.9 }}
              transition={{ duration: 0.3 }}
              className="space-y-2 overflow-hidden"
            >
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Wallet address</label>
              <input
                className="w-full flex h-12 rounded-lg border border-transparent bg-muted px-4 py-2 text-sm text-muted-foreground cursor-not-allowed font-mono shadow-inner"
                value={walletAddress || ""}
                readOnly
                placeholder="Connect wallet first"
              />
            </motion.div>
          )}
        </AnimatePresence>

        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          type="submit"
          disabled={loading}
          className="relative overflow-hidden w-full h-12 mt-6 rounded-lg text-sm font-bold bg-primary text-primary-foreground transition-shadow hover:shadow-lg hover:shadow-primary/25 focus:outline-none disabled:opacity-70 flex items-center justify-center"
        >
          {loading ? (
            <Loader2 className="mr-2 h-5 w-5 animate-spin" /> 
          ) : (
            <span className="relative z-10 flex items-center gap-2">
              {mode === "login" ? "Sign In securely" : "Create identity"} 
              <motion.span
                initial={{ x: 0 }}
                animate={{ x: 3 }}
                transition={{ repeat: Infinity, duration: 1, repeatType: "reverse" }}
              >
                →
              </motion.span>
            </span>
          )}
        </motion.button>
      </motion.form>

      <AnimatePresence>
        {mode === "register" && (
          <motion.p 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="text-xs text-muted-foreground mt-8 text-center leading-relaxed bg-muted/30 p-3 rounded-lg border border-border/50"
          >
            After registration, an election administrator must approve your wallet
            on-chain before you are permitted to cast a ballot.
          </motion.p>
        )}
      </AnimatePresence>
      </div>
    </motion.div>
  );
}
