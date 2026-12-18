import React, { useEffect, useRef, useState } from 'react';
import { replyToMessage, greeting } from '../chat/chat';
import type { ChatContext } from '../chat/chat';

interface Msg {
  role: 'user' | 'model';
  text: string;
}

export default function ChatPanel({ context }: { context: ChatContext }) {
  const [messages, setMessages] = useState<Msg[]>([{ role: 'model', text: greeting().text }]);
  const [chips, setChips] = useState<string[]>(greeting().chips);
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const ctxRef = useRef(context);
  ctxRef.current = context;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages]);

  const send = (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    setMessages((prev) => [...prev, { role: 'user', text }]);
    setInput('');
    const reply = replyToMessage(text, ctxRef.current);
    setMessages((prev) => [...prev, { role: 'model', text: reply.text }]);
    setChips(reply.chips);
  };

  return (
    <div className="flex h-full min-h-[420px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center gap-3 bg-slate-900 px-4 py-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-400 text-sm font-black text-slate-900">?</div>
        <div>
          <div className="text-sm font-bold text-white">Kurswahl-Assistent</div>
          <div className="text-[11px] text-slate-400">Prüft lokal gegen die Emmy-Tabelle – kein Server, kein Schlüssel</div>
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-3 sm:p-4">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-sm ${
                m.role === 'user'
                  ? 'rounded-br-md bg-slate-900 text-white'
                  : 'rounded-bl-md border border-slate-200 bg-white text-slate-800'
              }`}
            >
              {m.text}
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>

      {chips.length > 0 && (
        <div className="no-print flex gap-2 overflow-x-auto border-t border-slate-100 bg-white px-3 py-2 scrollbar-hide">
          {chips.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => send(c)}
              className="min-h-[36px] shrink-0 whitespace-nowrap rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1.5 text-[13px] font-semibold text-blue-800 transition-transform active:scale-95"
            >
              {c}
            </button>
          ))}
        </div>
      )}

      <form
        className="no-print flex items-center gap-2 border-t border-slate-200 bg-white p-3"
        onSubmit={(e) => { e.preventDefault(); send(input); }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Frage stellen, z. B. „Kann ich Chemie als LK nehmen?“"
          className="min-h-[48px] min-w-0 flex-1 rounded-full border border-slate-200 bg-slate-50 px-4 text-[15px] text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
          aria-label="Frage an den Assistenten"
        />
        <button
          type="submit"
          disabled={!input.trim()}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white shadow-md transition-all enabled:active:scale-90 disabled:opacity-30"
          aria-label="Senden"
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="h-5 w-5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 12 3.27 3.13a59.77 59.77 0 0 1 18.46 8.87A59.77 59.77 0 0 1 3.27 20.87L6 12Zm0 0h7.5" />
          </svg>
        </button>
      </form>
    </div>
  );
}
