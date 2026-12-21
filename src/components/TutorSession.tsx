import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import { aiService } from '../services/ai/AIService';
import type { AIMessage } from '../services/ai/types';
import { avatarService } from '../services/AvatarService';
import { AnimationStateName } from '../services/animation/AnimationState';
import { voiceSessionManager } from '../services/audio/VoiceSessionManager';
import type { CompanionProfile, SessionMode } from './UI';
import './TutorSession.css';

const MAX_INPUT_LENGTH = 2000;
const quickPrompts = ['Explain this topic simply', 'Give me a hint', 'Quiz me on this'];

const emotionLabels: Record<string, string> = {
  idle: 'At ease',
  listening: 'Listening',
  thinking: 'Thinking',
  speaking: 'Speaking',
  happy: 'Happy',
  confused: 'Thinking it through',
  surprised: 'Surprised',
  curious: 'Curious',
  encouraging: 'Encouraging',
  concerned: 'Supportive',
  proud: 'Milestone reached',
};

interface TutorSessionProps {
  companion: CompanionProfile;
  mode: SessionMode;
  seconds: number;
  onEndSession: () => void;
}

const formatTime = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return minutes + ':' + (remainder < 10 ? '0' : '') + remainder;
};

const createMessage = (role: AIMessage['role'], content: string): AIMessage => ({
  id: typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : String(Date.now()) + '-' + Math.random().toString(36).slice(2, 8),
  role,
  content,
  timestamp: Date.now(),
  language: 'en-US',
});

