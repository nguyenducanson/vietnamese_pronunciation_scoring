import React, { useState } from 'react';

interface TeacherModePanelProps {
  onAddChallenges: (text: string) => void;
  onClearChallenges: () => void;
  onClose: () => void;
  challengeCount: number;
}

const TeacherModePanel: React.FC<TeacherModePanelProps> = ({ onAddChallenges, onClearChallenges, onClose, challengeCount }) => {
  const [inputText, setInputText] = useState('');

  const handleAdd = () => {
    if (inputText.trim()) {
      onAddChallenges(inputText);
      setInputText('');
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-lg relative text-left animate-fade-in" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-2xl font-bold text-sky-700 mb-4">Tạo Đề Bài</h3>
        <p className="text-slate-600 mb-4">
          Nhập các từ, câu, hoặc đoạn văn vào ô bên dưới. Mỗi đề bài phải nằm trên một dòng riêng. 
          Hiện có <span className="font-bold text-sky-600">{challengeCount}</span> đề bài tùy chỉnh.
        </p>
        <textarea
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Ví dụ:&#10;quả táo&#10;Con đang học bài."
          className="w-full h-40 p-3 bg-white border-2 border-slate-300 rounded-lg focus:ring-2 focus:ring-sky-400 focus:border-sky-400 transition text-slate-800 placeholder:text-slate-400"
          aria-label="Nhập đề bài mới"
        />
        <div className="mt-4 flex flex-col sm:flex-row gap-3">
          <button 
            onClick={handleAdd} 
            className="flex-grow px-6 py-3 bg-sky-500 text-white font-semibold rounded-lg hover:bg-sky-600 transition shadow focus:outline-none focus:ring-2 focus:ring-sky-400 focus:ring-offset-2"
          >
            Thêm Đề Bài
          </button>
          <button 
            onClick={onClearChallenges} 
            className="px-6 py-3 bg-red-500 text-white font-semibold rounded-lg hover:bg-red-600 transition shadow focus:outline-none focus:ring-2 focus:ring-red-400 focus:ring-offset-2"
            disabled={challengeCount === 0}
          >
            Xóa Tất Cả
          </button>
        </div>
        <button onClick={onClose} className="absolute top-3 right-3 text-slate-400 hover:text-slate-600 transition-colors" aria-label="Đóng">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
};

export default TeacherModePanel;