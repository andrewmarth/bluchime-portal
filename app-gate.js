// On phones and tablets the portal only runs as the installed app: in a regular browser tab every page is covered
// by a screen that explains how to install it, with a button for the visitor's device (Android or iPhone/iPad).
// Computers use the portal in the browser as normal. The local preview server is left open too.
(function () {
    const PREVIEW_HOST = '127.0.0.1:5175';
    const installed = ['standalone', 'fullscreen', 'minimal-ui'].some(m => matchMedia('(display-mode: ' + m + ')').matches)
        || navigator.standalone === true;
    if (installed || location.host === PREVIEW_HOST) return;

    const ua = navigator.userAgent;
    const device = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'ios'
        : /Android/.test(ua) ? 'android' : 'desktop';
    if (device === 'desktop') return;

    // Hide the page right away so nothing flashes before the gate is drawn
    const style = document.createElement('style');
    style.textContent = `
        html, body { overflow: hidden !important; background: #224d84 !important; }
        body > *:not(#app-gate) { display: none !important; }
        #app-gate {
            position: fixed; inset: 0; z-index: 2147483647; overflow-y: auto;
            display: flex; flex-direction: column; align-items: center;
            padding: calc(env(safe-area-inset-top, 0px) + 28px) 20px calc(env(safe-area-inset-bottom, 0px) + 24px);
            background: #224d84; font-family: 'Outfit', sans-serif; line-height: 1.5; color: #17212e;
            -webkit-tap-highlight-color: transparent;
        }
        :where(#app-gate *) { box-sizing: border-box; margin: 0; padding: 0; }
        #app-gate .brand { --logo: 32px; }
        .ag-card { width: 100%; max-width: 420px; margin: auto 0; padding: 32px 24px 28px; border-radius: 16px; background: #fff; text-align: center; animation: ag-rise 0.5s cubic-bezier(0.22, 1, 0.36, 1) both; }
        @keyframes ag-rise { from { opacity: 0; transform: translateY(16px); } }
        .ag-icon { display: block; width: 76px; height: 76px; border-radius: 18px; margin: 0 auto 18px; }
        .ag-card h1 { font-size: 1.6rem; font-weight: 600; line-height: 1.2; margin-bottom: 8px; }
        .ag-lead { font-size: 1.02rem; color: #5a6675; }
        .ag-btn {
            display: flex; align-items: center; justify-content: center; gap: 8px;
            width: 100%; min-height: 52px; margin-top: 22px; padding: 12px 24px;
            border: none; border-radius: 999px; background: #224d84; color: #fff;
            font: 500 1.05rem 'Outfit', sans-serif; cursor: pointer; transition: background-color 0.2s ease;
        }
        @media (hover: hover) { .ag-btn:hover { background: #193b67; } }
        .ag-btn:focus-visible { outline: 2px solid #5a8ac6; outline-offset: 2px; }
        .ag-btn svg { width: 20px; height: 20px; }
        .ag-steps { display: none; list-style: none; margin-top: 20px; text-align: left; counter-reset: ag; }
        .ag-steps.is-open { display: block; animation: ag-rise 0.35s cubic-bezier(0.22, 1, 0.36, 1) both; }
        .ag-steps li { position: relative; padding: 10px 0 10px 44px; counter-increment: ag; font-size: 0.98rem; }
        .ag-steps li + li { border-top: 1px solid #e0e5eb; }
        .ag-steps li::before {
            content: counter(ag); position: absolute; left: 0; top: 8px;
            width: 30px; height: 30px; border-radius: 50%; background: #e8eef6; color: #224d84;
            display: flex; align-items: center; justify-content: center; font-weight: 600; font-size: 0.9rem;
        }
        .ag-steps b, .ag-lead b { font-weight: 600; }
        .ag-steps svg { width: 18px; height: 18px; vertical-align: -3px; margin: 0 2px; color: #224d84; }
        .ag-note { margin-top: 16px; font-size: 0.88rem; color: #5a6675; }
        @media (prefers-reduced-motion: reduce) { .ag-card, .ag-steps.is-open { animation: none; } }
    `;
    document.head.appendChild(style);

    const SHARE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-label="Share"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';
    const DOTS = '<svg viewBox="0 0 24 24" fill="currentColor" aria-label="menu"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>';
    const DOWNLOAD = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M5 20h14"/></svg>';

    const COPY = {
        ios: {
            button: 'Add to Home Screen',
            steps: [
                'Tap the ' + SHARE + ' Share button. In Safari it can be inside the ••• menu next to the address bar.',
                'Scroll down and tap <b>Add to Home Screen</b>.',
                'Tap <b>Add</b>, then open <b>BluChime</b> from your home screen.'
            ],
            note: 'Opened this from Instagram, Facebook or a text preview? Open the link in Safari first.'
        },
        android: {
            button: 'Install the app',
            steps: [
                'Tap the ' + DOTS + ' menu in the top corner of Chrome.',
                'Tap <b>Install app</b> or <b>Add to Home screen</b>.',
                'Tap <b>Install</b>, then open <b>BluChime</b> from your home screen.'
            ],
            note: 'Already installed? Open BluChime from your home screen or app drawer.'
        }
    }[device];

    // Android Chrome hands over a native install prompt; keep it for the button
    let installPrompt = null;
    addEventListener('beforeinstallprompt', (event) => {
        event.preventDefault();
        installPrompt = event;
    });
    addEventListener('appinstalled', () => showInstalled());

    let gate;
    function showInstalled() {
        if (!gate) return;
        gate.querySelector('h1').textContent = 'You\'re all set';
        gate.querySelector('.ag-lead').innerHTML = 'Open <b>BluChime</b> from your home screen to sign in.';
        gate.querySelector('.ag-btn').remove();
        gate.querySelector('.ag-steps').remove();
        gate.querySelector('.ag-note').remove();
    }

    function draw() {
        gate = document.createElement('div');
        gate.id = 'app-gate';
        gate.setAttribute('role', 'dialog');
        gate.setAttribute('aria-modal', 'true');
        gate.setAttribute('aria-labelledby', 'app-gate-title');
        gate.innerHTML = '<div class="brand"><img src="/images/bluchime-logo-white.svg" alt="BluChime" width="150" height="24"><span>BROKERED BY COMPASS</span></div><div class="ag-card">'
            + '<img class="ag-icon" src="/icons/apple-touch-icon.png" alt="">'
            + '<h1 id="app-gate-title">Install the app</h1>'
            + '<p class="ag-lead">Your client portal works as an app on your phone. Add it to your home screen to sign in.</p>'
            + '<button type="button" class="ag-btn">' + DOWNLOAD + '<span>' + COPY.button + '</span></button>'
            + '<ol class="ag-steps">' + COPY.steps.map(s => '<li>' + s + '</li>').join('') + '</ol>'
            + '<p class="ag-note">' + COPY.note + '</p>'
            + '</div>';
        document.body.prepend(gate);

        gate.querySelector('.ag-btn').addEventListener('click', async () => {
            if (installPrompt) {
                installPrompt.prompt();
                const choice = await installPrompt.userChoice;
                installPrompt = null;
                if (choice.outcome === 'accepted') return showInstalled();
            }
            gate.querySelector('.ag-steps').classList.add('is-open');
        });
    }

    if (document.body) draw();
    else document.addEventListener('DOMContentLoaded', draw);
})();
