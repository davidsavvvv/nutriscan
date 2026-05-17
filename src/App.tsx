/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from "react";
import { Camera, Upload, AlertCircle, CheckCircle, XCircle, RefreshCw, Loader2, ArrowRight } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

const characterStates = {
  1: { // Score A
    color: "#22c55e",
    bodyX: 100, bodyY: 130, bodyRx: 20, bodyRy: 50,
    armLeftPath: "M 80 100 Q 50 60 40 40",
    armRightPath: "M 120 100 Q 150 60 160 40",
    smilePath: "M 90 60 Q 100 70 110 60",
    sweatOpacity: 0
  },
  2: { // Score B
    color: "#84cc16",
    bodyX: 100, bodyY: 130, bodyRx: 25, bodyRy: 50,
    armLeftPath: "M 75 100 Q 50 110 40 130",
    armRightPath: "M 125 100 Q 150 110 160 130",
    smilePath: "M 90 60 Q 100 65 110 60",
    sweatOpacity: 0
  },
  3: { // Score C
    color: "#eab308",
    bodyX: 100, bodyY: 135, bodyRx: 35, bodyRy: 45,
    armLeftPath: "M 65 110 Q 50 130 40 150",
    armRightPath: "M 135 110 Q 150 130 160 150",
    smilePath: "M 90 60 L 110 60",
    sweatOpacity: 0
  },
  4: { // Score D
    color: "#f97316",
    bodyX: 100, bodyY: 140, bodyRx: 50, bodyRy: 45,
    armLeftPath: "M 50 110 Q 40 130 35 150",
    armRightPath: "M 150 110 Q 160 130 165 150",
    smilePath: "M 90 65 Q 100 55 110 65",
    sweatOpacity: 0
  },
  5: { // Score E
    color: "#ef4444",
    bodyX: 100, bodyY: 145, bodyRx: 65, bodyRy: 45,
    armLeftPath: "M 35 120 Q 30 140 30 160",
    armRightPath: "M 165 120 Q 170 140 170 160",
    smilePath: "M 90 70 Q 100 50 110 70",
    sweatOpacity: 1
  }
};

const nutriLabels = {
  1: "Super athlète !",
  2: "En grande forme !",
  3: "Consommation modérée",
  4: "À limiter",
  5: "Attention danger !"
};

function NutriCharacter({ score }: { score: number }) {
  const s = characterStates[score as keyof typeof characterStates] || characterStates[3];

  return (
    <motion.svg
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", bounce: 0.5 }}
      viewBox="0 0 200 200" 
      className="w-full h-full max-h-[180px] drop-shadow-[0_0_15px_rgba(163,230,53,0.4)] relative z-10"
    >
      {/* Legs */}
      <motion.path animate={{ d: `M ${s.bodyX - 15} 170 L ${s.bodyX - 20} 200` }} stroke={s.color} strokeWidth="12" strokeLinecap="round" />
      <motion.path animate={{ d: `M ${s.bodyX + 15} 170 L ${s.bodyX + 20} 200` }} stroke={s.color} strokeWidth="12" strokeLinecap="round" />

      {/* Arms */}
      <motion.path animate={{ d: s.armLeftPath }} fill="none" stroke={s.color} strokeWidth="10" strokeLinecap="round" />
      <motion.path animate={{ d: s.armRightPath }} fill="none" stroke={s.color} strokeWidth="10" strokeLinecap="round" />

      {/* Body */}
      <motion.ellipse
        animate={{ cx: s.bodyX, cy: s.bodyY, rx: s.bodyRx, ry: s.bodyRy, fill: s.color }}
      />

      {/* Head */}
      <motion.circle cx="100" cy="55" r="30" animate={{ fill: s.color }} />

      {/* Eyes */}
      {score === 5 ? (
         <g stroke="#0e0e0e" strokeWidth="3" strokeLinecap="round">
            <path d="M 85 45 L 95 55" />
            <path d="M 95 45 L 85 55" />
            <path d="M 105 45 L 115 55" />
            <path d="M 115 45 L 105 55" />
         </g>
      ) : (
         <g fill="#0e0e0e">
            <circle cx="88" cy="50" r="4" />
            <circle cx="112" cy="50" r="4" />
         </g>
      )}

      {/* Mouth */}
      <motion.path animate={{ d: s.smilePath }} fill="none" stroke="#0e0e0e" strokeWidth="4" strokeLinecap="round" />

      {/* Sweat */}
      <motion.path animate={{ opacity: s.sweatOpacity }} d="M 130 40 Q 135 50 130 60 Q 125 50 130 40" fill="#60a5fa" />
    </motion.svg>
  );
}

