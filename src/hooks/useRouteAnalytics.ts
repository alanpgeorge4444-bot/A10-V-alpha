import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { logger } from '@/utils/logger';

/**
 * Future-compatible route tracking hook.
 * Captures route and search parameter changes, logging them
 * for local validation and serving as an integration point for future analytics.
 */
export const useRouteAnalytics = (): void => {
  const location = useLocation();

  useEffect(() => {
    const path = location.pathname;
    const search = location.search;

    logger.info('ROUTING', `Track pageview: ${path}${search}`, {
      timestamp: new Date().toISOString(),
      screen: path,
    });

    // Future-compatibility integration point:
    // e.g., window.analytics?.page(path);
  }, [location.pathname, location.search]);
};

export default useRouteAnalytics;
