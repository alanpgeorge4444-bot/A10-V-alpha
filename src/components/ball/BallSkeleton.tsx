import React from 'react';

interface BallSkeletonProps {
  count?: number;
  className?: string;
  fullArt?: boolean;
}

export const BallSkeleton: React.FC<BallSkeletonProps> = ({ count = 1, className = '', fullArt = false }) => {
  return (
    <>
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className={`w-full aspect-[3/4] rounded-2xl border border-slate-900 bg-slate-950/40 overflow-hidden relative shadow-md select-none ${
            fullArt ? 'p-1' : 'p-3.5 flex flex-col justify-between'
          } ${className}`}
        >
          {fullArt ? (
            /* Full-Art Skeleton Shimmer */
            <div className="w-full h-full rounded-xl bg-slate-900/60 shimmer flex items-center justify-center">
              {/* Subtle representation of the character art silhouette */}
              <div className="w-20 h-20 rounded-full bg-slate-950/40 blur-sm animate-pulse" />
            </div>
          ) : (
            <>
              {/* Top Row Badges Skeletons */}
              <div className="flex justify-between items-center w-full">
                <div className="w-10 h-4 bg-slate-900 rounded-md shimmer" />
                <div className="w-7 h-7 bg-slate-900 rounded-lg shimmer" />
              </div>

              {/* Center Circular Image Skeleton */}
              <div className="flex-1 flex items-center justify-center">
                <div className="w-16 h-16 rounded-full bg-slate-900 shimmer" />
              </div>

              {/* Footer Text Skeletons */}
              <div className="flex flex-col gap-1.5 border-t border-slate-900/60 pt-2.5">
                <div className="w-20 h-3.5 bg-slate-900 rounded shimmer" />
                <div className="flex justify-between items-center w-full mt-0.5">
                  <div className="w-10 h-2.5 bg-slate-900 rounded shimmer" />
                  <div className="w-5 h-2.5 bg-slate-900 rounded shimmer" />
                </div>
              </div>
            </>
          )}
        </div>
      ))}
    </>
  );
};

export default BallSkeleton;
