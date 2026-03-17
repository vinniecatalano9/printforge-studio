import { useState, useRef, useEffect } from 'react';
import { Send, Sparkles } from 'lucide-react';
import { useProject } from '../context/ProjectContext';

function formatTime(ts) {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function TypingIndicator() {
  return (
    <div className="flex items-start gap-3 px-4">
      <div className="w-7 h-7 rounded-lg bg-accent/20 flex items-center justify-center flex-shrink-0 mt-0.5">
        <Sparkles size={14} className="text-accent" />
      </div>
      <div className="bg-base-100 rounded-2xl rounded-tl-md px-4 py-3">
        <div className="flex gap-1.5 items-center h-4">
          <span className="typing-dot w-1.5 h-1.5 rounded-full bg-txt-secondary" />
          <span className="typing-dot w-1.5 h-1.5 rounded-full bg-txt-secondary" />
          <span className="typing-dot w-1.5 h-1.5 rounded-full bg-txt-secondary" />
        </div>
      </div>
    </div>
  );
}

function MessageBubble({ message }) {
  const isUser = message.role === 'user';

  return (
    <div className={`flex items-start gap-3 px-4 ${isUser ? 'flex-row-reverse' : ''}`}>
      {!isUser && (
        <div className="w-7 h-7 rounded-lg bg-accent/20 flex items-center justify-center flex-shrink-0 mt-0.5">
          <Sparkles size={14} className="text-accent" />
        </div>
      )}
      <div className={`max-w-[85%] ${isUser ? 'ml-auto' : ''}`}>
        <div
          className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
            isUser
              ? 'bg-accent text-white rounded-tr-md'
              : 'bg-base-100 text-txt rounded-tl-md'
          }`}
        >
          {message.content}
        </div>
        <p className={`text-[10px] text-txt-muted mt-1 ${isUser ? 'text-right' : ''} px-1`}>
          {formatTime(message.timestamp)}
        </p>
      </div>
    </div>
  );
}

function SuggestionChips({ suggestions, onSelect }) {
  if (!suggestions?.length) return null;
  return (
    <div className="flex flex-wrap gap-2 px-4 mt-1">
      {suggestions.map((s, i) => (
        <button
          key={i}
          onClick={() => onSelect(s)}
          className="text-xs px-3 py-1.5 rounded-full border border-base-300 text-txt-secondary
                     hover:border-accent hover:text-accent transition-colors duration-150"
        >
          {s}
        </button>
      ))}
    </div>
  );
}

export default function ChatPanel() {
  const { state, sendMessage } = useProject();
  const [input, setInput] = useState('');
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const { messages } = state.chatState;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, state.isTyping]);

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed) return;
    sendMessage(trimmed);
    setInput('');
    inputRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSuggestion = (text) => {
    sendMessage(text);
  };

  // Get suggestions from the last system message
  const lastSystemMsg = [...messages].reverse().find(m => m.role === 'system');
  const suggestions = lastSystemMsg?.suggestions || [];

  return (
    <div className="flex flex-col h-full bg-base-50">
      {/* Header */}
      <div className="flex items-center gap-3 px-5 py-4 border-b border-base-300/50">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-accent to-accent-hover flex items-center justify-center">
          <Sparkles size={16} className="text-white" />
        </div>
        <div>
          <h2 className="font-heading font-semibold text-sm text-txt">PrintForge Studio</h2>
          <p className="text-[11px] text-txt-muted">Design assistant</p>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto custom-scroll py-4 space-y-4">
        {messages.map((msg) => (
          <MessageBubble key={msg.id} message={msg} />
        ))}
        {state.isTyping && <TypingIndicator />}
        {!state.isTyping && suggestions.length > 0 && (
          <SuggestionChips suggestions={suggestions} onSelect={handleSuggestion} />
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="px-4 pb-4 pt-2">
        <div className="flex items-end gap-2 bg-base-200 rounded-2xl border border-base-300/50 focus-within:border-accent/50 transition-colors duration-150">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Describe your mail piece…"
            rows={1}
            className="flex-1 bg-transparent text-sm text-txt placeholder:text-txt-muted resize-none px-4 py-3 outline-none max-h-32 min-h-[44px]"
            style={{ fieldSizing: 'content' }}
          />
          <button
            onClick={handleSend}
            disabled={!input.trim()}
            className="p-2.5 mr-1.5 mb-1.5 rounded-xl bg-accent hover:bg-accent-hover disabled:opacity-30 disabled:hover:bg-accent
                       text-white transition-all duration-150 flex-shrink-0"
          >
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
