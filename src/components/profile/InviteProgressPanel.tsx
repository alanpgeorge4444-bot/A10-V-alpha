import React from 'react';
import type { UserProfile, ReferralWithInvited } from '@/types';
import { useUiStore } from '@/stores/useUiStore';
import { useClaimInviteMilestone } from '@/hooks/useReferrals';
import { getMockReferralList } from '@/services/referrals/referralsService';
import { Copy, Share2, Lock, Gift, Sparkles, RefreshCw } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { audioManager } from '@/utils/audioManager';

interface InviteProgressPanelProps {
  profile: UserProfile;
  invites?: any[];
  refetchInvites?: () => any;
}

export const InviteProgressPanel: React.FC<InviteProgressPanelProps> = ({ profile, invites = [], refetchInvites }) => {
  const showToast = useUiStore((state) => state.showToast);
  const queryClient = useQueryClient();

  // Queries & Mutations
  const claimMilestoneMutation = useClaimInviteMilestone();

  // Security: only honour the mock-session flag during local development builds.
  const isMock = import.meta.env.DEV && localStorage.getItem('a10-mock-session') === 'true';
  const isDev = import.meta.env.DEV;

  // Counts
  const verifiedCount = invites.filter((r) => r.verified === true).length;
  const pendingCount = invites.filter((r) => r.verified === false).length;

  const claimedList = profile.claimedInviteMilestones;

  // Generate the next 3 unclaimed milestones dynamically (Live Progression Ladder)
  const visibleMilestones = React.useMemo(() => {
    const baseMilestones = [
      { target: 1, label: '1 Verified Invite', reward: '+200 Credits, +50 XP' },
      { target: 3, label: '3 Verified Invites', reward: '1 Recruit Ticket, +100 XP' },
      { target: 5, label: '5 Verified Invites', reward: 'Guaranteed Gold Ball, +150 XP' },
    ];
    
    const unclaimed: typeof baseMilestones = [];
    const claimed = claimedList ?? [];
    
    // Add base milestones if not claimed
    for (const m of baseMilestones) {
      if (!claimed.includes(m.target)) {
        unclaimed.push(m);
      }
    }
    
    // Add repeatable milestones (>= 10, step 5) until we have at least 3
    let currentTarget = 10;
    while (unclaimed.length < 3) {
      if (!claimed.includes(currentTarget)) {
        unclaimed.push({
          target: currentTarget,
          label: `${currentTarget} Verified Invites`,
          reward: '+600 Credits',
        });
      }
      currentTarget += 5;
    }
    
    return unclaimed.slice(0, 3);
  }, [claimedList]);

  const maxTarget = React.useMemo(() => {
    if (visibleMilestones.length === 0) return 10;
    return visibleMilestones[visibleMilestones.length - 1].target;
  }, [visibleMilestones]);

  // Calculate progress percent to next milestone
  const getProgressPercent = () => {
    if (maxTarget === 0) return 0;
    return Math.min(100, (verifiedCount / maxTarget) * 100);
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(profile.referralCode);
    showToast('Invite code copied to clipboard!', 'success');
  };

  const handleShare = async () => {
    const shareData = {
      title: 'Join A10 Soccer League!',
      text: `Join my club on A10 League! Use my invite code: ${profile.referralCode}`,
      url: window.location.origin,
    };
    if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
      try {
        await navigator.share(shareData);
        showToast('Invite link shared!', 'success');
      } catch {
        handleCopyCode();
      }
    } else {
      handleCopyCode();
    }
  };

  const handleClaimReward = async (target: number) => {
    if (claimMilestoneMutation.isPending) return;
    audioManager.unlock();
    await claimMilestoneMutation.mutateAsync({ milestone: target });
  };

  // Mock helpers for developer testing
  const handleSimulateSignup = () => {
    if (!isDev) return;
    if (!isMock) return;
    const list = getMockReferralList();
    const idNum = list.length + 1;
    const newMock = {
      id: `ref-mock-${idNum}`,
      inviter_id: profile.id,
      invited_id: `invited-user-id-${idNum}-${Math.random().toString(36).substring(2, 6)}`,
      verified: false,
      reward_claimed: false,
      created_at: new Date().toISOString(),
      invited: {
        id: `invited-user-id-${idNum}`,
        username: `simulated_manager_${idNum}`,
        draw_credits: 50,
      }
    };
    list.push(newMock);
    localStorage.setItem('a10_mock_referrals', JSON.stringify(list));
    queryClient.invalidateQueries({ queryKey: ['referrals', profile.id] });
    refetchInvites?.();
    showToast(`Manager "simulated_manager_${idNum}" signed up! (Status: Pending)`, 'info');
  };

  const handleSimulateVerify = () => {
    if (!isDev) return;
    if (!isMock) return;
    const list = getMockReferralList();
    const pendingItem = list.find((r: ReferralWithInvited) => r.verified === false);
    if (pendingItem) {
      pendingItem.verified = true;
      localStorage.setItem('a10_mock_referrals', JSON.stringify(list));
      queryClient.invalidateQueries({ queryKey: ['referrals', profile.id] });
      refetchInvites?.();
      showToast(`Manager "${pendingItem.invited.username}" reached Level 2 and owns 3 Balls! (Invite Verified)`, 'success');
    } else {
      showToast('No pending mock invites. Click "Simulate Invite" first!', 'error');
    }
  };



  return (
    <section className="flex flex-col gap-3 select-none">
      <div className="flex justify-between items-center px-1">
        <h2 className="text-xs font-black tracking-wider text-slate-300 uppercase">
          Club Invites & Social Growth
        </h2>
        {isMock && (
          <button 
            onClick={() => refetchInvites?.()}
            className="p-1 rounded bg-slate-900 border border-slate-800 text-slate-400 hover:text-white"
            title="Refresh invites list"
          >
            <RefreshCw className="w-3 h-3" />
          </button>
        )}
      </div>

      <div className="bg-slate-950/40 border border-slate-900 rounded-2xl p-4 flex flex-col gap-4 shadow-xl">
        {/* Invite Code Share Row */}
        <div className="flex flex-col gap-2">
          <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest px-0.5">
            Personal Invite Code
          </span>
          <div className="flex items-center gap-2">
            <div className="flex-1 flex items-center justify-between bg-slate-900/60 border border-slate-800 p-2.5 rounded-xl">
              <code className="text-xs font-mono font-black text-emerald-400 select-all px-1">
                {profile.referralCode}
              </code>
              <button
                onClick={handleCopyCode}
                className="flex items-center justify-center p-2 rounded-lg bg-emerald-600/10 hover:bg-emerald-650/20 text-emerald-400 hover:text-emerald-400 border border-emerald-500/10 active:scale-95 transition-all duration-150 outline-none"
                aria-label="Copy invitation code"
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>
            
            <button
              onClick={handleShare}
              className="h-11 px-4 rounded-xl bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 hover:text-white flex items-center justify-center gap-1.5 active:scale-95 transition-all outline-none"
            >
              <Share2 className="w-4 h-4" />
              <span className="text-[10px] font-black uppercase tracking-wider">Share</span>
            </button>
          </div>
        </div>

        {/* Counts display */}
        <div className="grid grid-cols-2 gap-3 bg-slate-900/30 border border-slate-900/60 p-3 rounded-xl select-none">
          <div className="flex flex-col items-center text-center">
            <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest leading-none">
              VERIFIED INVITES
            </span>
            <span className="text-xl font-black text-emerald-400 font-mono mt-1.5 leading-none">
              {verifiedCount}
            </span>
          </div>
          <div className="flex flex-col items-center text-center border-l border-slate-800/40">
            <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest leading-none">
              PENDING INVITES
            </span>
            <span className="text-xl font-black text-amber-500 font-mono mt-1.5 leading-none">
              {pendingCount}
            </span>
          </div>
        </div>

        {/* Progress Bar Container */}
        <div className="flex flex-col gap-2">
          <div className="flex justify-between items-center text-[9px] font-black text-slate-500 uppercase">
            <span>Invite Progress</span>
            <span>{verifiedCount} / {maxTarget} Verified</span>
          </div>

          <div className="w-full h-2.5 rounded-full bg-slate-950 border border-slate-900 p-0.5 overflow-hidden relative">
            <div 
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full shadow-[0_0_8px_#10b981]" 
              style={{ width: `${getProgressPercent()}%` }} 
            />
            {/* Visual Milestones Markers */}
            <div className="absolute inset-0 w-full h-full pointer-events-none">
              {visibleMilestones.map((m) => {
                const percent = (m.target / maxTarget) * 100;
                const isReached = verifiedCount >= m.target;
                return (
                  <span
                    key={m.target}
                    className={`absolute w-1 h-full rounded-full transition-all duration-300 ${
                      isReached ? 'bg-emerald-500' : 'bg-slate-800'
                    }`}
                    style={{ left: `${percent}%`, transform: 'translateX(-50%)' }}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* Milestones Checklist list */}
        <div className="flex flex-col gap-2 mt-1">
          {visibleMilestones.map((m, idx) => {
            const isEligible = verifiedCount >= m.target;

            return (
              <div
                key={idx}
                className={`flex items-center justify-between p-3 rounded-xl border text-xs select-none transition-all ${
                  isEligible
                    ? 'bg-emerald-950/10 border-emerald-900/40 text-slate-200 animate-pulse-slow'
                    : 'bg-slate-900/30 border-slate-900 text-slate-400'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Gift className={`w-4 h-4 ${isEligible ? 'text-emerald-400' : 'text-slate-500'}`} />
                  <div className="flex flex-col">
                    <span className="font-extrabold text-[11px] uppercase tracking-wide text-white">
                      {m.label}
                    </span>
                    <span className="text-[9px] text-slate-500 leading-none mt-0.5">{m.reward}</span>
                  </div>
                </div>

                {isEligible ? (
                  <button
                    onClick={() => handleClaimReward(m.target)}
                    disabled={claimMilestoneMutation.isPending}
                    className="h-7 px-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[9px] font-black uppercase tracking-wider active:scale-95 transition-all outline-none cursor-pointer flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3 text-amber-300 animate-pulse" />
                    <span>Claim</span>
                  </button>
                ) : (
                  <span className="text-[9px] font-black text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                    <Lock className="w-3 h-3" />
                    Locked
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Mock Developer Tool controls */}
        {isMock && (
          <div className={`mt-2 border-t pt-3 flex flex-col gap-2 bg-slate-950/60 border p-3 rounded-xl ${
            isDev ? 'border-slate-900' : 'border-slate-950/30 opacity-60'
          }`}>
            <span className="text-[8px] font-black text-amber-500 uppercase tracking-widest px-0.5">
              🛠️ Mock Invite Dev Console {!isDev && '(DISABLED)'}
            </span>
            <div className="grid grid-cols-2 gap-2 mt-0.5">
              <button
                onClick={handleSimulateSignup}
                disabled={!isDev}
                className={`h-8 border text-[8px] font-black uppercase tracking-wider rounded-lg transition-all outline-none ${
                  isDev
                    ? 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-300 active:scale-95 cursor-pointer'
                    : 'bg-slate-950 border-slate-950 text-slate-700 cursor-not-allowed'
                }`}
              >
                +1 Pending Invite
              </button>
              <button
                onClick={handleSimulateVerify}
                disabled={!isDev}
                className={`h-8 border text-[8px] font-black uppercase tracking-wider rounded-lg transition-all outline-none ${
                  isDev
                    ? 'bg-emerald-950/30 hover:bg-emerald-900/50 border-emerald-900/30 text-emerald-400 active:scale-95 cursor-pointer'
                    : 'bg-slate-950 border-slate-950 text-slate-700 cursor-not-allowed'
                }`}
              >
                Verify 1 Pending
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
