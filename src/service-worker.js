/* eslint-disable no-restricted-globals */
/**
 * Keeps a copy of the app on the device so it opens without a connection.
 * Create React App builds this file in production only.
 * Knitting data lives in localStorage and is never touched here.
 */
import { precacheAndRoute, createHandlerBoundToURL, cleanupOutdatedCaches } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';

cleanupOutdatedCaches();

// The build fills in the list of app files
precacheAndRoute(self.__WB_MANIFEST);

// Opening any address within the app serves the saved page
registerRoute(new NavigationRoute(createHandlerBoundToURL(`${process.env.PUBLIC_URL}/index.html`)));

// A new version waits until the knitter chooses to update
self.addEventListener('message', (event) => {
    if (event.data?.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});
