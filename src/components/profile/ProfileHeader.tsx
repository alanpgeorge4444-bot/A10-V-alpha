import React from 'react';
import type { UserProfile } from '@/types';

interface ProfileHeaderProps {
  profile: UserProfile;
  isEditable?: boolean;
  onEditClick?: () => void;
}

export const ProfileHeader: React.FC<ProfileHeaderProps> = ({
  profile,
}) => {
  return (
    <div className="bg-blue-900/80 border border-blue-800 p-4 rounded-xl text-white font-mono text-xs">
      🔵 ProfileHeader test rendering. Username: @{profile.username}
    </div>
  );
};

export default ProfileHeader;
