// FR9 WebRTC Video Calls + FR10 Sign Translation + FR11 Live Lecture Captions + FR12 Social Captions
import React, { useEffect, useRef, useState } from 'react';
import { Copy, Mic, MicOff, Phone, PhoneOff, Video, VideoOff } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { SignIllustration } from '../../components/ui/SignIllustration.tsx';
import { FeedbackBanner, StatusLabel } from '../../components/ui/Primitives.tsx';
import type { UserProfileDto } from '../../shared/dto.ts';

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const QUICK_REPLIES = [
  'Please speak a little slower.',
  'Could you repeat that last sentence?',
  'Yes, I understand clearly. Thank you!',
  'Let us switch to written chat for names and numbers.',
];

export const CommsHub: React.FC<{ profile: UserProfileDto | null }> = ({ profile }) => {
  const [tab, setTab] = useState<'captions' | 'translate' | 'video'>('captions');
  const [mode, setMode] = useState<'lecture' | 'social'>('lecture');
  const [roomCode, setRoomCode] = useState('cairo-esl-101');
  const [language, setLanguage] = useState('en-US');
  const [captionSize, setCaptionSize] = useState(profile?.captionFontSize ?? 22);
  const [listening, setListening] = useState(false);
  const [captions, setCaptions] = useState<Array<{ speaker: string; text: string; at: string }>>([]);
  const [manualText, setManualText] = useState('');
  const [peers, setPeers] = useState<Array<{ userId: string; displayName: string }>>([]);
  const [wsConnected, setWsConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const recRef = useRef<SpeechRecognitionInstance | null>(null);

  // Translation state
  const [translateInput, setTranslateInput] = useState('Salam please help doctor');
  const [signSequence, setSignSequence] = useState<Array<{ token: string; found: boolean; term: string; termAr: string; gestureKey: string; guide: string }>>([]);
  const [translateBusy, setTranslateBusy] = useState(false);

  // Video call state (WebRTC preview + WS signaling)
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const [callState, setCallState] = useState<'idle' | 'ringing' | 'incoming' | 'active'>('idle');
  const [incomingFrom, setIncomingFrom] = useState<string | null>(null);
  const [camOn, setCamOn] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [banner, setBanner] = useState<{ tone: 'success' | 'error' | 'info'; msg: string } | null>(null);

  // Connect WebSocket room
  useEffect(() => {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      setWsConnected(true);
      ws.send(
        JSON.stringify({
          type: 'room:join',
          roomCode,
          userId: profile?.uid ?? `guest-${Math.random().toString(36).slice(2, 7)}`,
          displayName: profile?.displayName ?? 'Guest Participant',
        }),
      );
    };

    ws.onclose = () => setWsConnected(false);

    ws.onmessage = async (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as Record<string, unknown>;
        if (msg['type'] === 'presence:update') {
          setPeers((msg['peers'] as Array<{ userId: string; displayName: string }>) || []);
        } else if (msg['type'] === 'caption:line') {
          setCaptions((prev) => [
            ...prev.slice(-49),
            {
              speaker: String(msg['speaker'] ?? 'Speaker'),
              text: String(msg['text'] ?? ''),
              at: String(msg['at'] ?? new Date().toISOString()),
            },
          ]);
        } else if (msg['type'] === 'rtc:call-invite') {
          setIncomingFrom(String(msg['fromName'] ?? 'Participant'));
          setCallState('incoming');
        } else if (msg['type'] === 'rtc:call-end' || msg['type'] === 'rtc:call-reject') {
          endCall(false);
        } else if (msg['type'] === 'rtc:offer' && pcRef.current) {
          await pcRef.current.setRemoteDescription(new RTCSessionDescription(msg['sdp'] as RTCSessionDescriptionInit));
          const ans = await pcRef.current.createAnswer();
          await pcRef.current.setLocalDescription(ans);
          ws.send(JSON.stringify({ type: 'rtc:answer', sdp: ans }));
        } else if (msg['type'] === 'rtc:answer' && pcRef.current) {
          await pcRef.current.setRemoteDescription(new RTCSessionDescription(msg['sdp'] as RTCSessionDescriptionInit));
        } else if (msg['type'] === 'rtc:ice' && pcRef.current && msg['candidate']) {
          await pcRef.current.addIceCandidate(new RTCIceCandidate(msg['candidate'] as RTCIceCandidateInit));
        }
      } catch {
        // ignore malformed WS frames
      }
    };

    return () => {
      ws.close();
      recRef.current?.stop();
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      pcRef.current?.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomCode, profile?.uid]);

  const sendCaptionLine = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'caption:line', text: clean, language }));
    } else {
      setCaptions((prev) => [...prev, { speaker: profile?.displayName ?? 'You', text: clean, at: new Date().toISOString() }]);
    }
  };

  const toggleSpeech = () => {
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }
    const SpeechCtor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionInstance; webkitSpeechRecognition?: new () => SpeechRecognitionInstance })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionInstance }).webkitSpeechRecognition;

    if (!SpeechCtor) {
      setBanner({
        tone: 'info',
        msg: 'Your browser does not support Web Speech API live transcription. You can still type and broadcast real-time captions below.',
      });
      return;
    }

    const rec = new SpeechCtor();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = language;
    rec.onresult = (ev) => {
      const idx = ev.results.length - 1;
      const line = ev.results[idx]?.[0]?.transcript;
      if (line) sendCaptionLine(line);
    };
    rec.onerror = (ev) => {
      setBanner({ tone: 'error', msg: `Microphone transcription error: ${ev.error}` });
      setListening(false);
    };
    rec.onend = () => setListening(false);
    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setBanner({ tone: 'error', msg: 'Could not access microphone for live captions.' });
    }
  };

  const saveTranscript = async () => {
    if (!profile) {
      setBanner({ tone: 'info', msg: 'Sign in to save caption transcripts to PostgreSQL.' });
      return;
    }
    try {
      await api.post('/api/communication/captions', { roomCode, mode, language, transcript: captions });
      setBanner({ tone: 'success', msg: 'Caption transcript saved to your account history.' });
    } catch (err) {
      setBanner({ tone: 'error', msg: err instanceof Error ? err.message : 'Save failed.' });
    }
  };

  const runTextToSign = async (e: React.FormEvent) => {
    e.preventDefault();
    setTranslateBusy(true);
    setBanner(null);
    try {
      const res = await api.post<{
        sequence: typeof signSequence;
        note: string;
      }>('/api/communication/translate', {
        direction: 'text_to_sign',
        text: translateInput,
      });
      setSignSequence(res.sequence);
      setBanner({ tone: 'info', msg: res.note });
    } catch (err) {
      setBanner({ tone: 'error', msg: err instanceof Error ? err.message : 'Translation failed.' });
    } finally {
      setTranslateBusy(false);
    }
  };

  const prepareMediaAndPeer = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    localStreamRef.current = stream;
    if (localVideoRef.current) localVideoRef.current.srcObject = stream;

    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    stream.getTracks().forEach((track) => pc.addTrack(track, stream));
    pc.ontrack = (ev) => {
      if (remoteVideoRef.current && ev.streams[0]) {
        remoteVideoRef.current.srcObject = ev.streams[0];
      }
    };
    pc.onicecandidate = (ev) => {
      if (ev.candidate && wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'rtc:ice', candidate: ev.candidate }));
      }
    };
    pcRef.current = pc;
    return pc;
  };

  const startCall = async () => {
    try {
      const pc = await prepareMediaAndPeer();
      wsRef.current?.send(JSON.stringify({ type: 'rtc:call-invite' }));
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      wsRef.current?.send(JSON.stringify({ type: 'rtc:offer', sdp: offer }));
      setCallState('ringing');
    } catch {
      setBanner({ tone: 'error', msg: 'Camera/microphone permission is required to start a WebRTC video call.' });
    }
  };

  const acceptCall = async () => {
    try {
      await prepareMediaAndPeer();
      wsRef.current?.send(JSON.stringify({ type: 'rtc:call-accept' }));
      setCallState('active');
    } catch {
      setBanner({ tone: 'error', msg: 'Could not access camera/microphone.' });
    }
  };

  const endCall = (notify = true) => {
    if (notify) wsRef.current?.send(JSON.stringify({ type: 'rtc:call-end' }));
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    pcRef.current?.close();
    pcRef.current = null;
    setCallState('idle');
    setIncomingFrom(null);
  };

  const toggleCam = () => {
    const track = localStreamRef.current?.getVideoTracks()[0];
    if (track) {
      track.enabled = !track.enabled;
      setCamOn(track.enabled);
    }
  };

  const toggleMic = () => {
    const track = localStreamRef.current?.getAudioTracks()[0];
    if (track) {
      track.enabled = !track.enabled;
      setMicOn(track.enabled);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#193653]">Communication, Calls & Captions</h1>
        <p className="text-sm text-[#4C627A] mt-1">
          Real-time WebSocket room <span className="font-mono-num font-semibold">{roomCode}</span> ·{' '}
          <StatusLabel tone={wsConnected ? 'success' : 'warning'} label={wsConnected ? `${peers.length} connected` : 'Reconnecting'} />
        </p>
      </div>

      {banner && <FeedbackBanner tone={banner.tone} message={banner.msg} onDismiss={() => setBanner(null)} />}

      <div className="flex items-center gap-1 p-1 bg-[#E8F1F7] rounded-xl overflow-x-auto">
        {[
          { id: 'captions', label: 'Live Lecture & Social Captions' },
          { id: 'translate', label: 'Text ↔ Sign Translation' },
          { id: 'video', label: 'WebRTC Video Calls' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap shrink-0 ${
              tab === t.id ? 'bg-white text-[#193653] shadow-sm' : 'text-[#4C627A]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'captions' && (
        <div className="rounded-2xl border border-[#D5DFEA] bg-white p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex gap-1 p-1 bg-[#F4F6F8] rounded-lg border border-[#D5DFEA]">
                <button type="button" onClick={() => setMode('lecture')} className={`px-3 py-1 text-xs font-semibold rounded cursor-pointer ${mode === 'lecture' ? 'bg-[#193653] text-white' : 'text-[#4C627A]'}`}>Lecture Mode</button>
                <button type="button" onClick={() => setMode('social')} className={`px-3 py-1 text-xs font-semibold rounded cursor-pointer ${mode === 'social' ? 'bg-[#193653] text-white' : 'text-[#4C627A]'}`}>Social Mode</button>
              </div>
              <input
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value)}
                aria-label="Caption room code"
                className="rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-xs font-mono-num w-36"
              />
              <select value={language} onChange={(e) => setLanguage(e.target.value)} aria-label="Speech language" className="rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs bg-white">
                <option value="en-US">English (US)</option>
                <option value="ar-EG">Arabic (Egypt)</option>
              </select>
            </div>
            <div className="flex items-center gap-3">
              <label className="text-xs text-[#4C627A] flex items-center gap-2">
                Size: {captionSize}px
                <input type="range" min={16} max={34} value={captionSize} onChange={(e) => setCaptionSize(Number(e.target.value))} className="w-24 accent-[#218C83]" />
              </label>
              <button
                type="button"
                onClick={toggleSpeech}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white cursor-pointer ${
                  listening ? 'bg-[#B91C1C]' : 'bg-[#218C83]'
                }`}
              >
                {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                {listening ? 'Stop Mic' : 'Start Live Speech'}
              </button>
              <button type="button" onClick={saveTranscript} className="rounded-lg border border-[#D5DFEA] px-3 py-2 text-xs font-semibold text-[#193653] cursor-pointer">
                Save Transcript
              </button>
            </div>
          </div>

          <div className="rounded-xl bg-[#193653] text-white min-h-[220px] max-h-[340px] overflow-y-auto p-5 space-y-3" aria-live="polite">
            {captions.length === 0 ? (
              <p className="text-sm text-white/70">Live captions appear here as you speak or type messages to the room...</p>
            ) : (
              captions.map((c, idx) => (
                <div key={idx}>
                  <span className="text-xs font-semibold text-[#5eead4]">{c.speaker} · {new Date(c.at).toLocaleTimeString()}</span>
                  <p style={{ fontSize: `${captionSize}px`, lineHeight: 1.45 }}>{c.text}</p>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendCaptionLine(manualText);
              setManualText('');
            }}
            className="flex gap-2"
          >
            <input
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              placeholder={mode === 'lecture' ? 'Broadcast a lecture caption line...' : 'Send a social conversation message...'}
              className="flex-1 rounded-lg border border-[#CBD5E1] px-3.5 py-2 text-sm"
            />
            <button type="submit" className="rounded-lg bg-[#193653] px-4 py-2 text-sm font-semibold text-white cursor-pointer">
              Send
            </button>
          </form>

          {mode === 'social' && (
            <div className="flex flex-wrap gap-2">
              {QUICK_REPLIES.map((qr) => (
                <button
                  key={qr}
                  type="button"
                  onClick={() => sendCaptionLine(qr)}
                  className="rounded-lg border border-[#D5DFEA] bg-[#F4F6F8] hover:border-[#218C83] px-3 py-1.5 text-xs font-medium text-[#193653] cursor-pointer"
                >
                  {qr}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'translate' && (
        <div className="rounded-2xl border border-[#D5DFEA] bg-white p-6 space-y-5">
          <h2 className="font-display text-lg font-bold text-[#193653]">Text → Egyptian Sign Language Card Sequence</h2>
          <form onSubmit={runTextToSign} className="flex flex-wrap gap-3">
            <input
              required
              value={translateInput}
              onChange={(e) => setTranslateInput(e.target.value)}
              placeholder="Type a short sentence (e.g., Salam please help doctor)"
              className="flex-1 min-w-[240px] rounded-lg border border-[#CBD5E1] px-3.5 py-2 text-sm"
            />
            <button type="submit" disabled={translateBusy} className="rounded-lg bg-[#218C83] px-5 py-2 text-sm font-semibold text-white cursor-pointer">
              {translateBusy ? 'Translating...' : 'Translate to Signs'}
            </button>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(translateInput);
                setBanner({ tone: 'success', msg: 'Text copied to clipboard.' });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D5DFEA] px-3 py-2 text-xs font-semibold text-[#193653] cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" /> Copy
            </button>
          </form>

          {signSequence.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 pt-2">
              {signSequence.map((s, idx) => (
                <div key={idx} className="rounded-xl border border-[#D5DFEA] bg-[#F4F6F8] p-4 flex flex-col items-center text-center gap-2">
                  <SignIllustration gestureKey={s.gestureKey} size="sm" />
                  <p className="text-sm font-bold text-[#193653]">{s.term}</p>
                  <p className="text-xs font-arabic text-[#218C83]">{s.termAr}</p>
                  <p className="text-[11px] text-[#4C627A] leading-snug">{s.guide}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'video' && (
        <div className="rounded-2xl border border-[#D5DFEA] bg-white p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#193653]">WebRTC Video Communication</h2>
              <p className="text-xs text-[#4C627A]">Room <span className="font-mono-num">{roomCode}</span> · Open in two browser tabs or devices to connect peer-to-peer.</p>
            </div>
            <div className="flex items-center gap-2">
              {callState === 'idle' && (
                <button type="button" onClick={startCall} className="inline-flex items-center gap-1.5 rounded-lg bg-[#218C83] px-4 py-2 text-sm font-semibold text-white cursor-pointer">
                  <Phone className="w-4 h-4" /> Start Video Call
                </button>
              )}
              {callState === 'incoming' && (
                <>
                  <span className="text-xs font-semibold text-[#193653]">Incoming from {incomingFrom}</span>
                  <button type="button" onClick={acceptCall} className="rounded-lg bg-[#15803D] px-3 py-2 text-xs font-semibold text-white cursor-pointer">Accept</button>
                  <button type="button" onClick={() => { wsRef.current?.send(JSON.stringify({ type: 'rtc:call-reject' })); setCallState('idle'); }} className="rounded-lg bg-[#B91C1C] px-3 py-2 text-xs font-semibold text-white cursor-pointer">Reject</button>
                </>
              )}
              {(callState === 'ringing' || callState === 'active') && (
                <>
                  <button type="button" onClick={toggleCam} aria-label="Toggle camera" className="p-2 rounded-lg border border-[#D5DFEA] cursor-pointer">
                    {camOn ? <Video className="w-4 h-4 text-[#193653]" /> : <VideoOff className="w-4 h-4 text-[#B91C1C]" />}
                  </button>
                  <button type="button" onClick={toggleMic} aria-label="Toggle microphone" className="p-2 rounded-lg border border-[#D5DFEA] cursor-pointer">
                    {micOn ? <Mic className="w-4 h-4 text-[#193653]" /> : <MicOff className="w-4 h-4 text-[#B91C1C]" />}
                  </button>
                  <button type="button" onClick={() => endCall(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer">
                    <PhoneOff className="w-4 h-4" /> End Call
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="rounded-xl overflow-hidden border border-[#D5DFEA] bg-[#193653] aspect-video flex items-center justify-center relative">
              <video ref={localVideoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
              <span className="absolute bottom-2 start-2 text-xs bg-black/60 text-white px-2 py-0.5 rounded">You</span>
            </div>
            <div className="rounded-xl overflow-hidden border border-[#D5DFEA] bg-[#193653]/90 aspect-video flex items-center justify-center relative">
              <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-full object-cover" />
              <span className="absolute bottom-2 start-2 text-xs bg-black/60 text-white px-2 py-0.5 rounded">Remote Participant</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