export default function App() {
  const [anthropicKey, setAnthropicKey] = useState("");
  const [useAnthropic, setUseAnthropic] = useState(false);
  const [image, setImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const handleFile = (file: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      setImage(e.target?.result as string);
      setResult(null);
      setError(null);
    };
    reader.readAsDataURL(file);
  };

  const analyze = async () => {
    if (!image) return;
    setLoading(true);
    setError(null);
    try {
      const payload = {
        imageBase64: image,
        provider: useAnthropic ? "anthropic" : "gemini",
        anthropicKey: useAnthropic ? anthropicKey : undefined
      };

      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Une erreur s'est produite lors de l'analyse.");
      if (data.error) throw new Error(data.error);

      setResult(data);
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth" }), 200);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const getNutrientColor = (type: "sugar" | "fat", value: number) => {
    if (type === "sugar") return value > 15 ? "text-red-400" : value > 8 ? "text-yellow-400" : "text-green-400";
    if (type === "fat") return value > 20 ? "text-red-400" : value > 10 ? "text-yellow-400" : "text-green-400";
    return "text-white";
  };

  return (
    <div className="min-h-screen w-full flex justify-center items-start lg:items-center py-6 sm:py-12 relative overflow-x-hidden selection:bg-[#a3e635] selection:text-black">
      <div className="w-full max-w-[440px] bg-[#121212] sm:rounded-[48px] sm:border border-white/5 sm:shadow-2xl flex flex-col p-6 sm:p-8 space-y-6 relative overflow-hidden">
        
        {/* API Key Header */}
        <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-white/70">Configuration API</h2>
            <label className="flex items-center space-x-2 text-xs">
              <input type="checkbox" checked={useAnthropic} onChange={e => setUseAnthropic(e.target.checked)} className="rounded border-white/20 bg-black/50 text-[#a3e635] focus:ring-[#a3e635] focus:ring-offset-0" />
              <span className={useAnthropic ? "text-white" : "text-white/50"}>Utiliser Anthropic Claude</span>
            </label>
          </div>
          {useAnthropic ? (
            <input 
              type="password" 
              placeholder="Clé API Anthropic (sk-ant-...)" 
              value={anthropicKey}
              onChange={e => setAnthropicKey(e.target.value)}
              className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#a3e635]/50 focus:ring-1 focus:ring-[#a3e635]/50 transition-all font-mono"
            />
          ) : (
            <p className="text-xs text-white/50">Utilisation du modèle Gemini gratuit et intégré par défaut. Pas besoin de clé.</p>
          )}
        </div>

        {/* Header */}
        <div className="flex justify-between items-center mb-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-[#a3e635] rounded-lg flex items-center justify-center">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
            </div>
            <span className="text-xl font-black tracking-tighter uppercase italic">NutriScan</span>
          </div>
          <div className="flex gap-1">
            <div className="w-2 h-2 rounded-full bg-white/20"></div>
            <div className="w-2 h-2 rounded-full bg-white/20"></div>
            <div className="w-2 h-2 rounded-full bg-[#a3e635]"></div>
          </div>
        </div>

        {/* Upload Area */}
        <div className="relative group cursor-pointer" onClick={() => !image && fileInputRef.current?.click()}>
          <input 
            type="file" 
            ref={fileInputRef} 
            className="hidden" 
            accept="image/*" 
            capture="environment"
            onChange={(e) => e.target.files && handleFile(e.target.files[0])}
          />
          
          <AnimatePresence mode="wait">
            {!image ? (
              <motion.div 
                key="upload"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="bg-white/[0.03] hover:bg-white/[0.05] border-2 border-dashed border-white/10 hover:border-[#a3e635]/30 rounded-3xl p-10 flex flex-col items-center justify-center text-center transition-colors aspect-square sm:aspect-[4/3]"
              >
                <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4 text-[#a3e635] group-hover:scale-110 transition-transform">
                  <Camera size={32} />
                </div>
                <h3 className="font-display text-lg font-bold mb-1">Prendre une photo</h3>
                <p className="text-sm text-white/50">Ou importer depuis la galerie</p>
              </motion.div>
            ) : (
              <motion.div 
                key="preview"
                initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
                className="relative rounded-3xl overflow-hidden border border-white/10 group bg-black"
                onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}
              >
                <img src={image} alt="Preview" className="w-full h-[280px] object-cover opacity-90 group-hover:opacity-70 transition-opacity" />
                <div className="absolute inset-0 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <Upload className="w-8 h-8 text-white mb-2 drop-shadow-md" />
                  <span className="font-semibold drop-shadow-md">Changer la photo</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Analyze Button */}
        {image && !result && (
          <motion.button 
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            onClick={analyze}
            disabled={loading || (useAnthropic && !anthropicKey)}
            className="w-full bg-[#a3e635] hover:bg-[#bef264] text-black font-display font-bold text-lg py-4 px-6 rounded-2xl flex items-center justify-center space-x-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_0_20px_rgba(163,230,53,0.15)]"
          >
            {loading ? (
              <>
                <Loader2 className="animate-spin" />
                <span>Analyse en cours...</span>
              </>
            ) : (
              <>
                <span>Analyser ce produit</span>
                <ArrowRight size={20} />
              </>
            )}
          </motion.button>
        )}

        {/* Error */}
        {error && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl text-sm flex items-start space-x-3">
            <AlertCircle className="shrink-0 mt-0.5" size={18} />
            <div>
              <p className="font-semibold mb-1">Erreur d'analyse</p>
              <p className="opacity-80">{error}</p>
            </div>
          </motion.div>
        )}

        {/* Results */}
        {result && (
          <motion.div ref={resultRef} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-4 pt-4">
            
            {/* Main Score & Character Card */}
            <div className="bg-white/5 rounded-3xl p-6 mb-6 flex flex-col items-center justify-center relative overflow-hidden">
              <div className="absolute inset-0 opacity-10 pointer-events-none">
                <div className="absolute top-[-50%] left-[-50%] w-[200%] h-[200%] bg-[radial-gradient(circle,rgba(163,230,53,0.3)_0%,transparent_70%)]"></div>
              </div>

              <div className="w-full flex items-center justify-center mb-2 relative">
                <NutriCharacter score={result.score_number || 3} />
              </div>

              <div className="mt-4 text-center z-10 relative">
                <h2 className="text-[#a3e635] font-bold text-lg uppercase tracking-widest">
                  {nutriLabels[result.score_number as keyof typeof nutriLabels] || "Analyse terminée"}
                </h2>
                <p className="text-white/40 text-xs mt-1 uppercase tracking-tighter font-semibold">
                  {result.product_name}
                </p>
              </div>
            </div>

            {/* Nutri-Score Bar */}
            <div className="flex justify-between items-center gap-1 mb-8 w-full">
              {Object.entries({ 
                  A: { score: 1, bg: 'bg-[#008b4c]', fg: 'text-white' }, 
                  B: { score: 2, bg: 'bg-[#85bb2f]', fg: 'text-[#85bb2f]' }, 
                  C: { score: 3, bg: 'bg-[#f8d62e]', fg: 'text-[#f8d62e]' }, 
                  D: { score: 4, bg: 'bg-[#f28920]', fg: 'text-[#f28920]' }, 
                  E: { score: 5, bg: 'bg-[#e63e11]', fg: 'text-[#e63e11]' } 
              }).map(([letter, data]) => {
                const isActive = result.score_number === data.score;
                return (
                  <div 
                    key={letter}
                    className={`flex-1 h-12 flex justify-center items-center font-bold text-xl rounded-lg transition-all ${
                      isActive 
                      ? `${data.bg} text-white ring-4 ring-[#a3e635] ring-offset-4 ring-offset-[#121212] z-10 scale-100` 
                      : `${data.bg}/20 ${data.fg} opacity-40`
                    }`}
                  >
                    {letter}
                  </div>
                );
              })}
            </div>

            {/* Verdict Box */}
            <div className="bg-white/5 border border-white/5 p-5 rounded-3xl mb-8 flex items-start gap-4">
              <div className="w-10 h-10 bg-[#a3e635]/20 flex-shrink-0 rounded-full flex items-center justify-center text-[#a3e635]">
                {result.score_number <= 2 ? <CheckCircle size={20} /> : 
                 result.score_number === 3 ? <AlertCircle size={20} /> : 
                 <XCircle size={20} />}
              </div>
              <div>
                <h3 className="text-xs font-bold uppercase tracking-widest text-[#a3e635] mb-1">Verdict</h3>
                <p className="text-xs leading-relaxed text-white/70">{result.verdict}</p>
                <div className="flex flex-wrap gap-2 mt-3">
                  {result.positive_tags?.map((tag: string, i: number) => (
                    <span key={i} className="text-[9px] px-2 py-1 bg-[#a3e635]/10 text-[#a3e635] rounded-md font-bold uppercase">+{tag}</span>
                  ))}
                  {result.negative_tags?.map((tag: string, i: number) => (
                    <span key={i} className="text-[9px] px-2 py-1 bg-red-500/10 text-red-400 rounded-md font-bold uppercase">-{tag}</span>
                  ))}
                </div>
              </div>
            </div>

            {/* Nutrition Grid */}
            <div className="grid grid-cols-2 gap-4 mb-6">
               {[
                 { label: "Calories", value: `${result.calories_per_100g} kcal`, color: "text-[#a3e635]" },
                 { label: "Sucres", value: `${result.sugar_per_100g}g`, color: getNutrientColor("sugar", result.sugar_per_100g) === "text-white" ? "text-[#a3e635]": getNutrientColor("sugar", result.sugar_per_100g) },
                 { label: "Graisses", value: `${result.fat_per_100g}g`, color: getNutrientColor("fat", result.fat_per_100g) === "text-white" ? "text-[#a3e635]": getNutrientColor("fat", result.fat_per_100g) },
                 { label: "Protéines", value: `${result.protein_per_100g}g`, color: "text-[#a3e635]" }
               ].map((item, i) => (
                 <div key={i} className="bg-white/5 border border-white/5 p-4 rounded-2xl flex flex-col">
                   <div className="text-[10px] uppercase tracking-wider text-white/40 mb-1 font-bold">{item.label}</div>
                   <div className={`text-lg font-bold ${item.color}`}>
                     {item.value} <span className="text-[10px] text-white/20">/100g</span>
                   </div>
                 </div>
               ))}
            </div>

            {/* Transformations & Tags */}
            <div className="bg-white/5 border border-white/5 rounded-3xl p-5 mb-8 flex flex-col space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-widest text-white/70">Produit ultra-transformé ?</h3>
                <span className={`font-bold px-2 py-1 rounded-md text-[9px] uppercase ${result.is_processed ? "bg-red-500/10 text-red-500" : "bg-[#a3e635]/10 text-[#a3e635]"}`}>
                  {result.is_processed ? "Oui" : "Non"}
                </span>
              </div>
            </div>

            {/* Tip */}
            {result.tip && (
              <div className="text-center p-4">
                <p className="text-sm italic text-white/60">💡 {result.tip}</p>
              </div>
            )}

            {/* Reset */}
            <button 
              onClick={() => { setImage(null); setResult(null); }}
              className="w-full bg-[#a3e635] text-[#000] font-black py-4 rounded-2xl uppercase tracking-widest text-sm flex items-center justify-center gap-2 hover:bg-[#b9f05a] transition-colors"
            >
              <RefreshCw size={18} />
              <span>Analyser un autre</span>
            </button>

          </motion.div>
        )}

      </div>
    </div>
  );
}
