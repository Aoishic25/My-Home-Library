// Asks the app to sync with Goodreads after the page has loaded, and shows any changes
fetch('/tracker/sync/auto', { method: 'POST' })
    .then((res) => (res.ok ? res.json() : null))
    .then((result) => {
        if (!result || !result.changed) return;
        // The bookcase redraws itself and cancels the event; other pages reload
        if (!document.dispatchEvent(new CustomEvent('tracker:synced', { cancelable: true }))) return;
        // Don't throw away something being typed or chosen
        if (!document.activeElement.matches('input, select, textarea')) window.location.reload();
    })
    .catch(() => {}); // the Sync button still reports errors