export const TutorSession = ({ companion, mode, seconds, onEndSession }: TutorSessionProps) => {
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [voiceState, setVoiceState] = useState(voiceSessionManager.snapshot.state);
  const [emotion, setEmotion] = useState('curious');
  const [error, setError] = useState('');
  const [lastReplyWasMock, setLastReplyWasMock] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const statusLabel = useMemo(() => {
    if (isThinking) return 'Thinking through your question';
    if (voiceState === 'listening') return 'Listening to you';
    if (voiceState === 'speaking') return 'Speaking';
    if (voiceState === 'paused') return 'Speech paused';
    if (voiceState === 'error') return 'Voice needs attention';
    return 'Ready to learn';
  }, [isThinking, voiceState]);

  useEffect(() => {
    const unsubscribeState = voiceSessionManager.on('state-changed', ({ state }) => setVoiceState(state));
    const unsubscribeInterim = voiceSessionManager.on('interim-transcript', ({ text }) => setDraft(text));
    const unsubscribeFinal = voiceSessionManager.on('final-transcript', ({ text }) => {
      setDraft((current) => current.includes(text) ? current : (current ? (current + ' ' + text).trim() : text));
    });
    const unsubscribeError = voiceSessionManager.on('error', ({ error: voiceError }) => setError(voiceError.message));
    return () => {
      unsubscribeState();
      unsubscribeInterim();
      unsubscribeFinal();
      unsubscribeError();
      aiService.cancel();
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isThinking]);

  const handleSend = useCallback(async (value?: string) => {
    const content = (value ?? draft).trim();
    if (!content || isThinking) return;

    const userMessage = createMessage('user', content);
    const history = messages.slice(-10);
    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setDraft('');
    setError('');
    setIsThinking(true);
    setEmotion('curious');
    avatarService.avatar?.animationController.setState(AnimationStateName.Thinking);
    avatarService.avatar?.animationController.setEmotion('curious');

    try {
      const response = await aiService.sendMessage({
        companionId: companion.id,
        companionName: companion.name,
        mode,
        language: 'en-US',
        learningLanguage: 'en-US',
        userInput: content,
        messages: history,
      });
      const assistantMessage = createMessage('assistant', response.text);
      assistantMessage.metadata = {
        emotion: response.suggestedAvatarState,
        mock: Boolean(response.mock),
        intent: response.educationalIntent,
      };
      setMessages([...nextMessages, assistantMessage]);
      setEmotion(response.suggestedAvatarState);
      setLastReplyWasMock(Boolean(response.mock));
      avatarService.avatar?.animationController.setEmotion(response.suggestedAvatarState);
      if (response.text) void voiceSessionManager.speak(response.text);
    } catch (sendError) {
      const message = sendError instanceof Error ? sendError.message : 'The tutor could not answer right now.';
      setError(message === 'cancelled' ? 'The request was cancelled.' : message);
      avatarService.avatar?.animationController.setEmotion('concerned');
      setEmotion('concerned');
    } finally {
      setIsThinking(false);
    }
  }, [companion.id, companion.name, draft, isThinking, messages, mode]);

  const handleMic = useCallback(() => {
    setError('');
    if (voiceState === 'listening') voiceSessionManager.stopListening();
    else void voiceSessionManager.startListening('en-US');
  }, [voiceState]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void handleSend();
  };

  const handleComposerKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void handleSend();
    }
  };

  const showWelcome = messages.length === 0;

  return (
    <div className="experience-shell active-session-shell tutor-session-root">
      <header className="tutor-topbar">
        <div className="tutor-identity">
          <div className="tutor-brand-mark" aria-hidden="true">A</div>
          <div>
            <strong>Astheria</strong>
            <span>{companion.name} · {mode} session</span>
          </div>
        </div>
        <div className="tutor-topbar-actions">
          <span className="tutor-session-clock">{formatTime(seconds)}</span>
          <button type="button" className="tutor-end-button" onClick={onEndSession}>End session</button>
        </div>
      </header>

      <main className="tutor-workspace">
        <section className="tutor-stage" aria-label="Your AI tutor">
          <div className="tutor-stage-wash" />
          <div className="tutor-stage-top">
            <div className="tutor-live-state">
              <span className="tutor-live-dot" />
              <div>
                <strong>{companion.name}</strong>
                <span>{statusLabel}</span>
              </div>
            </div>
            <span className="tutor-mood-pill">{emotionLabels[emotion] || 'Present'}</span>
          </div>

          <div className="tutor-stage-caption" aria-live="polite">
            <span>{companion.name}</span>
            <p>{isThinking ? 'Let me think that through.' : voiceState === 'listening' ? 'I am listening. Take your time.' : voiceState === 'speaking' ? 'Here is how I would explain it.' : 'Ask a question and we will work through it together.'}</p>
          </div>

          <div className="tutor-stage-hint">
            <span className="tutor-orbit-dot" />
            <span>Expressions respond to the lesson, not just the voice state</span>
          </div>
        </section>

        <aside className="tutor-chat-panel" aria-label="Tutor conversation">
          <div className="tutor-chat-header">
            <div>
              <span className="tutor-chat-eyebrow">YOUR LEARNING SPACE</span>
              <h2>Conversation</h2>
              <p>Ask, explore, and practise at your pace.</p>
            </div>
            <span className="tutor-mode-chip">{mode}</span>
          </div>

          <div className="tutor-messages" aria-live="polite" aria-relevant="additions text">
            {showWelcome && (
              <div className="tutor-welcome">
                <span className="tutor-welcome-icon" aria-hidden="true">✦</span>
                <h3>What are we learning today?</h3>
                <p>Start with a question, a topic you find difficult, or a quick practice prompt.</p>
                <div className="tutor-prompt-list">
                  {quickPrompts.map((prompt) => (
                    <button type="button" key={prompt} onClick={() => setDraft(prompt)}>
                      {prompt}
                      <span aria-hidden="true">↗</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((message) => {
              const isUser = message.role === 'user';
              return (
                <article key={message.id} className={'tutor-message ' + (isUser ? 'tutor-message-user' : 'tutor-message-assistant')}>
                  <div className="tutor-message-meta">
                    <strong>{isUser ? 'You' : companion.name}</strong>
                    {!isUser && message.metadata?.emotion && <span>{emotionLabels[String(message.metadata.emotion)] || 'Tutor response'}</span>}
                    {!isUser && message.metadata?.mock && <span className="tutor-demo-tag">Demo</span>}
                  </div>
                  <p>{message.content}</p>
                </article>
              );
            })}

            {isThinking && (
              <div className="tutor-thinking" role="status">
                <span /><span /><span />
                <small>{companion.name} is thinking</small>
              </div>
            )}
            {error && <p className="tutor-error" role="alert">{error}</p>}
            <div ref={messagesEndRef} />
          </div>

          {lastReplyWasMock && (
            <p className="tutor-demo-note">Preview mode is active. Add an OpenRouter key in Vercel to enable live AI answers.</p>
          )}

          <form className="tutor-composer" onSubmit={handleSubmit}>
            <button
              type="button"
              className={'tutor-mic-button ' + (voiceState === 'listening' ? 'is-listening' : '')}
              onClick={handleMic}
              aria-label={voiceState === 'listening' ? 'Stop listening' : 'Start voice input'}
              aria-pressed={voiceState === 'listening'}
              title={voiceState === 'listening' ? 'Stop listening' : 'Speak your question'}
            >
              {voiceState === 'listening' ? '■' : '●'}
            </button>
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={handleComposerKeyDown}
              rows={1}
              maxLength={MAX_INPUT_LENGTH}
              placeholder={voiceState === 'listening' ? 'Listening… your words will appear here' : 'Message your tutor…'}
              aria-label="Message your tutor"
            />
            <button className="tutor-send-button" type="submit" disabled={!draft.trim() || isThinking}>
              <span aria-hidden="true">↑</span>
              <span className="tutor-send-label">Send</span>
            </button>
          </form>
          <div className="tutor-chat-footer">
            <span>Enter to send · Shift + Enter for a new line</span>
            <button type="button" onClick={() => voiceSessionManager.cancelSpeech()} disabled={voiceState !== 'speaking' && voiceState !== 'paused'}>Stop voice</button>
          </div>
        </aside>
      </main>
    </div>
  );
};
