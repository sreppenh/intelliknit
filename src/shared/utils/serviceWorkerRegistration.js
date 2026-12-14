/**
 * Registers the offline service worker and reports when a new version is ready
 */

import IntelliKnitLogger from './ConsoleLogging';

export const registerServiceWorker = async (onUpdateReady) => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;

    try {
        const registration = await navigator.serviceWorker.register(`${process.env.PUBLIC_URL}/service-worker.js`);

        // A controller means an older version is running, so this is an update
        const reportIfWaiting = () => {
            if (registration.waiting && navigator.serviceWorker.controller) {
                onUpdateReady(registration.waiting);
            }
        };

        reportIfWaiting();
        registration.addEventListener('updatefound', () => {
            const worker = registration.installing;
            worker?.addEventListener('statechange', () => {
                if (worker.state === 'installed') reportIfWaiting();
            });
        });

        // Home screen apps are often resumed rather than reopened, so check again
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
                registration.update().catch(() => { }); // fails when offline
            }
        });
    } catch (error) {
        IntelliKnitLogger.error('Offline support could not start', error);
    }
};

export const applyUpdate = (worker) => {
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
    worker.postMessage({ type: 'SKIP_WAITING' });
};
