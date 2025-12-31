
import React from 'react';

interface DashboardProps {
  draftCount: number;
  kitchenCount: number;
  tableCount: number;
}

const MetricCard: React.FC<{ title: string; count: number; colorClass: string; icon?: React.ReactNode }> = ({ title, count, colorClass, icon }) => (
  <div className={`flex-1 p-3 bg-white rounded-xl border-b-4 text-center shadow-sm flex flex-col items-center justify-center ${colorClass}`}>
    <div className="flex items-center gap-1 mb-1">
        {icon}
        <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">{title}</p>
    </div>
    <p className="text-3xl font-black text-gray-800 leading-none">{count}</p>
  </div>
);

const Dashboard: React.FC<DashboardProps> = ({ draftCount, kitchenCount, tableCount }) => {
  const total = draftCount + kitchenCount + tableCount;
  // Always render if there is data, or even if empty to keep layout stable
  if (total === 0 && draftCount === 0) return null;

  return (
    <div className="w-full mb-6">
        <div className="flex gap-2 sm:gap-4">
            <MetricCard 
                title="Pidiendo" 
                count={draftCount} 
                colorClass="border-slate-400" 
                icon={
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-slate-400" viewBox="0 0 20 20" fill="currentColor">
                        <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                    </svg>
                }
            />
            <MetricCard 
                title="En Cocina" 
                count={kitchenCount} 
                colorClass="border-orange-500" 
                icon={
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-orange-500" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M10 2a4 4 0 00-4 4v1H5a1 1 0 00-.994.89l-1 9A1 1 0 004 18h12a1 1 0 00.994-1.11l-1-9A1 1 0 0015 7h-1V6a4 4 0 00-4-4zm2 5V6a2 2 0 10-4 0v1h4zm-6 3a1 1 0 112 0 1 1 0 01-2 0zm7-1a1 1 0 100 2 1 1 0 000-2z" clipRule="evenodd" />
                    </svg>
                }
            />
            <MetricCard 
                title="En Mesa" 
                count={tableCount} 
                colorClass="border-indigo-500" 
                icon={
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-indigo-500" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                    </svg>
                }
            />
        </div>
    </div>
  );
};

export default Dashboard;
