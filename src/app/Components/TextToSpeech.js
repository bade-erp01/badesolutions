// 'use client';

// import { useEffect, useState, useRef } from 'react';
// import {
//   SparklesIcon,
//   PlayIcon,
//   PauseIcon,
//   StopIcon,
//   PlayPauseIcon,
// } from '@heroicons/react/24/outline';

// export default function TextToSpeechPlayer({ text }) {
//   const [voices, setVoices] = useState([]);
//   const [selectedVoice, setSelectedVoice] = useState(null);
//   const [isSpeaking, setIsSpeaking] = useState(false);
//   const [isPaused, setIsPaused] = useState(false);

//   const [pitch, setPitch] = useState(1.0);
//   const [rate, setRate] = useState(0.9);
//   const [volume, setVolume] = useState(1.0);

//   const utteranceRef = useRef(null);

//   // Load settings from localStorage
//   useEffect(() => {
//     const savedSettings = JSON.parse(localStorage.getItem('ttsSettings'));
//     if (savedSettings) {
//       setPitch(savedSettings.pitch);
//       setRate(savedSettings.rate);
//       setVolume(savedSettings.volume);
//       setSelectedVoice(savedSettings.voice || null);
//     }
//   }, []);

//   // Load voices
//   useEffect(() => {
//     if ('speechSynthesis' in window) {
//       const loadVoices = () => {
//         const availableVoices = window.speechSynthesis.getVoices();
//         setVoices(availableVoices);

//         const preferredVoice =
//           availableVoices.find((v) =>
//             v.name.toLowerCase().includes('google uk english')
//           ) ||
//           availableVoices.find(
//             (v) =>
//               v.lang === 'en-NG' ||
//               v.name.toLowerCase().includes('nigerian') ||
//               v.name.toLowerCase().includes('nigeria')
//           ) ||
//           availableVoices.find((v) => v.lang.startsWith('en-'));

//         setSelectedVoice((prev) => prev || preferredVoice || null);
//       };

//       loadVoices();
//       if (voices.length === 0) {
//         window.speechSynthesis.onvoiceschanged = loadVoices;
//       }
//     } else {
//       console.error('Web Speech API not supported in this browser.');
//     }
//   }, []);

//   // Save settings to localStorage
//   useEffect(() => {
//     localStorage.setItem(
//       'ttsSettings',
//       JSON.stringify({
//         pitch,
//         rate,
//         volume,
//         voice: selectedVoice,
//       })
//     );
//   }, [pitch, rate, volume, selectedVoice]);

//   const playAudio = () => {
//     if (!('speechSynthesis' in window)) return;

//     window.speechSynthesis.cancel();

//     const utterance = new SpeechSynthesisUtterance(text);
//     utterance.voice = selectedVoice;
//     utterance.lang = selectedVoice?.lang || 'en-US';
//     utterance.pitch = pitch;
//     utterance.rate = rate;
//     utterance.volume = volume;

//     utterance.onstart = () => {
//       setIsSpeaking(true);
//       setIsPaused(false);
//     };
//     utterance.onend = () => {
//       setIsSpeaking(false);
//       setIsPaused(false);
//     };

//     utteranceRef.current = utterance;
//     window.speechSynthesis.speak(utterance);
//   };

//   const pauseAudio = () => {
//     if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
//       window.speechSynthesis.pause();
//       setIsPaused(true);
//     }
//   };

//   const resumeAudio = () => {
//     if (window.speechSynthesis.paused) {
//       window.speechSynthesis.resume();
//       setIsPaused(false);
//     }
//   };

//   const stopAudio = () => {
//     window.speechSynthesis.cancel();
//     setIsSpeaking(false);
//     setIsPaused(false);
//   };

//   return (
//     <div className="p-6 bg-gradient-to-br from-yellow-50 to-white rounded-sm shadow-lg max-w-md mx-auto space-y-6 border border-yellow-200">
//       <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
//         Bade Assist <SparklesIcon className="h-5 w-5 text-yellow-500" />
//       </h2>

