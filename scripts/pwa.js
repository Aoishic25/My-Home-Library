// Registers the service worker that makes "Add to Home Screen" install the library as an app
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
