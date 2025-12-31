
import React from 'react';

const SplashScreen: React.FC = () => {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen animate-fadeIn">
      <div className="text-center p-4 rounded-lg text-gray-800">
        <img src="https://i.imgur.com/5Fk4Fln.png" alt="Ke! Logo" className="w-auto h-32 mx-auto mb-4" />
        <p className="mt-2 text-lg font-semibold tracking-wider">versión 1.0</p>
        <p className="mt-2 text-xl font-bold">KePos</p>
      </div>
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .animate-fadeIn {
          animation: fadeIn 0.8s ease-in-out;
        }
      `}</style>
    </div>
  );
};

export default SplashScreen;
