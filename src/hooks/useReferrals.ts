import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { referralsService } from '@/services/referrals/referralsService';
import { useUserStore } from '@/stores/useUserStore';
import { useUiStore } from '@/stores/useUiStore';
import { audioManager } from '@/utils/audioManager';

const REFERRALS_QUERY_KEY = 'referrals';

/**
 * Hook to retrieve the list of referrals (Club Invites) for the user.
 */
export const useReferrals = (userId: string | undefined) => {
  return useQuery({
    queryKey: [REFERRALS_QUERY_KEY, userId],
    queryFn: async () => {
      if (!userId) throw new Error('No user ID provided.');
      const response = await referralsService.getReferralList(userId);
      if (!response.success || !response.data) {
        throw new Error(response.error?.message || 'Failed to fetch invite list.');
      }
      return response.data;
    },
    enabled: !!userId,
    staleTime: 15 * 1000, // 15 seconds
  });
};

/**
 * Hook to claim invite milestone rewards.
 */
export const useClaimInviteMilestone = () => {
  const queryClient = useQueryClient();
  const setProfile = useUserStore((state) => state.setProfile);
  const showToast = useUiStore((state) => state.showToast);

  return useMutation({
    mutationFn: async ({ milestone }: { milestone: number }) => {
      const response = await referralsService.claimInviteMilestone(milestone);
      if (!response.success || !response.data) {
        throw new Error(response.error?.message || 'Failed to claim reward.');
      }
      // Return both the data and the milestone so onSuccess has it
      return { ...response.data, claimedMilestone: milestone };
    },
    onSuccess: async (data) => {
      const profile = useUserStore.getState().profile;
      
      // Update local Zustand profile state
      if (profile) {
        const updatedProfile = { ...profile };
        if (data.reward_type === 'credits') {
          updatedProfile.drawCredits += data.amount;
        } else if (data.reward_type === 'tickets' || data.reward_type === 'event_ticket') {
          updatedProfile.rewardTickets = (updatedProfile.rewardTickets ?? 0) + data.amount;
        }
        
        // Add milestone to claimed list
        const claimed = updatedProfile.claimedInviteMilestones ?? [];
        if (!claimed.includes(data.claimedMilestone)) {
          updatedProfile.claimedInviteMilestones = [...claimed, data.claimedMilestone];
        }
        
        setProfile(updatedProfile);

        // Award XP for verified invite milestones and wait for database write to resolve before query invalidation
        let xpAwarded = 0;
        if (data.claimedMilestone === 1) {
          xpAwarded = 50;
        } else if (data.claimedMilestone === 3) {
          xpAwarded = 100;
        } else if (data.claimedMilestone === 5) {
          xpAwarded = 150;
        }

        if (xpAwarded > 0) {
          try {
            await useUserStore.getState().addXp(xpAwarded);
          } catch (err) {
            console.error('Failed to award milestone XP:', err);
          }
        }

        // Invalidate queries to sync with DB AFTER all writes have resolved
        queryClient.invalidateQueries({ queryKey: ['profile', profile.id] });
        queryClient.invalidateQueries({ queryKey: [REFERRALS_QUERY_KEY, profile.id] });
      }

      // Show toast and popups based on reward type
      if (data.reward_type === 'credits') {
        useUiStore.getState().showNotification('credits_earned', 'Milestone Reward Claimed', {
          subtitle: `Earned: +${data.amount} Credits`,
          amount: data.amount,
        });
        showToast(`Credits claimed successfully!`, 'success');
      } else if (data.reward_type === 'tickets' || data.reward_type === 'event_ticket') {
        useUiStore.getState().showNotification('reward_claimed', 'Milestone Reward Claimed', {
          subtitle: `Earned: ${data.amount} Recruit Ticket(s)`,
        });
        showToast(`Recruit Tickets claimed successfully!`, 'success');
      } else if (data.reward_type === 'gold_card') {
        showToast(`Guaranteed Gold Card claimed!`, 'success');
        
        if (profile) {
          queryClient.invalidateQueries({ queryKey: ['inventory', profile.id] });
        }

        // Trigger reveal flow using LevelUpOverlay's full-art layout
        if (data.rewardCard) {
          // Play character signature shout sound immediately
          if (data.rewardCard.sound_path) {
            audioManager.play(data.rewardCard.sound_path).catch(() => {});
          }

          useUiStore.getState().setLevelUpAnimationData({
            oldLevel: profile?.level ?? 1,
            newLevel: profile?.level ?? 1,
            rewards: ['Milestone 5 Gold Ball'],
            rewardCard: data.rewardCard,
          });
        }
      }
    },
    onError: (error) => {
      showToast(error.message || 'Failed to claim milestone reward.', 'error');
    }
  });
};
