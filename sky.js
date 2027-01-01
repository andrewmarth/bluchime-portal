// The Arizona sky: behind the home page's greeting, and behind the Sign In and Sign Up card. It follows the real time in
// Phoenix (sunrise, day, sunset, then stars with the houses' windows lit). Load it right after the page's <div class="sky">;
// it draws the scene in there, behind whatever the page put in it. Its styles are in bluchime.css, under "Sky".
// sky.draw(box): the same sky in another box, over the map's neighborhood (the home page's link to the flip map).
// sky.hello(): "Good morning", "Good afternoon" or "Good evening".
window.sky = (() => {
    const LAT = 33.45 * Math.PI / 180, LON = -112.07;
    // Minutes since midnight in Phoenix (always 7 hours behind UTC: no daylight saving), and the day's sunrise and sunset
    // (NOAA's formula, within a minute or two)
    function clock(now = new Date()) {
        const p = new Date(now.getTime() - 7 * 3600000);
        const day = Math.floor((p - Date.UTC(p.getUTCFullYear(), 0, 1)) / 86400000), g = 2 * Math.PI / 365 * day, { sin, cos, tan, acos, PI } = Math;
        const eq = 229.18 * (0.000075 + 0.001868 * cos(g) - 0.032077 * sin(g) - 0.014615 * cos(2 * g) - 0.040849 * sin(2 * g));
        const tilt = 0.006918 - 0.399912 * cos(g) + 0.070257 * sin(g) - 0.006758 * cos(2 * g) + 0.000907 * sin(2 * g) - 0.002697 * cos(3 * g) + 0.00148 * sin(3 * g);
        const half = acos(cos(90.833 * PI / 180) / (cos(LAT) * cos(tilt)) - tan(LAT) * tan(tilt)) * 180 / PI;
        const noon = 720 - 4 * LON - eq - 420;
        return { at: p.getUTCHours() * 60 + p.getUTCMinutes(), sunrise: noon - 4 * half, sunset: noon + 4 * half };
    }
    // How the sky looks: its colors, and how high the sun (or moon) is over the bottom of the scene, in px
    function look({ at, sunrise, sunset }) {
        const part = (from, to) => (at - from) / (to - from);
        if (at >= sunrise - 40 && at < sunrise + 75) return { kind: 'dawn', height: 62 + 96 * part(sunrise - 40, sunrise + 75) };
        if (at >= sunrise + 75 && at < sunset - 75) return { kind: 'day', height: 214 };
        if (at >= sunset - 75 && at < sunset + 30) return { kind: 'sunset', height: 158 - 96 * part(sunset - 75, sunset + 30) };
        return { kind: 'night', height: 208 };
    }
    const hello = (at = clock().at) => (at >= 240 && at < 720 ? 'Good morning' : at >= 720 && at < 1020 ? 'Good afternoon' : 'Good evening');

    // The land: a 900px stretch that repeats to both sides (its two ends are the same height)
    const house = ([x, s], y = 81) => `<g transform="translate(${x} ${y}) scale(${s})"><path fill="var(--g)" d="M-22 5V-13L0-29 22-13V5zM10-22V-31H15V-18z"/><path fill="var(--win)" d="M-13-10h7v7h-7zM6-10h7v7H6z"/><path fill="var(--m2)" d="M-3.500-9h7V4h-7z"/></g>`;
    const cactus = ([x, s], y = 86) => `<path fill="none" stroke="var(--g)" stroke-width="5" stroke-linecap="round" transform="translate(${x} ${y}) scale(${s})" d="M0 0V-38M0-12H-9V-24M0-17H9V-29"/>`;
    const LAND = `<svg class="sky-land" viewBox="0 0 4500 110" width="4500" height="110"><defs><g id="sky-tile">
        <path fill="var(--m1)" d="M0 52 40 34 78 40 118 10 142 8 160 20 186 14 204 26 250 44 291 30 317 36 347 8 367 6 383 18 405 12 419 24 451 32 487 16 517 24 555 10 595 28 640 40 684 18 720 28 770 8 806 22 850 36 900 52V110H0z"/>
        <path fill="var(--m2)" d="M0 70 60 54 120 62 180 48 255 66 299 52 345 60 393 46 445 60 501 48 555 58 595 50 660 62 730 50 800 62 850 56 900 70V110H0z"/>
        <path fill="var(--g)" d="M0 82Q112 68 225 81T450 80 675 79 900 82V111H0z"/>
        ${[[60, 1.1], [128, .8], [289, 1], [347, .82], [481, 1.05], [541, .85], [612, .7], [735, 1.1], [805, .85]].map(h => house(h)).join('')}
        ${[[14, .8], [96, 1], [206, 1.1], [234, .7], [413, 1.1], [439, .7], [581, .9], [664, 1.15], [692, .7], [868, .95]].map(c => cactus(c)).join('')}</g></defs>
        ${[0, 1, 2, 3, 4].map(n => `<use href="#sky-tile" x="${n * 900}"/>`).join('')}</svg>`;
    // The map's: one stretch, with a pin (a beat after one another) over some homes
    const pin = ([x, s, beat]) => (beat ? `<g class="map-pin" style="animation-delay:${beat * 0.45}s"><path fill="var(--pin)" d="M${x} ${128 - 34 * s}c-5-8-13-14-13-23a13 13 0 0 1 26 0c0 9-8 15-13 23z"/><circle fill="var(--dot)" cx="${x}" cy="${105 - 34 * s}" r="4.800"/></g>` : '');
    const MAP = `<svg class="map-land" viewBox="0 0 900 210" width="900" height="210">
        <path fill="var(--m1)" d="M0 104 60 78 104 88 170 54 204 50 236 70 276 62 316 84 360 68 384 60 420 82 470 90 520 74 556 82 596 72 640 92 700 84 776 56 820 66 860 88 900 102V210H0z"/>
        <path fill="var(--m2)" d="M0 116 80 96 160 108 240 92 330 112 410 98 480 110 560 92 650 110 730 96 820 112 900 104V210H0z"/>
        ${[[40, 1, 0], [120, 1.25, 1], [208, .95, 0], [330, 1.05, 2], [448, 1.35, 3], [560, 1.05, 1], [668, .95, 0], [760, 1.25, 2], [856, 1, 0]].map(h => house([h[0], h[1] * 1.18], 134) + pin(h)).join('')}
        ${[[166, .9], [266, 1.1], [386, .8], [508, .9], [634, 1.1], [710, .8], [812, .9]].map(([x, s]) => cactus([x, s * 1.12], 140)).join('')}
        <path fill="var(--g)" d="M0 138Q112 128 225 137T450 136 675 135 900 138V211H0z"/></svg>`;
    const STARS = [0, 1, 2].map(n => '<svg class="sky-stars">' + Array.from({ length: 24 }, (_, i) => i * 3 + n).map(i => `<circle cx="${(i * 61.8 + 3) % 100}%" cy="${(i * 37.7 + 3) % 62}%" r="${i % 5 ? .8 : 1.4}"/>`).join('') + '</svg>').join('');
    const CLOUDS = ['M8 22c0-9 8-13 14-11 3-9 19-10 23 0 9-2 15 4 15 11z', 'M0 22c0-7 6-10 11-9 3-8 15-8 19 0 7-2 12 3 12 9z', 'M4 22c0-8 7-12 13-10 4-9 18-9 22 0 8-1 13 4 13 10z'].map(d => `<svg class="sky-cloud" width="62" height="24"><path fill="#fff" d="${d}"/></svg>`).join('');

    function draw(box, land = MAP) {
        const scene = document.createElement('div');
        scene.className = 'sky-scene';
        scene.setAttribute('aria-hidden', 'true');
        scene.innerHTML = STARS + '<i class="sky-sun"></i>' + CLOUDS + land;
        box.prepend(scene);
        const update = () => {
            const { kind, height } = look(clock());
            box.dataset.kind = kind;
            box.style.setProperty('--sun-height', Math.round(height) + 'px');
        };
        update();
        setInterval(update, 60000);
    }
    const first = document.querySelector('.sky');
    if (first) draw(first, LAND);
    return { hello, clock, look, draw };
})();
