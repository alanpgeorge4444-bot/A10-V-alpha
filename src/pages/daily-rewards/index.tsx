import React, { useEffect } from 'react';
import { PageContainer } from '@/components/layout/AppLayout';
import { DailyRewardPanel } from '@/components/progression/DailyRewardPanel';

const DailyRewardsPage: React.FC = () => {
  useEffect(() => {
    if (import.meta.env.DEV) {
      console.log('[DEV-DIAGNOSTIC] Daily rewards page mounted');
      console.log('[DEV-DIAGNOSTIC] Mobile layout constraints applied');
    }
  }, []);

  return (
    <PageContainer className="bg-radial-pitch flex flex-col gap-6">
      {/* Page Header */}
      <div className="flex flex-col gap-0.5 select-none">
        <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">
          Progression Hub
        </span>
        <h1 className="text-2xl font-black text-white uppercase tracking-tight">
          Daily Check-in
        </h1>
      </div>

      {/* Redesigned Premium Daily Rewards panel */}
      <DailyRewardPanel />
    </PageContainer>
  );
};

export default DailyRewardsPage;
