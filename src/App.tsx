/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Mic, MicOff, Power, Sparkles, Zap, RotateCcw, AlertCircle } from 'lucide-react';
import { GeminiLiveSession } from './lib/gemini-live-session';

type SessionState = 'disconnected' | 'connecting' | 'listening' | 'speaking';

export default function App() {
  const [state, setState] = useState<SessionState>('disconnected');
  const [error, setError] = useState<string | null>(null);
  const [userVolume, setUserVolume] = useState(0);
  const sessionRef = useRef<GeminiLiveSession | null>(null);

  const toggleConnection = useCallback(async () => {
    if (state === 'disconnected') {
      setError(null);
      try {
        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
          throw new Error('GEMINI_API_KEY is missing. Please add it to your secrets.');
        }

        if (!sessionRef.current) {
          sessionRef.current = new GeminiLiveSession(apiKey, {
            onStateChange: (newState) => {
              setState(newState);
              if (newState === 'disconnected') setUserVolume(0);
            },
            onVolumeChange: (volume) => setUserVolume(volume),
            onError: (err) => {
              console.error(err);
              setError(err.message);
              setState('disconnected');
              setUserVolume(0);
            }
          });
        }
        await sessionRef.current.connect();
      } catch (err: any) {
        setError(err.message || 'Failed to connect');
        setState('disconnected');
        setUserVolume(0);
      }
    } else {
      sessionRef.current?.disconnect();
      setState('disconnected');
      setUserVolume(0);
    }
  }, [state]);

  useEffect(() => {
    return () => {
      sessionRef.current?.disconnect();
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#050505] text-[#E5E5E5] font-sans selection:bg-purple-500/30 flex flex-col justify-between p-8 md:p-16 overflow-hidden relative">
      {/* Aura Background */}
      <motion.div 
        animate={{
          scale: 1 + userVolume * 1.5,
          opacity: 0.05 + userVolume * 0.6,
          rotate: userVolume * 45,
        }}
        transition={{ type: "spring", stiffness: 100, damping: 10 }}
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-[radial-gradient(circle,rgba(168,85,247,0.5)_0%,rgba(59,130,246,0.2)_40%,transparent_70%)] pointer-events-none z-0 blur-[120px]" 
      />
      
      {state === 'speaking' && (
        <motion.div 
          animate={{
            opacity: [0.1, 0.3, 0.1],
            scale: [1, 1.1, 1]
          }}
          transition={{ duration: 2, repeat: Infinity }}
          className="absolute inset-0 bg-purple-500/10 mix-blend-screen pointer-events-none z-0"
        />
      )}

      {/* Grid Overlay */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:40px_40px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_80%)] pointer-events-none" />

      {/* Header */}
      <motion.header
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="z-10 flex justify-between items-start"
      >
        <div className="flex flex-col">
          <h1 className="text-[12px] font-bold tracking-[0.4em] uppercase text-white/40">Nova // Assistant v3.1</h1>
        </div>
        
        <div className="flex items-center gap-2.5 px-4 py-2 border border-white/10 rounded-full bg-white/5 backdrop-blur-md">
          <div className={`w-1.5 h-1.5 rounded-full shadow-[0_0_10px] ${
            state === 'disconnected' ? 'bg-red-500 shadow-red-500' :
            state === 'connecting' ? 'bg-yellow-500 shadow-yellow-500 animate-pulse' :
            'bg-purple-500 shadow-purple-500 shadow-purple-500/50'
          }`} />
          <span className="text-[12px] font-semibold tracking-wider uppercase">
            {state === 'disconnected' ? 'Connection Terminated' : 
             state === 'connecting' ? 'Negotiating Signal...' :
             'Gemini Live Protocol'}
          </span>
        </div>
      </motion.header>

      {/* Main Interface */}
      <main className="flex-grow flex flex-col items-center justify-center z-10 relative">
        <div className="relative flex items-center justify-center">
          {/* Visualizer Rings */}
          <div className={`w-[320px] h-[320px] rounded-full border border-purple-500/30 flex items-center justify-center relative transition-transform duration-700 ${state === 'speaking' ? 'scale-110' : 'scale-100'}`}>
            <div className="w-[260px] h-[260px] rounded-full border-2 border-blue-500/20 flex items-center justify-center">
              {/* Core Orb */}
              <motion.button
                onClick={toggleConnection}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className={`w-[180px] h-[180px] rounded-full flex items-center justify-center shadow-[0_0_80px_rgba(168,85,247,0.6)] transition-all duration-700 ${
                  state === 'disconnected' ? 'bg-gray-800' : 'bg-[radial-gradient(circle_at_30%_30%,#C084FC,#A855F7,#7C3AED)]'
                }`}
              >
                {state === 'connecting' && (
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                className="absolute inset-0 border-t-2 border-yellow-500 rounded-full"
              />
            )}

            <div className={`transition-all duration-500 ${state === 'speaking' ? 'opacity-0 scale-50' : 'opacity-100 scale-100'}`}>
              {state === 'disconnected' ? (
                <Power className="w-full h-full text-white/40" />
              ) : state === 'connecting' ? (
                <div className="flex flex-col items-center gap-2">
                  <RotateCcw className="w-12 h-12 text-white animate-spin" />
                  <span className="text-[10px] font-mono animate-pulse">Syncing...</span>
                </div>
              ) : (
                <Mic className="w-full h-full text-white" />
              )}
            </div>
              </motion.button>
            </div>
          </div>

          {/* Waveform Visualization Overlay (Speaking state) */}
          {state === 'speaking' && (
            <div className="absolute -bottom-24 flex gap-1 items-center h-10">
              {[...Array(9)].map((_, i) => (
                <motion.div
                  key={i}
                  animate={{
                    height: [10, 40, 20, 35, 15],
                  }}
                  transition={{
                    duration: 0.4 + i * 0.05,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                  className={`w-[3px] rounded-full ${i < 7 ? 'bg-gradient-to-b from-purple-500 to-blue-500' : 'bg-white/20'}`}
                />
              ))}
            </div>
          )}
        </div>

        {/* Personality Subtitle */}
        <AnimatePresence mode="wait">
          <motion.p
            key={state}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute top-[480px] w-full text-center text-lg md:text-xl text-white/90 italic font-serif opacity-80"
          >
            {state === 'disconnected' ? '"Wake me up, darling. This silence is killing me."' :
             state === 'connecting' ? '"Hold your breath, I\'m freshening up my logic..." ' :
             state === 'listening' ? '"Go ahead, sweetie. I\'m listening—try to keep it interesting."' :
             '"Oh, honey... one of us has to be the smart one here."'}
          </motion.p>
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="footer z-10 flex justify-between items-end">
        <div className="flex gap-8 md:gap-12">
          <div className="flex flex-col gap-1">
            <span className="text-[10px] text-white/30 uppercase tracking-widest">Tone</span>
            <span className="text-sm font-medium text-white/80">Teasing & Smart</span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[10px] text-white/30 uppercase tracking-widest">Mode</span>
            <span className="text-sm font-medium text-white/80">PCM 16kHz</span>
          </div>
          <div className="flex flex-col gap-1 hidden md:flex">
            <span className="text-[10px] text-white/30 uppercase tracking-widest">Latency</span>
            <span className="text-sm font-medium text-white/80">Low-Latency</span>
          </div>
        </div>

        <div className="text-right text-[10px] text-white/20 font-mono leading-relaxed uppercase">
          SESSION_ID: 0x{Math.floor(Math.random() * 0xFFFFFFFF).toString(16).toUpperCase()}
          <br />
          TOOLS_ACTIVE: BROWSER_EXEC
          <br />
          MODEL: GEMINI-3.1-FLASH
        </div>
      </footer>

      {/* Error Message */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="absolute bottom-32 left-1/2 -translate-x-1/2 w-[90%] max-w-sm bg-red-950/80 border border-red-500/50 backdrop-blur-md p-4 rounded-2xl flex items-start gap-4 z-50 shadow-2xl"
          >
            <AlertCircle className="w-6 h-6 text-red-500 shrink-0" />
            <div className="flex-1">
              <h3 className="font-bold text-red-100 mb-1">System Error</h3>
              <p className="text-sm text-red-200/70">{error}</p>
            </div>
            <button onClick={() => setError(null)} className="text-red-400 hover:text-red-300">
              <Zap className="w-4 h-4 rotate-90" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

