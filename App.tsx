
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAudioRecorder } from './hooks/useAudioRecorder';
import { analyzePronunciation, generateFeedbackAudio } from './services/geminiService';
import { WORDS, SENTENCES, PARAGRAPHS } from './constants';
import { PronunciationAnalysis } from './types';
import ScoreDisplay from './components/ScoreDisplay';
import FeedbackCard from './components/FeedbackCard';
import TeacherModePanel from './components/TeacherModePanel';
import { MicrophoneIcon } from './components/icons/MicrophoneIcon';
import { LoadingIcon } from './components/icons/LoadingIcon';
import { TeacherIcon } from './components/icons/TeacherIcon';
import { decode, decodePcmToAudioBuffer } from './utils/audio';

type AppState = 'idle' | 'recording' | 'loading' | 'results' | 'error';
type Level = 1 | 2 | 3 | 4;

const CUSTOM_CHALLENGES_KEY = 'vietnamesePronunciationCoach_customChallenges';

const getRandomItem = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)];

export default function App() {
  const [level, setLevel] = useState<Level>(2);
  const [challenge, setChallenge] = useState('');
  const [appState, setAppState] = useState<AppState>('idle');
  const [analysis, setAnalysis] = useState<PronunciationAnalysis | null>(null);
  const [error, setError] = useState<string>('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isTeacherMode, setIsTeacherMode] = useState(false);
  const [customChallenges, setCustomChallenges] = useState<string[]>([]);
  
  const { isRecording, startRecording, stopRecording } = useAudioRecorder();
  const audioCtxRef = useRef<AudioContext | null>(null);
  const customChallengesRef = useRef(customChallenges);
  customChallengesRef.current = customChallenges;

  useEffect(() => {
    try {
      const storedChallenges = localStorage.getItem(CUSTOM_CHALLENGES_KEY);
      if (storedChallenges) {
        const parsed = JSON.parse(storedChallenges);
        if (Array.isArray(parsed)) {
          setCustomChallenges(parsed);
        }
      }
    } catch (e) {
      console.error("Failed to load custom challenges from localStorage", e);
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_CHALLENGES_KEY, JSON.stringify(customChallenges));
    } catch (e) {
      console.error("Failed to save custom challenges to localStorage", e);
    }
  }, [customChallenges]);

  const getNewChallenge = useCallback((currentLevel: Level) => {
    let newChallenge = '';
    switch (currentLevel) {
      case 1:
        newChallenge = getRandomItem(WORDS);
        break;
      case 2:
        newChallenge = getRandomItem(SENTENCES);
        break;
      case 3:
        newChallenge = getRandomItem(PARAGRAPHS);
        break;
      case 4:
        if (customChallengesRef.current.length > 0) {
          newChallenge = getRandomItem(customChallengesRef.current);
        } else {
          newChallenge = "Chưa có đề bài của cô giáo.";
        }
        break;
    }
    setChallenge(newChallenge);
  }, []);

  useEffect(() => {
    getNewChallenge(level);
  }, [level, getNewChallenge]);
  
  useEffect(() => {
    const initAudioContext = () => {
      if (!audioCtxRef.current) {
        const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
        audioCtxRef.current = new AudioContext({ sampleRate: 24000 });
      }
    };
    document.addEventListener('click', initAudioContext, { once: true });
    return () => {
      document.removeEventListener('click', initAudioContext);
    };
  }, []);

  const playAudio = useCallback(async (base64: string) => {
    if (!audioCtxRef.current) {
        console.error("AudioContext not initialized");
        return;
    }
    setIsSpeaking(true);
    try {
        const decodedBytes = decode(base64);
        const audioBuffer = await decodePcmToAudioBuffer(decodedBytes, audioCtxRef.current);
        const source = audioCtxRef.current.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(audioCtxRef.current.destination);
        source.onended = () => setIsSpeaking(false);
        source.start();
    } catch (e) {
        console.error("Error playing audio", e);
        setIsSpeaking(false);
    }
  }, []);

  const handleToggleRecording = useCallback(async () => {
    setError('');
    if (isRecording) {
      setAppState('loading');
      try {
        const audioData = await stopRecording();
        const result = await analyzePronunciation(audioData, challenge);
        
        const feedbackText = [...result.positiveFeedback, ...result.areasForImprovement].join('. ');
        let audioBase64: string | null = null;
        if (feedbackText.trim()) {
            try {
                // Wait for audio generation before showing results
                audioBase64 = await generateFeedbackAudio(feedbackText);
            } catch (ttsError) {
                console.error("Failed to generate feedback audio:", ttsError);
                // If TTS fails, we can still show the text feedback.
            }
        }

        setAnalysis(result);
        setAppState('results');
        
        if (audioBase64) {
            await playAudio(audioBase64);
        }

      } catch (err) {
        console.error(err);
        setError('Rất tiếc, đã có lỗi xảy ra. Vui lòng thử lại.');
        setAppState('error');
      }
    } else {
      try {
        await startRecording();
        setAppState('recording');
      } catch (err) {
        console.error(err);
        setError('Không thể truy cập micro. Vui lòng kiểm tra quyền truy cập.');
        setAppState('error');
      }
    }
  }, [isRecording, stopRecording, startRecording, challenge, playAudio]);

  const handleTryAgain = () => {
    setAnalysis(null);
    setError('');
    getNewChallenge(level);
    setAppState('idle');
  };

  const handleLevelChange = (newLevel: Level) => {
    if (appState === 'recording' || appState === 'loading') return;
    setLevel(newLevel);
    setAnalysis(null);
    setError('');
    setAppState('idle');
  };

  const handleAddChallenges = (text: string) => {
    const newItems = text.split('\n').map(item => item.trim()).filter(Boolean);
    if (newItems.length > 0) {
        setCustomChallenges(prev => [...new Set([...prev, ...newItems])]);
    }
    setIsTeacherMode(false);
  };

  const handleClearChallenges = () => {
    if(window.confirm("Bạn có chắc muốn xóa tất cả các đề bài đã tạo? Thao tác này không thể hoàn tác.")) {
        setCustomChallenges([]);
        if (level === 4) {
            setLevel(2);
        }
        setIsTeacherMode(false);
    }
  };
  
  const getButtonState = () => {
    switch(appState) {
        case 'recording': return { text: 'Dừng Ghi Âm', color: 'bg-red-500 hover:bg-red-600', pulse: true };
        case 'loading': return { text: 'Đang Chấm Điểm...', color: 'bg-gray-400', pulse: false };
        default: return { text: 'Bắt Đầu Ghi Âm', color: 'bg-sky-500 hover:bg-sky-600', pulse: false };
    }
  };

  const buttonState = getButtonState();
  const challengePrompt = level === 1 ? "Đọc to từ sau:" : level === 2 ? "Đọc to câu sau:" : level === 3 ? "Đọc to đoạn sau:" : "Đề bài của cô giáo:";

  const levelButtonClasses = (buttonLevel: Level) => 
    `px-4 py-2 rounded-full font-semibold transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-sky-400 ` +
    (level === buttonLevel ? 'bg-sky-600 text-white shadow' : 'bg-white/80 text-sky-700 hover:bg-sky-100');


  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-gradient-to-b from-sky-100 to-blue-200">
      <main className="w-full max-w-2xl bg-white/70 backdrop-blur-sm rounded-3xl shadow-lg p-6 md:p-10 text-center">
        <header className="mb-6 relative">
          <h1 className="text-4xl md:text-5xl font-bold text-sky-700">Bé Luyện Nói</h1>
          <p className="text-slate-600 mt-2 text-lg">Cùng luyện phát âm tiếng Việt thật chuẩn nhé!</p>
          <button 
            onClick={() => setIsTeacherMode(true)} 
            className="absolute top-0 right-0 p-2 text-slate-500 hover:text-sky-600 transition-colors"
            aria-label="Chế độ giáo viên"
          >
            <TeacherIcon className="w-8 h-8" />
          </button>
        </header>

        <div className="mb-6 p-2 bg-sky-200/50 rounded-full inline-flex flex-wrap justify-center gap-2">
            <button onClick={() => handleLevelChange(1)} className={levelButtonClasses(1)}>Từ Đơn</button>
            <button onClick={() => handleLevelChange(2)} className={levelButtonClasses(2)}>Câu</button>
            <button onClick={() => handleLevelChange(3)} className={levelButtonClasses(3)}>Đoạn Văn</button>
            {customChallenges.length > 0 && (
              <button onClick={() => handleLevelChange(4)} className={levelButtonClasses(4)}>Cô Giao</button>
            )}
        </div>

        {appState !== 'results' && (
          <div className="bg-sky-100 border-2 border-sky-200 rounded-2xl p-6 mb-8 transition-all duration-300 min-h-[120px] flex flex-col justify-center">
            <p className="text-slate-500 mb-2 font-medium">{challengePrompt}</p>
            <p className={`font-semibold text-sky-800 ${level === 3 ? 'text-xl md:text-2xl text-left' : 'text-2xl md:text-3xl'}`}>{challenge}</p>
          </div>
        )}

        <div className="my-8 h-48 flex items-center justify-center">
          {appState === 'idle' || appState === 'recording' || appState === 'error' ? (
            <button
              onClick={handleToggleRecording}
              disabled={appState === 'loading'}
              className={`relative w-40 h-40 rounded-full text-white shadow-xl transform transition-transform duration-200 hover:scale-105 focus:outline-none focus:ring-4 focus:ring-opacity-50 flex flex-col items-center justify-center ${buttonState.color} ${appState === 'loading' ? 'cursor-not-allowed' : ''} focus:ring-sky-400`}
              aria-label={buttonState.text}
            >
              <MicrophoneIcon className="w-16 h-16 mb-1" />
              <span className="font-semibold text-sm">{buttonState.text}</span>
              {buttonState.pulse && <div className="absolute inset-0 rounded-full bg-red-500 animate-ping opacity-75 -z-10"></div>}
            </button>
          ) : appState === 'loading' ? (
            <div className="flex flex-col items-center justify-center text-slate-500">
              <LoadingIcon className="w-24 h-24" />
              <p className="mt-4 text-xl font-medium animate-pulse">AI đang lắng nghe và chấm điểm...</p>
            </div>
          ) : analysis && (
            <div className="w-full animate-fade-in">
                <ScoreDisplay score={analysis.score} />
            </div>
          )}
        </div>
        
        {appState === 'error' && <p className="text-red-500 font-semibold mb-6">{error}</p>}

        {appState === 'results' && analysis && (
          <div className="space-y-6 animate-fade-in">
            <div className="grid md:grid-cols-2 gap-6">
              <FeedbackCard title="Điểm Tốt" items={analysis.positiveFeedback} type="positive" isSpeaking={isSpeaking} />
              <FeedbackCard title="Cần Cải Thiện" items={analysis.areasForImprovement} type="improvement" isSpeaking={isSpeaking} />
            </div>
            <button
              onClick={handleTryAgain}
              className="w-full md:w-auto px-8 py-3 bg-emerald-500 text-white font-bold rounded-full shadow-lg hover:bg-emerald-600 transform transition-transform duration-200 hover:scale-105 focus:outline-none focus:ring-4 focus:ring-emerald-300"
            >
              Thử Lại!
            </button>
          </div>
        )}
      </main>

      {isTeacherMode && (
        <TeacherModePanel 
            onAddChallenges={handleAddChallenges}
            onClearChallenges={handleClearChallenges}
            onClose={() => setIsTeacherMode(false)}
            challengeCount={customChallenges.length}
        />
      )}

      <footer className="mt-8 text-sm text-slate-500">
        <p>Powered by Google Gemini</p>
      </footer>
    </div>
  );
}