//       <div className="text-sm text-gray-700">
//         <strong>Current Voice:</strong>{' '}
//         {selectedVoice?.name || 'None selected'}
//       </div>

//       <select
//         className="w-full p-2 border border-gray-300 rounded-md bg-white text-sm"
//         value={selectedVoice?.name || ''}
//         onChange={(e) => {
//           const voice = voices.find((v) => v.name === e.target.value);
//           setSelectedVoice(voice);
//         }}
//       >
//         {voices.map((voice) => (
//           <option key={voice.name} value={voice.name}>
//             {voice.name} ({voice.lang})
//           </option>
//         ))}
//       </select>

//       <div className="flex gap-3 justify-center">
//         <span
//           onClick={playAudio}
//           disabled={isSpeaking && !isPaused}
//           className="bg-yellow-400 hover:bg-yellow-500 text-white p-2 rounded-full disabled:opacity-50"
//         >
//           <PlayIcon className="h-6 w-6" />
//         </span>
//         <span
//           onClick={pauseAudio}
//           disabled={!isSpeaking || isPaused}
//           className="bg-yellow-400 hover:bg-yellow-500 text-white p-2 rounded-full disabled:opacity-50"
//         >
//           <PauseIcon className="h-6 w-6" />
//         </span>
//         <span
//           onClick={resumeAudio}
//           disabled={!isPaused}
//           className="bg-yellow-400 hover:bg-yellow-500 text-white p-2 rounded-full disabled:opacity-50"
//         >
//           <PlayPauseIcon className="h-6 w-6" />
//         </span>
//         <span
//           onClick={stopAudio}
//           disabled={!isSpeaking}
//           className="bg-yellow-400 hover:bg-yellow-500 text-white p-2 rounded-full disabled:opacity-50"
//         >
//           <StopIcon className="h-6 w-6" />
//         </span>
//       </div>

//       <div className="space-y-4 text-sm">
//         <label>
//           <span className="block mb-1">Pitch: {pitch.toFixed(1)}</span>
//           <input
//             type="range"
//             min="0"
//             max="2"
//             step="0.1"
//             value={pitch}
//             onChange={(e) => setPitch(parseFloat(e.target.value))}
//             className="w-full"
//           />
//         </label>

//         <label>
//           <span className="block mb-1">Rate: {rate.toFixed(1)}</span>
//           <input
//             type="range"
//             min="0.5"
//             max="2"
//             step="0.1"
//             value={rate}
//             onChange={(e) => setRate(parseFloat(e.target.value))}
//             className="w-full"
//           />
//         </label>

//         <label>
//           <span className="block mb-1">Volume: {volume.toFixed(1)}</span>
//           <input
//             type="range"
//             min="0"
//             max="1"
//             step="0.1"
//             value={volume}
//             onChange={(e) => setVolume(parseFloat(e.target.value))}
//             className="w-full"
//           />
//         </label>
//       </div>
//     </div>
//   );
// }





'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from "@/components/ui/button";
import { FileText, Loader2, Square } from "lucide-react";
import api from "@/lib/api";

