// How BluChime moves. Every page loads this file in its <head> (before the page is drawn), and it animates the page on its own:
// new buttons, cards, rows, pop-ups and icons need nothing extra. Its styles are in bluchime.css, under "Motion".
//   Taps       rings go out from the finger (the Chime) and the button springs back
//   Icons      each acts out what it is, when its card arrives and when it's tapped or pointed at (ICONS)
//   Cards      all of them on every visit, the top one first and the next half a second later (CARD_GAP): the card rises, its icon
//              pops, its name slides in, and its boxes follow one by one, their numbers rolling up
//   Pop-ups    grow out of what was tapped, and shrink back into it
//   Saving     a button with .is-loading becomes a wheel, then a check if it worked; what's wrong or missing shakes
//   Rows       new ones slide open, deleted ones tip away, changed values flip in, amounts roll like an odometer
//   Pages      slide over each other, and a home's address flies from its row to the page's title
// Pages use: motion.party(kind, element), motion.words(title, line, icon), motion.buzz(), motion.moments(list), motion.whenClear(fn).
// With "reduce motion" on in the phone's settings, things just appear.
window.motion = (() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const calm = () => reduced.matches;
    const springy = window.CSS && CSS.supports('transition-timing-function', 'linear(0, 1)');
    const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
    const SPRING = springy ? 'linear(0, 0.135, 0.423, 0.727, 0.965, 1.107, 1.161, 1.151, 1.109, 1.058, 1.015, 0.988, 0.975, 0.974, 0.98, 0.988, 0.996, 1.001, 1.004, 1.004, 1.004, 1.002, 1.001, 1)' : 'cubic-bezier(0.34, 1.56, 0.64, 1)';
    const CARD_GAP = 500;
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const shown = el => el.isConnected && el.offsetWidth > 0 && el.offsetHeight > 0;
    const nearView = el => { const r = el.getBoundingClientRect(); return r.bottom > -200 && r.top < innerHeight + 200; };
    const accentOf = el => (el.closest('.top-bar, .sky') ? '#ffffff' : el.matches('.btn-danger, .is-danger') ? '#b3261e' : getComputedStyle(el).getPropertyValue('--accent').trim() || '#224d84');

    // --- Taps ---
    const TAPS = 'a[href], button, label, select, summary, [role="button"], [role="option"], input[type="checkbox"], input[type="radio"], input[type="date"]';
    const tapped = e => { const el = e.target instanceof Element && e.target.closest(TAPS); return el && !el.disabled && el.getAttribute('aria-disabled') !== 'true' ? el : null; };
    let tap = { x: innerWidth / 2, y: innerHeight, at: 0, el: null };
    function rings(x, y, color) {
        for (let i = 0; i < 2; i++) {
            const ring = document.createElement('i');
            ring.className = 'ring';
            ring.setAttribute('aria-hidden', 'true');
            ring.style.cssText = 'left:' + x + 'px;top:' + y + 'px;border-color:' + color + ';animation-delay:' + i * 90 + 'ms';
            // (a popover shows over an open pop-up too)
            if (ring.showPopover) ring.popover = 'manual';
            document.body.append(ring);
            if (ring.showPopover) ring.showPopover();
            setTimeout(() => ring.remove(), 950);
        }
    }
    addEventListener('pointerdown', e => {
        clearGhosts();
        const el = tapped(e);
        tap = { x: e.clientX, y: e.clientY, at: performance.now(), el };
        // (big ones, a photo or a map picture, stay put)
        if (!el || calm() || el.offsetHeight > 160) return;
        const to = el.offsetWidth > 260 ? 0.975 : 0.93;
        const press = el.animate({ scale: [1, to] }, { duration: 80, fill: 'forwards' });
        const up = () => {
            removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
            press.cancel();
            el.animate({ scale: [to, 1] }, { duration: 600, easing: SPRING });
        };
        addEventListener('pointerup', up); addEventListener('pointercancel', up);
    }, { capture: true, passive: true });
    let lastRing = 0;
    addEventListener('click', e => {
        clearGhosts();
        const el = tapped(e);
        if (!el || !e.isTrusted) return;
        leavingBy(el, e);
        // (a keyboard's Enter has no place: the middle of the button)
        if (!e.detail) { const r = el.getBoundingClientRect(); tap = { x: r.x + r.width / 2, y: r.y + r.height / 2, at: performance.now(), el }; }
        if (calm() || performance.now() - lastRing < 60) return;
        lastRing = performance.now();
        rings(tap.x, tap.y, accentOf(el));
        el.querySelectorAll('svg').forEach(play);
    }, true);
    // (a mouse pointing at something)
    addEventListener('pointerover', e => {
        if (e.pointerType !== 'mouse' || calm()) return;
        const el = tapped(e);
        if (el && !el.contains(e.relatedTarget)) el.querySelectorAll('svg').forEach(play);
    }, { capture: true, passive: true });
    addEventListener('change', e => {
        if (!calm() && e.target.matches && e.target.matches('input[type="checkbox"], input[type="radio"]')) e.target.animate({ scale: [0.7, 1] }, { duration: 500, easing: SPRING });
    }, true);
    addEventListener('submit', () => clearGhosts(), true);

    // A short buzz, on phones that can (Android), for the moments that matter; Settings turns it off
    const canBuzz = 'vibrate' in navigator && matchMedia('(pointer: coarse)').matches;
    const buzzOff = () => { try { return localStorage.getItem('vibration') === 'off'; } catch (err) { return false; } };
    function buzz(pattern = 20) { if (canBuzz && !buzzOff()) navigator.vibrate(pattern); }

    // --- Icons ---
    // Their drawings are inline SVGs on a 24 x 24 grid. Each kind is found by how one of its lines starts.
    const go = (el, frames, ms, more) => el.animate(frames, { duration: ms, easing: 'ease-in-out', ...more });
    const turn = (el, at, angles, ms, more) => go(el, { transform: angles.map(a => 'rotate(' + a + 'deg)'), transformOrigin: angles.map(() => at) }, ms, more);
    const slide = (el, steps, ms, more) => go(el, { transform: steps.map(([x, y]) => 'translate(' + x + 'px, ' + y + 'px)') }, ms, more);
    function draw(el, ms = 600, delay = 0) {
        if (!el || !el.getTotalLength || el.hasAttribute('stroke-dasharray') || el.hasAttribute('pathLength')) return;
        const n = el.getTotalLength();
        if (n < 1) return;
        go(el, { strokeDasharray: [n + 'px', n + 'px'], strokeDashoffset: [n + 'px', '0px'] }, ms, { delay, fill: 'backwards' });
    }
    const drawAll = svg => [...svg.children].forEach((el, i) => draw(el, 600, i * 70));
    // (parts that are only there while it moves)
    function extra(svg, html, ms) {
        const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        g.innerHTML = html;
        svg.append(g);
        setTimeout(() => g.remove(), ms);
        return [...g.children];
    }
    const ring = svg => turn(svg, '50% 50%', [0, -16, 14, -14, 12, -8, 6, 0], 800);
    const shift = (x, y) => svg => go(svg, { translate: ['0 0', x * 6 + 'px ' + y * 6 + 'px', -x * 6 + 'px ' + -y * 6 + 'px', '0 0'], opacity: [1, 0, 0, 1] }, 600, { easing: 'ease' });
    const hop = svg => go(svg, { translate: ['0 0', '0 -4px', '0 0', '0 -1.5px', '0 0'] }, 650);
    const line = (svg, start) => [...svg.children].find(el => (el.getAttribute('d') || '').startsWith(start));
    const lid = svg => ['M3 6h18', 'M8 6V4'].forEach(d => { const el = line(svg, d); if (el) turn(el, '20px 6px', [0, 28, 28, 0], 900); });
    const shackle = svg => { const el = line(svg, 'M8 11V7') || line(svg, 'M8 10V7') || line(svg, 'M7 11V7'); if (el) go(el, { transform: ['none', 'translateY(-3px) rotate(-20deg)', 'translateY(-3px) rotate(-20deg)', 'none'], transformOrigin: Array(4).fill('16px 10px') }, 950, { easing: EASE }); };
    const ICONS = [
        // the phone rings
        ['M22 16.9', ring],
        // a text is being typed
        ['M21 15a2 2 0 0 1-2 2H7', svg => extra(svg, [8, 12, 16].map(x => '<circle cx="' + x + '" cy="10" r="0.8" fill="currentColor"/>').join(''), 1000).forEach((dot, i) => slide(dot, [[0, 0], [0, -2.5], [0, 0]], 420, { delay: i * 130, iterations: 2 }))],
        // the house's door opens, with the lights on
        [/^M3 10\.5 12 3|^m3 10 9-7/, svg => {
            const [light, door] = extra(svg, '<rect x="10" y="15" width="4" height="6" fill="#ffd873" stroke="none"/><rect x="10" y="15" width="4" height="6" fill="currentColor" stroke="none"/>', 1150);
            go(light, { opacity: [0, 1, 1, 1, 0] }, 1150);
            go(door, { opacity: [0, 1, 1, 1, 0], transform: ['scaleX(1)', 'scaleX(1)', 'scaleX(0.2)', 'scaleX(0.2)', 'scaleX(1)'], transformOrigin: Array(5).fill('10px 18px') }, 1150);
        }],
        // the pen writes
        ['M12 20h9', svg => { draw(line(svg, 'M12 20h9'), 900); const pen = line(svg, 'M16.5 3.5'); if (pen) slide(pen, [[-4, 1], [-1, -1], [-2, 1], [1, -1], [0, 0]], 900); }],
        ['M21.17 6.81', svg => go(svg, { transform: ['none', 'translate(-3px, 2px) rotate(-8deg)', 'translate(1px, -1px) rotate(6deg)', 'translate(-1px, 1px) rotate(-4deg)', 'none'] }, 700)],
        ['M3 6h18', lid],
        [/^M[78] 1[01]V7/, shackle],
        // the pin drops onto the map
        ['M20 10c0 6', svg => go(svg, { translate: ['0 -16px', '0 2px', '0 -3px', '0 0'], opacity: [0, 1, 1, 1] }, 700, { easing: 'ease-out' })],
        [/^M16 2v4/, svg => { hop(svg); draw(line(svg, 'M3 10h18'), 500, 150); }],
        ['M3 17l6-6', drawAll],
        // the link's halves join
        ['M10 13a5', svg => [2.5, -2.5].forEach((n, i) => svg.children[i] && slide(svg.children[i], [[n, -n], [n, -n], [0, 0]], 600, { easing: SPRING }))],
        ['M15 3h6v6', svg => [0, 1].forEach(i => svg.children[i] && slide(svg.children[i], [[0, 0], [3, -3], [0, 0]], 550))],
        ['M9 4V3h6', svg => [...svg.children].slice(2).forEach((el, i) => draw(el, 500, i * 100))],
        // the car drives off and comes back
        ['M5 17h14', svg => go(svg, { translate: ['0 0', '-2px 0', '14px 0', '-14px 0', '0 0'], opacity: [1, 1, 0, 0, 1] }, 900)],
        ['m3 10 9-6', drawAll],
        // the person nods
        [/^M4 21a8|^M19 21v-2/, svg => { const head = svg.querySelector('circle'); if (head) slide(head, [[0, 0], [0, 2], [0, 0], [0, 1.5], [0, 0]], 700); }],
        [/^M18 6 6 18/, svg => turn(svg, '50% 50%', [0, 90], 400, { easing: EASE })],
        ['M12 5v14', svg => turn(svg, '50% 50%', [0, 180], 550, { easing: EASE })],
        ['M12 8v8', svg => turn(svg, '50% 50%', [0, 180], 550, { easing: EASE })],
        ['m6 9 6 6', svg => go(svg, { translate: ['0 0', '0 4px', '0 0'] }, 450)],
        ['m18 15-6-6', svg => go(svg, { translate: ['0 0', '0 -4px', '0 0'] }, 450)],
        [/^M5 12h14|^m9 18 6-6|^m9 6 6 6/, shift(1, 0)],
        [/^m12 19-7-7|^M19 12H5|^m15 18-6-6|^m15 6-6 6/, shift(-1, 0)],
        [/^M20 6 9 17|^m8 12 3 3/, drawAll],
        // the camera takes a picture
        ['M14.5 4h-5', svg => { const lens = svg.querySelector('circle'); if (lens) go(lens, { transform: ['none', 'scale(0.4)', 'none'], transformOrigin: Array(3).fill('12px 13px') }, 450); go(svg, { opacity: [1, 0.35, 1] }, 450); }],
        // the sun comes up in the picture
        [/^m21 1[56]-/, svg => { const sun = svg.querySelector('circle'); if (sun) go(sun, { transform: ['translateY(6px)', 'none'], opacity: [0, 1] }, 700, { easing: EASE }); }],
        [/^m21\.73 18|^M10\.3 3\.9/, svg => go(svg, { translate: ['0 0', '-3px 0', '3px 0', '-2px 0', '2px 0', '0 0'] }, 500)],
        ['m21 21-4.3', svg => go(svg, { translate: ['0 0', '3px -2px', '0 -4px', '-3px -1px', '0 0'] }, 700)],
        [/^M14 [23]H/, svg => { hop(svg); [...svg.children].slice(2).forEach((el, i) => draw(el, 400, 150 + i * 90)); }],
        ['M4 7h16', drawAll],
        ['M12 7v5l3 2', svg => turn(line(svg, 'M12 7v5'), '12px 12px', [0, 360], 800, { easing: EASE })],
        ['M20.6 13.4', ring],
    ];
    const playing = new WeakSet();
    function play(svg) {
        if (calm() || svg.getAttribute('viewBox') !== '0 0 24 24' || playing.has(svg) || svg.closest('.page-loader') || !shown(svg.parentElement)) return;
        const starts = [...svg.children].map(el => el.getAttribute('d') || '');
        const kind = ICONS.find(([key]) => starts.some(d => (key instanceof RegExp ? key.test(d) : d.startsWith(key))));
        playing.add(svg);
        setTimeout(() => playing.delete(svg), 1200);
        (kind ? kind[1] : drawAll)(svg);
    }

    // --- Cards ---
    let live = false, nextCard = 0;
    let arrived = new WeakSet();
    // What's in a card, in order: its boxes, its big number, its rows (what only holds them counts for nothing itself)
    const visible = el => !el.hidden && el.offsetHeight > 0 && getComputedStyle(el).position !== 'absolute';
    const WHOLE = 'a, button, p, h1, h2, h3, form, table, svg, .box, .big, .tile, .task, .settings-section, .home-photos, .agent, .field, .verdict, .net-waiting';
    function piecesOf(card) {
        const parts = el => {
            const inner = el.matches(WHOLE) || [...el.childNodes].some(n => n.nodeType === 3 && n.data.trim()) ? [] : [...el.children].filter(visible);
            return inner.length && inner.every(x => getComputedStyle(x).display !== 'inline') ? inner.flatMap(parts) : [el];
        };
        return [...card.children].filter(el => visible(el) && !el.matches('.card-top')).flatMap(parts).slice(0, 14);
    }
    const BIG = '.big .num, .tile .num, .ring-middle .amount, .summary-big';
    // A card that isn't due yet waits out of sight; scrolled to before its turn, it comes in right away
    const due = new Map();
    function plan(card) {
        if (arrived.has(card) || due.has(card)) return;
        const now = performance.now(), delay = Math.max(0, nextCard - now);
        nextCard = Math.max(now, nextCard) + CARD_GAP;
        if (calm() || !delay) { arrive(card); return; }
        const hide = card.animate({ opacity: [0, 0] }, { duration: 1e7 });
        const start = () => { clearTimeout(timer); due.delete(card); hide.cancel(); if (shown(card)) arrive(card); };
        const timer = setTimeout(start, delay);
        due.set(card, start);
    }
    addEventListener('scroll', () => [...due].filter(([card]) => { const r = card.getBoundingClientRect(); return r.top < innerHeight * 0.9 && r.bottom > 0; })
        .forEach(([, start], i) => setTimeout(start, i * 150)), { passive: true });
    function arrive(card) {
        if (arrived.has(card)) return;
        arrived.add(card);
        card.classList.add('is-visible');
        card.dispatchEvent(new CustomEvent('cardarrive', { bubbles: true }));
        if (calm()) return;
        const back = { fill: 'backwards', easing: EASE };
        card.animate({ opacity: [0, 1], translate: ['0 34px', '0 0'], scale: [0.97, 1] }, { ...back, duration: 700 });
        const head = card.querySelector(':scope > .card-top'), at = (what, frames, options) => head && head.querySelectorAll(what).forEach(el => el.animate(frames, { fill: 'backwards', easing: SPRING, ...options }));
        at('.card-icon', { scale: [0, 1], rotate: ['-50deg', '0deg'] }, { duration: 750, delay: 180 });
        at('h1, h2', { opacity: [0, 1], translate: ['-16px 0', '0 0'] }, { duration: 500, delay: 260, easing: EASE });
        at('.card-tag', { scale: [0, 1] }, { duration: 700, delay: 420 });
        card.querySelectorAll('.step.is-active > h1').forEach(el => el.animate({ scale: [0, 1] }, { duration: 750, delay: 380, fill: 'backwards', easing: SPRING }));
        const pieces = piecesOf(card), start = i => 340 + i * 90;
        pieces.forEach((el, i) => el.animate({ opacity: [0, 1], translate: ['0 20px', '0 0'], scale: [0.96, 1] }, { ...back, duration: 600, delay: start(i) }));
        setTimeout(() => [head, ...pieces].forEach((el, i) => el && setTimeout(() => [...el.querySelectorAll('svg')].slice(0, 4).forEach(play), i * 90)), 560);
        card.querySelectorAll('.bar i').forEach(el => shown(el) && el.animate({ transform: ['scaleX(0)', 'none'], transformOrigin: ['0 50%', '0 50%'] }, { ...back, duration: 900, delay: 700 }));
        card.querySelectorAll(BIG).forEach(el => { if (shown(el) && NUMBER.test(el.textContent.trim())) roll(el, el.textContent.replace(/\d/g, '0'), el.textContent, 450); });
    }
    function arriveAll() {
        const top = new Map([...document.querySelectorAll('.main-card')].filter(c => !arrived.has(c) && shown(c)).map(c => [c, c.getBoundingClientRect().top]));
        const cards = [...top.keys()].sort((a, b) => top.get(a) - top.get(b));
        cards.forEach(plan);
        live = true;
    }

    // --- Pop-ups ---
    // (how one leaves is in bluchime.css: it stays on the page, already closed, while it shrinks; a saved one after its check)
    const leaveTime = dialog => (calm() ? 0 : dialog.classList.contains('is-done') ? 950 : dialog.classList.contains('is-picked') ? 500 : 280);
    const showModal = HTMLDialogElement.prototype.showModal, removeElement = Element.prototype.remove;
    const openedAt = new WeakMap(), pictures = new WeakMap();
    HTMLDialogElement.prototype.showModal = function () {
        this.classList.remove('is-done', 'is-picked');
        this.querySelectorAll('.is-saved').forEach(b => b.classList.remove('is-saved'));
        openedAt.set(this, performance.now());
        showModal.call(this);
        if (calm()) return;
        // It grows out of what was tapped (once what goes in it is in it)
        const at = performance.now() - tap.at < 8000 ? tap : { x: innerWidth / 2, y: innerHeight };
        requestAnimationFrame(() => {
            this.style.setProperty('--from', Math.round(at.x - this.offsetLeft) + 'px ' + Math.round(at.y - this.offsetTop) + 'px');
            // A menu's choices drop in one after another (the ones in view)
            const box = this.getBoundingClientRect();
            [...this.querySelectorAll('.ui-item, .ui-days button, .cm-option')].filter(el => el.offsetTop + el.offsetHeight > (el.offsetParent || this).scrollTop && el.getBoundingClientRect().top < box.bottom).slice(0, 40)
                .forEach((el, i, all) => el.animate({ opacity: [0, 1], translate: ['0 -10px', '0 0'] }, { duration: 420, delay: 70 + i * (all.length > 14 ? 9 : 38), easing: SPRING, fill: 'backwards' }));
        });
        setTimeout(() => [...this.querySelectorAll('svg')].filter(shown).slice(0, 12).forEach((svg, i) => setTimeout(() => play(svg), i * 50)), 260);
    };
    // Picking from a menu: the check draws itself on the pick as the menu leaves
    addEventListener('click', e => {
        const item = e.target instanceof Element && e.target.closest('.ui-item[role="option"]:not(:disabled)');
        if (!item || calm() || item.querySelector('.ui-box')) return;
        item.parentElement.querySelectorAll('[aria-selected="true"]').forEach(x => x.setAttribute('aria-selected', 'false'));
        item.setAttribute('aria-selected', 'true');
        item.closest('dialog').classList.add('is-picked');
        draw(item.querySelector('.ui-mark path'), 260);
    }, true);
    // A closing pop-up's picture: its fields may go straight back to the page, and it's taken off the page; what's leaving is
    // only the picture (without ids or names: the next one may use them)
    addEventListener('close', e => {
        const dialog = e.target;
        if (!(dialog instanceof HTMLDialogElement) || dialog.open || calm()) return;
        const from = [...dialog.querySelectorAll('input, textarea, select')], at = [...dialog.querySelectorAll('*')].filter(el => el.scrollTop).map(el => [[...dialog.querySelectorAll('*')].indexOf(el), el.scrollTop]);
        const copy = dialog.cloneNode(true);
        copy.querySelectorAll('input, textarea, select').forEach((f, i) => { if (f.type !== 'file') f.value = from[i].value; f.checked = from[i].checked; });
        copy.querySelectorAll('*').forEach(el => ['id', 'name', 'for'].forEach(a => el.removeAttribute(a)));
        pictures.set(dialog, { nodes: [...copy.childNodes], at });
    }, true);
    HTMLDialogElement.prototype.remove = function () {
        const picture = pictures.get(this);
        if (!this.isConnected || this.open || calm() || !picture) { removeElement.call(this); return; }
        this.removeAttribute('id');
        this.replaceChildren(...picture.nodes);
        const all = this.querySelectorAll('*');
        picture.at.forEach(([i, top]) => { if (all[i]) all[i].scrollTop = top; });
        setTimeout(() => removeElement.call(this), leaveTime(this));
    };

    // --- Saving ---
    const CHECK = '<svg class="saved-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
    const ROUND = 'inset(0 calc(50% - 24px) round 24px)', FULL = 'inset(0 0px round 24px)';
    const isButton = el => el.matches('button, a.btn') && el.offsetWidth > 60;
    const grow = (btn, from, to) => { if (!calm() && shown(btn)) btn.animate({ clipPath: [from, to] }, { duration: 350, easing: EASE }); };
    const problemIn = box => [...box.querySelectorAll('.form-message, .message.is-error, .is-error, [role="alert"], .task-error, .is-invalid, .has-error')].some(el => shown(el) && (el.matches('.is-invalid, .has-error') || el.textContent.trim()));
    function saved(btn) {
        buzz();
        if (calm()) return;
        btn.classList.add('is-saved');
        btn.querySelectorAll('.saved-check').forEach(x => x.remove());
        btn.insertAdjacentHTML('beforeend', CHECK);
        draw(btn.querySelector('.saved-check path'), 350, 80);
        setTimeout(() => { btn.classList.remove('is-saved'); btn.querySelectorAll('.saved-check').forEach(x => x.remove()); grow(btn, ROUND, FULL); }, 1000);
    }
    // A button that has stopped working: did it save? (in a pop-up: it did if the pop-up closes)
    const ended = new Map(), held = [];
    function settle(btn) {
        const dialog = btn.closest('dialog');
        if (dialog && !dialog.open) return;
        if (!dialog && !problemIn(btn.closest('form, .step, .main-card') || document.body)) { if (shown(btn)) saved(btn); return; }
        grow(btn, ROUND, FULL);
        if (problemIn(dialog || btn.closest('form, .main-card') || document.body)) shake(btn);
    }
    // A pop-up closed by the page while its button was working: it saved, so it stays for the check. (Known before it closes, or
    // it would already be leaving; what was seen to get there waits for watch() below.)
    const closeDialog = HTMLDialogElement.prototype.close;
    HTMLDialogElement.prototype.close = function (value) {
        if (this.open) {
            held.push(...seen.takeRecords());
            const was = held.find(r => r.attributeName === 'class' && (' ' + r.oldValue + ' ').includes(' is-loading ') && this.contains(r.target) && !r.target.classList.contains('is-loading'));
            const btn = this.querySelector('.is-loading') || ended.get(this) || (was && was.target);
            // (not when it's closed by hand while it's still working)
            const byHand = tap.el && tap.el !== btn && performance.now() - tap.at < 200 && this.contains(tap.el);
            if (btn && !byHand && isButton(btn)) { this.classList.add('is-done'); saved(btn); holdUntil = performance.now() + 700; }
            if (held.length) setTimeout(() => { if (held.length) watch([]); });
        }
        closeDialog.call(this, value);
    };
    const shaken = new Map();
    function shake(el) {
        if (calm() || !shown(el) || performance.now() - (shaken.get(el) || -1e9) < 300) return;
        shaken.set(el, performance.now());
        el.animate({ translate: ['0 0', '-8px 0', '7px 0', '-6px 0', '4px 0', '0 0'] }, { duration: 450, easing: 'ease-in-out' });
    }

    // --- Rows, values and amounts ---
    const ROWS = 'li, tr, .field.editable, .setting-row, .split-row, .ie-card, .ps-line, .form-row, [data-row], [data-range], [data-office], [data-officer], .page-link, .lp-tier-row, .lp-fee-row, .llc-entry, .ie-debt-entry, .tc-row, .ms-card, .mp-item, .ln-item, .prop-item, .usage-item, .cost-item, .link-row, .flip-line, .draw-line, .rehab-line, .flow-row, .cf-row, .tl-row, .package-row, .rate-row, .purchase-pick-row, .fm-cond-row, .fm-add-line, .check-line, .sv-line';
    const VALUES = '.v, .vv, .amount, .setting-value, .split-row-value, .cf-value, .flow-balance, .flow-budget-amount, .flow-change, .num, .summary-big, .usage-used, .total-value, .val > span:not(.sr-only), .line b';
    const NUMBER = /^[−+\-–]?\s*\$?[\d,]*\.?\d+\s*%?[KM]?$/;
    // What changes under a pop-up moves once that's out of the way (a saved one stays a moment for its check)
    let holdUntil = 0;
    const hold = () => Math.max(0, holdUntil - performance.now());
    const covered = el => { const own = el.closest('dialog'); return [...document.querySelectorAll('dialog[open]')].some(d => d !== own && !(own && openedAt.get(own) > openedAt.get(d))); };
    let later = [];
    const whenClear = (fn, el = document.body) => { if (covered(el) || hold()) later.push([fn, el]); else fn(); };
    const move = (el, frames, options) => {
        const a = el.animate(frames, { ...options, delay: (options.delay || 0) + hold() });
        if (covered(el)) { a.pause(); whenClear(() => a.play(), el); }
        return a;
    };
    // (amounts are worked out again as a pop-up is filled in: under it they stay as they were, then roll)
    const waiting = new Map();
    const textOf = v => waiting.get(v) || v.textContent;
    addEventListener('close', () => setTimeout(() => {
        const ready = later.filter(([, el]) => !covered(el));
        later = later.filter(x => !ready.includes(x));
        ready.forEach(([fn]) => fn());
        [...waiting].filter(([el]) => !covered(el)).forEach(([el, was]) => {
            waiting.delete(el);
            const now = el.textContent.trim();
            if (now !== was && shown(el) && NUMBER.test(now)) roll(el, was, now); else el.shadowRoot.innerHTML = '<slot></slot>';
        });
    }, hold()), true);
    const ghosts = new Set();
    // (what's on its way out is only a picture: gone the moment anything is tapped, so no form ever counts it)
    function clearGhosts() { ghosts.forEach(g => removeElement.call(g)); ghosts.clear(); }
    function open(el, delay = 0) {
        if (!shown(el)) return;
        const h = el.offsetHeight, s = getComputedStyle(el);
        const flat = s.display.startsWith('table') || s.display === 'inline' || s.position === 'absolute' || s.position === 'fixed';
        move(el, flat ? { opacity: [0, 1], translate: ['0 -8px', '0 0'] }
            : { height: ['0px', h + 'px'], paddingTop: ['0px', s.paddingTop], paddingBottom: ['0px', s.paddingBottom], marginTop: ['0px', s.marginTop], marginBottom: ['0px', s.marginBottom], minHeight: ['0px', '0px'], opacity: [0, 1], overflow: ['clip', 'clip'] },
        { duration: 420, delay, easing: EASE, fill: 'backwards' });
        setTimeout(() => [...el.querySelectorAll('svg')].slice(0, 6).forEach(play), delay + 200);
    }
    const glow = (el, delay = 0) => move(el, { backgroundColor: ['transparent', 'rgba(142, 209, 165, 0.45)', 'rgba(142, 209, 165, 0.45)', 'transparent'] }, { duration: 1600, delay });
    // A row that was deleted (next: what followed it) tips away as the ones under it close up
    function tipAway(row, parent, next) {
        const ghost = row.cloneNode(true);
        [ghost, ...ghost.querySelectorAll('*')].forEach(el => [...el.attributes].forEach(a => { if (/^(id|name|for|data-.*)$/.test(a.name)) el.removeAttribute(a.name); }));
        ghost.classList.add('is-ghost');
        ghost.inert = true;
        ghost.setAttribute('aria-hidden', 'true');
        ghosts.add(ghost);
        parent.insertBefore(ghost, next && next.parentNode === parent ? next : null);
        const h = ghost.offsetHeight, s = getComputedStyle(ghost);
        const done = () => { ghosts.delete(ghost); removeElement.call(ghost); };
        if (!h) { done(); return; }
        move(ghost, { height: [h + 'px', h + 'px', '0px'], paddingTop: [s.paddingTop, s.paddingTop, '0px'], paddingBottom: [s.paddingBottom, s.paddingBottom, '0px'], marginTop: [s.marginTop, s.marginTop, '0px'], marginBottom: [s.marginBottom, s.marginBottom, '0px'],
            minHeight: ['0px', '0px', '0px'], opacity: [1, 0.6, 0], transform: ['none', 'translateX(30px) rotate(3deg)', 'translateX(70px) rotate(5deg) scale(0.7)'] }, { duration: 480, easing: 'ease-in' }).finished.then(done, done);
    }
    // An amount's digits roll from the old ones to the new ones. The page's own text stays as it is: the rolling is drawn over it
    // (in a shadow root), so anything that reads the amount gets the new one right away.
    function roll(el, from, to, delay = 0) {
        let root = el.shadowRoot;
        delay += hold();
        if (!root) { try { root = el.attachShadow({ mode: 'open' }); } catch (err) { flip(el); return; } }
        const old = from.replace(/\D/g, ''), digits = to.replace(/\D/g, '');
        let left = digits.length;
        root.innerHTML = '<style>.d{position:relative;display:inline-block;overflow:clip}.d b{visibility:hidden;font-weight:inherit}.d span{position:absolute;left:50%;top:0;translate:-50% 0;text-align:center}.d i{display:block;font-style:normal}</style><span class="all" aria-hidden="true">'
            + [...to].map(c => (/\d/.test(c) ? '<span class="d" data-to="' + c + '" data-from="' + (old[old.length - left] || 0) + '" data-n="' + left-- + '"><b>' + c + '</b><span>' + [...'0123456789'].map(n => '<i>' + n + '</i>').join('') + '</span></span>' : c.replace(/[<&]/g, ''))).join('') + '</span>';
        const all = root.querySelector('.all');
        const reels = [...root.querySelectorAll('.d')].map(d => d.lastChild.animate({ transform: ['translateY(-' + d.dataset.from * 10 + '%)', 'translateY(-' + d.dataset.to * 10 + '%)'] },
            { duration: 900, delay: delay + (d.dataset.n - 1) * 45, fill: 'both', easing: EASE }).finished);
        Promise.allSettled(reels).then(() => { if (root.contains(all)) root.innerHTML = '<slot></slot>'; });
    }
    const flip = el => { move(el, { transform: ['perspective(400px) rotateX(-85deg)', 'none'], opacity: [0, 1] }, { duration: 500, fill: 'backwards', easing: EASE }); glow(el); };
    function changed(el, was) {
        const now = el.textContent.trim();
        was = was.trim();
        if ((now === was && !waiting.has(el)) || !now || !shown(el) || !nearView(el)) return;
        if (NUMBER.test(now) && !el.children.length && covered(el)) {
            if (!el.shadowRoot) try { el.attachShadow({ mode: 'open' }); } catch (err) { return; }
            if (!waiting.has(el)) waiting.set(el, was);
            el.shadowRoot.textContent = waiting.get(el);
            return;
        }
        if (NUMBER.test(now) && !el.children.length) { roll(el, NUMBER.test(was) ? was : now.replace(/\d/g, '0'), now); return; }
        if (was && was !== 'Loading...') flip(el);
    }
    const leaves = nodes => nodes.flatMap(n => (n.nodeType === 1 ? [n, ...n.querySelectorAll(ROWS)] : [])).filter(el => el.matches(ROWS) && !el.querySelector(ROWS) && !el.closest('.is-ghost'));
    // What a row is, whatever its amounts are now
    const keyOf = row => { let t = row.textContent; row.querySelectorAll(VALUES).forEach(v => { t = t.replace(v.textContent, ''); }); return t.replace(/[\d$,.%\s]+/g, ' ').trim().slice(0, 120); };
    // A list drawn again: only what's different moves
    function redrawn(gone, added) {
        const was = new Map(), rows = leaves(added);
        // (amounts that aren't in a row, and a part that was folded in the old one and isn't in the new one, or the other way)
        const all = (nodes, what) => nodes.flatMap(n => (n.nodeType === 1 ? [...(n.matches(what) ? [n] : []), ...n.querySelectorAll(what)] : []));
        const loose = nodes => all(nodes, VALUES).filter(v => !v.closest(ROWS)), a = loose(gone), b = loose(added);
        if (a.length === b.length) b.forEach((v, i) => changed(v, textOf(a[i])));
        const folds = new Map(all(gone, '[id]').map(el => [el.id, el.hidden]));
        all(added, '[id]').forEach(el => { if (folds.has(el.id) && folds.get(el.id) !== el.hidden) toggled(el, folds.get(el.id)); });
        leaves(gone).forEach(r => { const k = keyOf(r); if (!was.has(k)) was.set(k, []); was.get(k).push(r); });
        const fresh = [];
        let same = null;
        const after = new Map();   // an old row -> the new row that took its place
        rows.forEach(row => {
            const old = (was.get(keyOf(row)) || []).shift();
            if (!old) { fresh.push(row); return; }
            after.set(old, row);
            same = row;
            const x = [...old.querySelectorAll(VALUES)], y = [...row.querySelectorAll(VALUES)];
            if (x.length === y.length) y.forEach((v, i) => changed(v, textOf(x[i])));
        });
        if (!was.size && rows.length > 1) { rows.filter(shown).slice(0, 12).forEach((r, i) => open(r, i * 45)); return; }
        if (!same) { added.filter(n => n.nodeType === 1 && shown(n)).slice(0, 12).forEach((n, i) => move(n, { opacity: [0, 1], translate: ['0 8px', '0 0'] }, { duration: 350, delay: i * 40, easing: EASE, fill: 'backwards' })); return; }
        if (fresh.length <= 6) fresh.filter(shown).forEach(r => { open(r); glow(r, 250); });
        const lost = [...was.values()].flat().filter(r => !r.matches('form, .is-editing'));
        if (lost.length && lost.length <= 4) lost.forEach(r => {
            let before = r.previousElementSibling;
            while (before && !after.has(before)) before = before.previousElementSibling;
            const next = r.nextElementSibling && after.get(r.nextElementSibling), prev = before && after.get(before);
            if (prev) tipAway(r, prev.parentNode, prev.nextSibling); else if (next) tipAway(r, next.parentNode, next);
        });
    }

    // --- What changes on the page ---
    const skip = n => n.nodeType === 1 && (n instanceof SVGElement || n.matches('.ring, .confetti-canvas, .big-words, script, style, option, .price-pin, .is-ghost'));
    function watch(records) {
        const lists = new Map(), classes = new Map();
        records = held.splice(0).concat(records);
        for (const r of records) {
            const el = r.target;
            if (r.type === 'attributes') {
                if (r.attributeName === 'class') { if (!classes.has(el)) classes.set(el, []); classes.get(el).push(' ' + (r.oldValue || '') + ' '); }
                else if (r.attributeName === 'hidden') toggled(el, r.oldValue !== null);
                else if (r.attributeName === 'aria-invalid' && el.getAttribute('aria-invalid') === 'true') shake(el);
            } else if (live && !(el instanceof SVGElement)) {
                const added = [...r.addedNodes].filter(n => !skip(n)), gone = [...r.removedNodes].filter(n => !skip(n));
                if (!added.length && !gone.length) continue;
                if (!lists.has(el)) lists.set(el, { added: [], gone: [], next: r.nextSibling });
                const l = lists.get(el);
                l.added.push(...added); l.gone.push(...gone); l.next = r.nextSibling;
            }
        }
        classes.forEach((was, el) => {
            const has = c => el.classList.contains(c), had = c => was[0].includes(' ' + c + ' ');
            if (el === document.body) { if (had('is-checking') && !has('is-checking')) arriveAll(); return; }
            if (has('is-loading') !== had('is-loading') && isButton(el)) { if (has('is-loading')) { if (!el.querySelector('.btn-spinner, .spinner')) el.insertAdjacentHTML('beforeend', '<span class="btn-spinner" aria-hidden="true"></span>'); grow(el, FULL, ROUND); } else if (!has('is-saved')) { const d = el.closest('dialog'); if (d) { ended.set(d, el); setTimeout(() => ended.delete(d), 0); } setTimeout(settle, 0, el); } }
            // (cleared and marked again by the same tap counts too)
            ['is-invalid', 'has-error'].forEach(c => { if (has(c) && (!had(c) || was.length > 1)) shake(el); });
        });
        if (calm()) return;
        const inNew = new Set([...lists.values()].flatMap(l => l.added));
        lists.forEach((l, el) => {
            const dialog = el.closest('dialog');
            if (!el.isConnected || inNew.has(el) || el.closest('.page-loader, .ui-pop, #map') || !(el.offsetWidth || (el.parentElement && el.parentElement.offsetWidth)) || (dialog && (!dialog.open || performance.now() - openedAt.get(dialog) < 400))) return;
            const wasText = l.gone.map(n => n.textContent).join('');
            if (el.matches(VALUES)) { changed(el, el.children.length || !l.gone.length ? wasText : l.gone[0].textContent); return; }
            if (el.matches('.form-message, [role="alert"], .message')) {
                if (!el.textContent.trim() || el.textContent === wasText) return;
                shake(el);
                // (and the field it's about, which the page put the cursor in)
                const field = document.activeElement, box = el.closest('form, dialog');
                if (field && box && box.contains(field) && field.matches('input, textarea')) shake(field);
                return;
            }
            const added = l.added.filter(n => n.nodeType === 1 && n.isConnected), gone = l.gone.filter(n => n.nodeType === 1 && !n.isConnected && !l.added.includes(n));
            if (added.length && gone.length) redrawn(gone, added);
            else if (added.length) { const rows = leaves(added); (rows.length > 1 ? rows : added).filter(shown).slice(0, 12).forEach((n, i) => { if (n.matches('.main-card')) plan(n); else open(n, i * 45); }); }
            else gone.filter(n => n.matches(ROWS + ', .task, .snw-line, .links-section')).slice(0, 4).forEach(n => tipAway(n, el, l.next));
        });
        seen.takeRecords();
    }
    // Something shown or hidden: it unfolds; closed again by its own button, it folds back up
    function toggled(el, wasHidden) {
        if (!live || el.hidden === wasHidden || el instanceof SVGElement || skip(el)) return;
        if (!el.hidden) {
            if (el.matches('.main-card')) { if (shown(el)) plan(el); return; }
            if (calm() || !shown(el)) return;
            const rows = leaves([el]).filter(shown);
            open(el);
            if (rows.length > 1) rows.slice(0, 14).forEach((r, i) => move(r, { opacity: [0, 1], translate: ['0 12px', '0 0'] }, { duration: 420, delay: 80 + i * 40, easing: EASE, fill: 'backwards' }));
        } else if (!calm() && tap.el && tap.el.closest('[aria-expanded]') && performance.now() - tap.at < 800) {
            el.classList.add('is-folding');
            const h = el.offsetHeight;
            const done = () => el.classList.remove('is-folding');
            if (!h) { done(); return; }
            el.animate({ height: [h + 'px', '0px'], opacity: [1, 0], overflow: ['clip', 'clip'], minHeight: ['0px', '0px'] }, { duration: 280, easing: EASE }).finished.then(done, done);
        }
    }
    const seen = new MutationObserver(watch);
    seen.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeOldValue: true, attributeFilter: ['class', 'hidden', 'aria-invalid'] });

    // --- Pages ---
    // The page being left notes where the tap went; the next one slides in (bluchime.css), with the bar in place and, under it,
    // the loading animation without its full blue screen
    let leaving = null, came = null;
    function leavingBy(el, e) {
        if (!el.matches('a[href]') || e.metaKey || e.ctrlKey || e.shiftKey || el.target === '_blank') return;
        const street = el.matches('.page-link') && /^\/pages\b/.test(el.getAttribute('href')) && el.querySelector('.page-link-street'), sub = street && el.querySelector('.page-link-sub');
        leaving = { at: Date.now(), back: el.matches('#back-link, .brand') || el.getAttribute('aria-label') === 'Back' || el.pathname === '/', title: street ? street.textContent : '', sub: sub ? sub.textContent : '', street };
    }
    try {
        const kind = (performance.getEntriesByType('navigation')[0] || {}).type;
        came = JSON.parse(sessionStorage.getItem('motionNav') || 'null');
        sessionStorage.removeItem('motionNav');
        if (kind === 'reload' || !came || Date.now() - came.at > 15000) came = null;
    } catch (err) { came = null; }
    if (came) document.documentElement.classList.add('is-moving');
    addEventListener('pagehide', () => {
        const by = leaving && Date.now() - leaving.at < 4000 ? leaving : {};
        try { sessionStorage.setItem('motionNav', JSON.stringify({ at: Date.now(), back: by.back, title: by.title, sub: by.sub })); } catch (err) { /* (private browsing: pages just load) */ }
    });
    // (a page the browser kept as it was: its cards come in again)
    addEventListener('pageshow', e => {
        if (!e.persisted) return;
        came = leaving = null;
        try { sessionStorage.removeItem('motionNav'); } catch (err) { /* nothing kept */ }
        if (document.body.classList.contains('is-checking')) return;
        arrived = new WeakSet(); nextCard = 0;
        arriveAll();
    });
    // The title it was tapped by, until the page has its own
    function fillTitle() {
        const h1 = came && came.title && document.getElementById('house-street');
        if (!h1 || h1.dataset.filled) return h1;
        h1.dataset.filled = '1';
        h1.textContent = came.title;
        document.getElementById('house-city').textContent = came.sub || '';
        return h1;
    }
    addEventListener('pageswap', e => {
        if (!e.viewTransition || !leaving || !leaving.street) return;
        const el = leaving.street;
        el.style.viewTransitionName = 'address';
        e.viewTransition.finished.finally(() => { el.style.viewTransitionName = ''; });
    });
    addEventListener('pagereveal', e => {
        const h1 = fillTitle();
        if (!e.viewTransition) return;
        const from = window.navigation && navigation.activation, older = from && from.navigationType === 'traverse' && from.from && from.entry.index < from.from.index;
        if (e.viewTransition.types && (older || (came && came.back))) e.viewTransition.types.add('back');
        if (!h1) return;
        h1.style.viewTransitionName = 'address';
        h1.style.width = 'fit-content';
        e.viewTransition.finished.finally(() => { h1.style.viewTransitionName = ''; h1.style.width = ''; });
    });
    addEventListener('DOMContentLoaded', () => { fillTitle(); if (!document.body.classList.contains('is-checking')) arriveAll(); });

    // --- Celebrations ---
    const COLORS = ['#224d84', '#5a8ac6', '#a9c3e4', '#f5d76e', '#8ed1a5', '#d9691e'];
    // kind: 'small' (a finished task, out of el), 'big' (signed, accepted) or 'fireworks' (closing day)
    function party(kind = 'small', el) {
        if (calm()) return;
        const canvas = document.createElement('canvas'), dpr = Math.min(2, devicePixelRatio || 1);
        canvas.className = 'confetti-canvas';
        canvas.setAttribute('aria-hidden', 'true');
        canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
        document.body.append(canvas);
        const g = canvas.getContext('2d'), R = Math.random, bits = [];
        g.scale(dpr, dpr);
        const burst = (x, y, n, speed, delay = 0, spark = false) => {
            const color = COLORS[Math.floor(R() * COLORS.length)];
            for (let i = 0; i < n; i++) {
                const a = spark ? i / n * Math.PI * 2 : -Math.PI / 2 + (R() - 0.5) * 2.6, v = speed * (spark ? 0.85 + R() * 0.3 : 0.4 + R());
                bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: R() * 6, vr: (R() - 0.5) * 0.3, s: 5 + R() * 6, c: spark ? (R() < 0.75 ? color : '#ffe9a8') : COLORS[Math.floor(R() * COLORS.length)],
                    shape: spark ? 3 : Math.floor(R() * (kind === 'small' ? 2 : 3)), t: -delay, life: spark ? 70 : 140 });
            }
        };
        const box = el ? el.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
        if (kind === 'small') burst(box.left + box.width / 2, box.top + box.height / 2, 60, 9);
        else if (kind === 'big') { burst(innerWidth * 0.1, innerHeight * 0.75, 90, 17); burst(innerWidth * 0.9, innerHeight * 0.75, 90, 17, 12); }
        else { for (let i = 0; i < 9; i++) burst(innerWidth * (0.12 + R() * 0.76), innerHeight * (0.14 + R() * 0.4), 54, 5.5 + R() * 2, i * 17, true); burst(innerWidth / 2, innerHeight, 120, 21, 40); }
        let last = performance.now();
        // (step: how many 60ths of a second went by, so a 120 Hz phone isn't twice as fast)
        (function frame(now) {
            const step = Math.min(3, (now - last) / 16.7);
            last = now;
            g.clearRect(0, 0, innerWidth, innerHeight);
            let going = false;
            for (const p of bits) {
                p.t += step;
                if (p.t < 0) { going = true; continue; }
                if (p.t > p.life) continue;
                going = true;
                const drag = Math.pow(p.shape === 3 ? 0.97 : 0.985, step);
                p.vy = p.vy * drag + (p.shape === 3 ? 0.06 : 0.28) * step; p.vx *= drag;
                p.x += p.vx * step; p.y += p.vy * step; p.r += p.vr * step;
                g.globalAlpha = Math.min(1, (p.life - p.t) / 30);
                g.fillStyle = p.c;
                g.save();
                g.translate(p.x, p.y);
                g.rotate(p.shape === 3 ? 0 : p.r);
                g.beginPath();
                if (p.shape === 0) g.rect(-p.s / 2, -p.s / 3 * Math.abs(Math.cos(p.t * 0.16)), p.s, p.s * 0.66 * Math.abs(Math.cos(p.t * 0.16)) + 0.5);
                else if (p.shape !== 2) g.arc(0, 0, p.shape === 3 ? 2.4 : p.s / 2.4, 0, Math.PI * 2);
                // (a little house)
                else { const s = p.s * 0.8; [[-s, 0], [0, -s], [s, 0], [s * 0.7, 0], [s * 0.7, s], [-s * 0.7, s], [-s * 0.7, 0]].forEach(([x, y]) => g.lineTo(x, y)); }
                g.fill();
                g.restore();
            }
            if (going) requestAnimationFrame(frame); else canvas.remove();
        })(last);
    }
    const DRAWINGS = {
        home: '<path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
        sign: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
        check: '<circle cx="12" cy="12" r="10"/><path d="m8 12 3 3 5-6"/>',
    };
    // Big words over the page for a few seconds (a tap takes them away)
    async function words(title, line, drawing) {
        const box = document.createElement('div');
        box.className = 'big-words';
        box.setAttribute('role', 'status');
        box.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + DRAWINGS[drawing] + '</svg><b></b><span></span>';
        box.querySelector('b').textContent = title;
        box.querySelector('span').textContent = line || '';
        document.body.append(box);
        if (!calm()) box.querySelectorAll('path, circle').forEach(p => draw(p, 1000, 150));
        await Promise.race([wait(3600), new Promise(r => box.addEventListener('click', r, { once: true }))]);
        box.classList.add('is-leaving');
        setTimeout(() => box.remove(), 400);
    }
    // The big moments (the API's myMoments, each once for each person): [{ stage, title, line }]
    const STAGES = { signed: ['big', 'sign'], accepted: ['big', 'check'], closed: ['fireworks', 'home'] };
    function moments(list) {
        // (of several, the biggest: closing day, then an accepted offer, then a signed document)
        const order = Object.keys(STAGES), top = [...(list || [])].sort((a, b) => order.indexOf(b.stage) - order.indexOf(a.stage))[0];
        if (!top) return;
        whenClear(() => {
            const [kind, drawing] = STAGES[top.stage];
            party(kind);
            words(top.title, top.line, drawing);
            buzz([30, 60, 30]);
        });
    }

    return { party, words, buzz, moments, whenClear, canBuzz, buzzOff, play, EASE, SPRING };
})();
