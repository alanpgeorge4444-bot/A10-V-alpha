import { supabase } from '@/lib/supabase';
import { safeServiceCall } from '@/utils/errorHandling';
import type { ApiResponse } from '@/utils/errorHandling';

const MOCK_REFERRALS = [
  {
    id: 'ref-1',
    inviter_id: '00000000-0000-0000-0000-000000000000',
    invited_id: 'invited-user-id-1',
    verified: true,
    reward_claimed: true,
    created_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    invited: {
      id: 'invited-user-id-1',
      username: 'rival_manager_1',
      draw_credits: 100,
    }
  },
  {
    id: 'ref-2',
    inviter_id: '00000000-0000-0000-0000-000000000000',
    invited_id: 'invited-user-id-2',
    verified: false,
    reward_claimed: false,
    created_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
    invited: {
      id: 'invited-user-id-2',
      username: 'rival_manager_2',
      draw_credits: 50,
    }
  }
];

export const getMockReferralList = (): any[] => {
  const stored = localStorage.getItem('a10_mock_referrals');
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch (e) {
      // Fallback
    }
  }
  localStorage.setItem('a10_mock_referrals', JSON.stringify(MOCK_REFERRALS));
  return MOCK_REFERRALS;
};

export const referralsService = {
  /**
   * Fetches lists of referred managers under a user (referred to as Club Invites)
   */
  getReferralList: (inviterId: string): Promise<ApiResponse<any[]>> => {
    return safeServiceCall(async () => {
      if ((import.meta.env.DEV && localStorage.getItem('a10-mock-session') === 'true') || inviterId === '00000000-0000-0000-0000-000000000000') {
        return getMockReferralList();
      }
      try {
        const { data, error } = await supabase
          .from('referrals')
          .select('*, invited:profiles!referrals_invited_id_fkey(*)')
          .eq('inviter_id', inviterId);
        if (error) throw error;
        return data || [];
      } catch (err) {
        console.warn('Database error in getReferralList, falling back to mock referrals:', err);
        return getMockReferralList();
      }
    });
  },

  /**
   * Submits a referral code to join the game under another user
   */
  applyReferralCode: (refereeId: string, referralCode: string): Promise<ApiResponse<any>> => {
    return safeServiceCall(async () => {
      if ((import.meta.env.DEV && localStorage.getItem('a10-mock-session') === 'true') || refereeId === '00000000-0000-0000-0000-000000000000') {
        const cleaned = referralCode.trim().toUpperCase();
        if (cleaned === 'A10-MOCK10' || cleaned.startsWith('A10-')) {
          return { success: true, message: 'Referral code applied successfully!' };
        }
        throw new Error('Invalid referral code');
      }
      const { data, error } = await supabase.rpc('apply_referral_code', {
        p_referee_id: refereeId,
        p_code: referralCode,
      });
      if (error) throw error;
      return data;
    });
  },

  /**
   * Verifies a referee referral after they complete the required gameplay progression milestones.
   */
  verifyReferral: (refereeId: string): Promise<ApiResponse<any>> => {
    return safeServiceCall(async () => {
      if ((import.meta.env.DEV && localStorage.getItem('a10-mock-session') === 'true') || refereeId === '00000000-0000-0000-0000-000000000000') {
        const list = getMockReferralList();
        const item = list.find((r: any) => r.invited_id === refereeId);
        if (item) {
          item.verified = true;
          localStorage.setItem('a10_mock_referrals', JSON.stringify(list));
          return { success: true, message: 'Mock referral verified successfully.' };
        }
        // If not found in default mock list, we can add it as verified
        const newMock = {
          id: `ref-mock-${Math.random().toString(36).substring(2, 9)}`,
          inviter_id: '00000000-0000-0000-0000-000000000000',
          invited_id: refereeId,
          verified: true,
          reward_claimed: false,
          created_at: new Date().toISOString(),
          invited: {
            id: refereeId,
            username: 'self_mock_referee',
            draw_credits: 500,
          }
        };
        list.push(newMock);
        localStorage.setItem('a10_mock_referrals', JSON.stringify(list));
        return { success: true, message: 'Mock referral verified successfully.' };
      }

      const { data, error } = await supabase.rpc('verify_referral', {
        p_referee_id: refereeId,
      });
      if (error) throw error;
      return data;
    });
  },

  /**
   * Claims milestone rewards based on accumulated verified invites.
   */
  claimInviteMilestone: (milestone: number): Promise<ApiResponse<any>> => {
    return safeServiceCall(async () => {
      if (import.meta.env.DEV && localStorage.getItem('a10-mock-session') === 'true') {
        const { getMockProfile, saveMockProfile } = await import('@/services/profile/profileService');
        const profile = getMockProfile();
        const claimed = profile.claimedInviteMilestones ?? [];

        if (claimed.includes(milestone)) {
          throw new Error('Milestone already claimed.');
        }

        const mockReferrals = getMockReferralList();
        const verifiedCount = mockReferrals.filter((r: any) => r.verified === true).length;

        if (verifiedCount < milestone) {
          throw new Error(`Milestone requirements not met. You need ${milestone} verified invites, but only have ${verifiedCount}.`);
        }

        let rewardType = 'credits';
        let amount = 0;
        let cardDetails: any = null;

        if (milestone === 1) {
          profile.drawCredits += 200;
          rewardType = 'credits';
          amount = 200;
        } else if (milestone === 3) {
          profile.rewardTickets = (profile.rewardTickets ?? 0) + 1;
          rewardType = 'tickets';
          amount = 1;
        } else if (milestone === 5) {
          const { cardsService } = await import('@/services/cards/cardsService');
          const cardResponse = await cardsService.addCardOfRarity(profile.id, 'gold');
          if (cardResponse.error || !cardResponse.data) {
            throw new Error(cardResponse.error?.message || 'Failed to draw gold card.');
          }
          rewardType = 'gold_card';
          amount = 1;
          cardDetails = cardResponse.data;
        } else if (milestone >= 10 && milestone % 5 === 0) {
          profile.drawCredits += 600;
          rewardType = 'credits';
          amount = 600;
        } else {
          throw new Error('Invalid milestone target.');
        }

        profile.claimedInviteMilestones = [...claimed, milestone];
        saveMockProfile(profile);

        // Normalize card response structure
        const finalCard = cardDetails ? (cardDetails.card || cardDetails) : null;

        return {
          success: true,
          reward_type: rewardType,
          amount,
          card_name: finalCard?.name,
          card_rarity: finalCard?.rarity,
          user_card_id: cardDetails?.id,
          card_id: finalCard?.id,
          rewardCard: finalCard,
        };
      }

      const { data, error } = await supabase.rpc('claim_invite_milestone', {
        p_milestone: milestone,
      });
      if (error) throw error;
      return data;
    });
  },
};