// "Read summary": with `customerId`, reads the customer's briefing from the backend
// (GET /api/customer/:id/briefing, lib/customers/briefing.js: what they buy, how often, what they
// owe and how overdue, credit used, stage, visit days, tickets, returns, birthday, advice);
// `text` is read while it loads or if it can't be loaded.
export default function TextToSpeechTrigger({ text, customerId }) {
  const [voice, setVoice] = useState(null);
  const [briefing, setBriefing] = useState("");
  const [state, setState] = useState("idle"); // idle | loading | playing
  const audioRef = useRef(null);
  const noVoiceRef = useRef(false); // the backend voice (Azure Speech, Jenny) isn't set up: don't ask again

  useEffect(() => () => { audioRef.current?.pause(); }, []);

  useEffect(() => {
    if (!customerId) return undefined;
    let live = true;
    api.get(`/api/customer/${encodeURIComponent(customerId)}/briefing`).then((r) => {
      if (live && r.ok && r.data?.text) setBriefing(r.data.text);
    });
    return () => { live = false; };
  }, [customerId]);

  useEffect(() => {
    if ('speechSynthesis' in window) {
      const loadVoices = () => {
      const voices = window.speechSynthesis.getVoices();

      // a Nigerian woman's voice: Microsoft Ezinne (Edge, Windows/Android with the Nigerian voice
      // installed); else another Nigerian English voice that isn't the man's (Abeo); else the
      // nearest woman's English voice the device has (Chrome has no Nigerian voice)
      const name = (v) => v.name.toLowerCase();
      const isNg = (v) => String(v.lang).replace("_", "-").toLowerCase() === "en-ng" || name(v).includes("nigeria");
      const female = ["ezinne", "female", "zira", "libby", "sonia", "maisie", "hazel", "susan", "aria", "jenny", "leah", "luna", "samantha", "karen", "moira", "tessa", "serena", "victoria"];
      const isFemale = (v) => female.some((n) => name(v).includes(n));
      const male = ["abeo", "male", "david", "mark", "george", "ryan", "guy", "thomas", "daniel", "william"];
      const isMale = (v) => !isFemale(v) && male.some((n) => name(v).includes(n));
      const en = voices.filter((v) => String(v.lang).toLowerCase().startsWith("en"));
      const preferredVoice =
        en.find((v) => name(v).includes("ezinne")) ||
        en.find((v) => isNg(v) && isFemale(v)) ||
        en.find((v) => isNg(v) && !isMale(v)) ||
        en.find((v) => name(v).includes("google uk english female")) ||
        en.find((v) => /^en-(gb|za|ke|gh)/i.test(String(v.lang).replace("_", "-")) && isFemale(v)) ||
        en.find((v) => isFemale(v)) ||
        en.find((v) => !isMale(v)) ||
        en[0];

      setVoice(preferredVoice || null);
    };

      loadVoices();
      if (speechSynthesis.onvoiceschanged !== undefined) {
        speechSynthesis.onvoiceschanged = loadVoices;
      }
    }
  }, []);

  // the browser's own voice (Ezinne in Edge, else the nearest woman's English voice)
  const speakInBrowser = () => {
    if (!('speechSynthesis' in window) || !voice) return;

    const utterance = new SpeechSynthesisUtterance(briefing || text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = 0.9;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    window.speechSynthesis.cancel(); // Stop any current speech
    window.speechSynthesis.speak(utterance);
  };

  const stop = () => {
    audioRef.current?.pause();
    audioRef.current = null;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setState("idle");
  };

  // the briefing read aloud in Jenny's voice (backend GET /api/customer/:id/briefing/audio, Azure Speech);
  // the browser's voice when that isn't set up or doesn't answer
  const speakText = async () => {
    if (state !== "idle") return stop();
    if (!customerId || noVoiceRef.current) return speakInBrowser();
    setState("loading");
    const r = await api.get(`/api/customer/${encodeURIComponent(customerId)}/briefing/audio`);
    if (!r.ok || !r.data?.audio) {
      if (r.data?.fallback && /isn't set up/.test(r.data?.error || "")) noVoiceRef.current = true;
      setState("idle");
      return speakInBrowser();
    }
    const audio = new Audio(`data:${r.data.type || "audio/mpeg"};base64,${r.data.audio}`);
    audioRef.current = audio;
    audio.onended = () => { if (audioRef.current === audio) { audioRef.current = null; setState("idle"); } };
    try {
      await audio.play();
      setState("playing");
    } catch {
      audioRef.current = null;
      setState("idle");
      speakInBrowser();
    }
  };

  return (
    <Button
            variant="ghost"
            size="sm"
            type="button"
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
            onClick={speakText}
          >
            {state === "loading" ? <Loader2 className="w-4 h-4 animate-spin" /> : state === "playing" ? <Square className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
            <span className="text-xs">{state === "loading" ? "Preparing…" : state === "playing" ? "Stop" : "Read Summary"}</span>
    </Button>
  );
}
