// Dark, light, or follow the device. The choice is kept on this device and applies to every page.
(function () {
    var KEY = 'mhl-theme';
    var root = document.documentElement;
    var NEXT = { auto: 'light', light: 'dark', dark: 'auto' };
    var ICON = { auto: '◐', light: '☀', dark: '☾' };
    var NAME = { auto: 'Theme: follows your device', light: 'Theme: light', dark: 'Theme: dark' };
    var button;

    function mode() {
        try { return localStorage.getItem(KEY) || 'auto'; } catch (err) { return 'auto'; }
    }

    function apply() {
        var m = mode();
        var light = m === 'light' || (m === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches);
        root.classList.toggle('theme-light', light);
        if (button) { button.textContent = ICON[m]; button.title = button.ariaLabel = NAME[m] + '. Tap to change.'; }
    }

    apply(); // before the page is drawn, so there is no flash
    if (window.matchMedia) matchMedia('(prefers-color-scheme: light)').addEventListener('change', apply);

    document.addEventListener('DOMContentLoaded', function () {
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'theme-toggle';
        button.onclick = function () {
            try { localStorage.setItem(KEY, NEXT[mode()]); } catch (err) { /* private mode: it just will not be remembered */ }
            apply();
        };
        // in the top bar where there is one, so it never floats over the page
        (document.querySelector('.topbar') || document.body).appendChild(button);
        apply();
    });
})();
