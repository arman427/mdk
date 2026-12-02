(function () {
    "use strict";
    var Atlas = window.Atlas,
        el = Atlas.el,
        store = Atlas.store,
        D = Atlas.data;
    Atlas.initHeader();

    var stage = document.getElementById("stage");
    var canvas = document.getElementById("sky");
    var ctx = canvas.getContext("2d");
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var RAD = Math.PI / 180,
        HOUR = Math.PI / 12;

    var view = { ra: 5.9 * HOUR, dec: 8 * RAD, R: 300 };
    var W = 0,
        H = 0,
        dpr = 1,
        dirty = true;
    var sel = null;
    var selStar = null;
    var colors = {};
    var R_MIN = 110,
        R_MAX = 2600;

    var cons = D.list.map(function (c) {
        var cen = Atlas.center(c);
        return {
            c: c,
            cen: cen,
            pts: c.stars.map(function (s) {
                return { ra: s[2] * HOUR, dec: s[3] * RAD };
            }),
        };
    });

    var dust = (function () {
        var seed = 20241130,
            out = [];
        function rnd() {
            seed = (seed * 1664525 + 1013904223) >>> 0;
            return seed / 4294967296;
        }
        for (var i = 0; i < 1800; i++) {
            out.push({
                ra: rnd() * 2 * Math.PI,
                dec: Math.asin(rnd() * 2 - 1),
                a: 0.15 + rnd() * 0.4,
                r: 0.4 + rnd() * 0.7,
            });
        }
        return out;
    })();

    function readColors() {
        var s = getComputedStyle(document.documentElement);
        [
            "ground",
            "ground-deep",
            "rule",
            "rule-soft",
            "ink",
            "ink-2",
            "ink-3",
            "brass",
        ].forEach(function (k) {
            colors[k] = s.getPropertyValue("--" + k).trim();
        });
        colors.night =
            document.documentElement.getAttribute("data-theme") === "night";
        dirty = true;
    }
    function resize() {
        var r = stage.getBoundingClientRect();
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        W = Math.max(1, Math.round(r.width));
        H = Math.max(1, Math.round(r.height));
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        dirty = true;
    }

    var c0;
    function setC0() {
        c0 = Atlas.mkCenter(view.ra, view.dec);
    }
    function toScreen(ra, dec, out) {
        var p = Atlas.project(ra, dec, c0);
        if (!p) return null;
        out = out || {};
        out.x = W / 2 + p.x * view.R;
        out.y = H / 2 - p.y * view.R;
        return out;
    }
    function inView(p, m) {
        return p && p.x > -m && p.x < W + m && p.y > -m && p.y < H + m;
    }

    function panelShift() {
        if (stage.getAttribute("data-panel") === "closed")
            return { x: 0, y: 0 };
        if (window.innerWidth <= 760) return { x: 0, y: -H * 0.23 };
        return { x: Math.min(400, W * 0.92) / 2, y: 0 };
    }

    function starRadius(mag) {
        return (
            Math.max(1.3, 4.9 - mag * 1.15) * Math.min(1.9, 0.62 + view.R / 520)
        );
    }

    function line(pts, close) {
        ctx.beginPath();
        var pen = false;
        for (var i = 0; i < pts.length; i++) {
            var p = pts[i];
            if (!p) {
                pen = false;
                continue;
            }
            if (!pen) {
                ctx.moveTo(p.x, p.y);
                pen = true;
            } else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
    }

    function drawGrid() {
        ctx.lineWidth = 1;
        ctx.strokeStyle = colors["rule-soft"];
        ctx.globalAlpha = 0.8;
        var h, d, i, pts;
        for (h = 0; h < 24; h += 2) {
            pts = [];
            for (d = -88; d <= 88; d += 4)
                pts.push(toScreen(h * HOUR, d * RAD));
            line(pts);
        }
        for (d = -75; d <= 75; d += 15) {
            pts = [];
            for (i = 0; i <= 120; i++)
                pts.push(toScreen((i / 120) * 2 * Math.PI, d * RAD));
            line(pts);
        }
        ctx.globalAlpha = 1;

        var eps = 23.439 * RAD;
        pts = [];
        for (i = 0; i <= 180; i++) {
            var l = (i / 180) * 2 * Math.PI;
            var ra = Math.atan2(Math.sin(l) * Math.cos(eps), Math.cos(l)),
                dec = Math.asin(Math.sin(eps) * Math.sin(l));
            pts.push(toScreen(ra < 0 ? ra + 2 * Math.PI : ra, dec));
        }
        ctx.setLineDash([7, 6]);
        ctx.strokeStyle = colors.brass;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1.2;
        line(pts);
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;

        if (view.R > 170) {
            ctx.fillStyle = colors["ink-3"];
            ctx.font = '12px "Golos Text", sans-serif';
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            for (h = 0; h < 24; h += 2) {
                var p = toScreen(h * HOUR, 0);
                if (inView(p, -10)) ctx.fillText(h + "ч", p.x, p.y - 9);
            }
        }
    }

    function drawDust() {
        ctx.fillStyle = colors.ink;
        var p = {};
        for (var i = 0; i < dust.length; i++) {
            var d = dust[i];
            if (!toScreen(d.ra, d.dec, p) || !inView(p, 2)) continue;
            ctx.globalAlpha = d.a * (colors.night ? 0.7 : 1);
            ctx.fillRect(p.x, p.y, d.r, d.r);
        }
        ctx.globalAlpha = 1;
    }

    function drawFigures() {
        ctx.lineCap = "round";
        cons.forEach(function (k) {
            var on = sel === k;
            var sp = k.pts.map(function (p) {
                return toScreen(p.ra, p.dec);
            });
            ctx.strokeStyle = colors.brass;
            ctx.lineWidth = on ? 2.2 : 1.1;
            ctx.globalAlpha = on ? 1 : sel ? 0.4 : 0.72;
            ctx.beginPath();
            k.c.lines.forEach(function (l) {
                var a = sp[l[0]],
                    b = sp[l[1]];
                if (a && b && (inView(a, 400) || inView(b, 400))) {
                    ctx.moveTo(a.x, a.y);
                    ctx.lineTo(b.x, b.y);
                }
            });
            ctx.stroke();
            k.sp = sp;
        });
        ctx.globalAlpha = 1;
    }

    function drawStars() {
        cons.forEach(function (k) {
            k.c.stars.forEach(function (s, i) {
                var p = k.sp[i];
                if (!inView(p, 20)) return;
                var r = starRadius(s[4]);
                var on = sel === k && selStar === i;
                ctx.globalAlpha = sel && sel !== k ? 0.7 : 1;
                ctx.fillStyle = colors.night
                    ? colors.ink
                    : Atlas.specColor(s[6]);
                ctx.beginPath();
                ctx.arc(p.x, p.y, r, 0, 6.2832);
                ctx.fill();
                ctx.lineWidth = 1;
                ctx.strokeStyle = colors["ground-deep"];
                ctx.stroke();
                if (on) {
                    ctx.globalAlpha = 1;
                    ctx.lineWidth = 2;
                    ctx.strokeStyle = colors.brass;
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, r + 7, 0, 6.2832);
                    ctx.stroke();
                }
            });
        });
        ctx.globalAlpha = 1;
    }

    function drawLabels() {
        var placed = [];
        function free(x, y, w, h) {
            for (var i = 0; i < placed.length; i++) {
                var b = placed[i];
                if (
                    x < b.x + b.w &&
                    x + w > b.x &&
                    y < b.y + b.h &&
                    y + h > b.y
                )
                    return false;
            }
            placed.push({ x: x, y: y, w: w, h: h });
            return true;
        }
        ctx.textBaseline = "middle";
        ctx.textAlign = "center";

        var order = cons.slice().sort(function (a, b) {
            return (b === sel) - (a === sel);
        });
        var big = view.R > 230;
        order.forEach(function (k) {
            var p = toScreen(k.cen.ra, k.cen.dec);
            if (!inView(p, -20)) return;
            var on = sel === k;
            var size = on ? 22 : big ? 19 : 16;
            ctx.font =
                (on ? "700 " : "italic 500 ") +
                size +
                "px Alegreya, Georgia, serif";
            var t = k.c.ru,
                w = ctx.measureText(t).width;
            if (
                !free(p.x - w / 2 - 4, p.y - size / 2 - 2, w + 8, size + 4) &&
                !on
            )
                return;
            ctx.lineWidth = 4;
            ctx.strokeStyle = colors.ground;
            ctx.lineJoin = "round";
            ctx.globalAlpha = on ? 1 : sel ? 0.55 : 0.92;
            ctx.strokeText(t, p.x, p.y);
            ctx.fillStyle = on ? colors.brass : colors.ink;
            ctx.fillText(t, p.x, p.y);
            k.labelBox = { x: p.x, y: p.y, w: w, h: size };
        });
        ctx.globalAlpha = 1;

        if (view.R > 260) {
            ctx.textAlign = "left";
            ctx.font = '13px "Golos Text", sans-serif';
            cons.forEach(function (k) {
                k.c.stars.forEach(function (s, i) {
                    var p = k.sp[i];
                    if (!inView(p, -10) || !s[0]) return;
                    if (
                        s[4] >
                            (view.R > 700 ? 3.9 : view.R > 420 ? 2.6 : 1.6) &&
                        !(sel === k && view.R > 380)
                    )
                        return;
                    var t = s[0],
                        w = ctx.measureText(t).width,
                        r = starRadius(s[4]);
                    if (!free(p.x + r + 4, p.y - 9, w + 4, 16)) return;
                    ctx.lineWidth = 3;
                    ctx.strokeStyle = colors.ground;
                    ctx.strokeText(t, p.x + r + 5, p.y);
                    ctx.fillStyle = colors["ink-2"];
                    ctx.fillText(t, p.x + r + 5, p.y);
                });
            });
        }
    }

    function frame() {
        if (dirty) {
            dirty = false;
            setC0();
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.fillStyle = colors.ground;
            ctx.fillRect(0, 0, W, H);

            var sh = panelShift();
            ctx.save();
            ctx.translate(-sh.x, sh.y * 0 + sh.y);
            drawGrid();
            drawDust();
            drawFigures();
            drawStars();
            drawLabels();
            ctx.restore();
        }
        requestAnimationFrame(frame);
    }
    function redraw() {
        dirty = true;
    }

    function clampView() {
        view.dec = Math.max(-85 * RAD, Math.min(85 * RAD, view.dec));
        view.ra = ((view.ra % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
        view.R = Math.max(R_MIN, Math.min(R_MAX, view.R));
    }
    var anim = null;
    function flyTo(ra, dec, R) {
        if (anim) cancelAnimationFrame(anim);
        var from = { ra: view.ra, dec: view.dec, R: view.R };
        var dra = ((ra - from.ra + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
        if (reduce) {
            view.ra = ra;
            view.dec = dec;
            view.R = R;
            clampView();
            redraw();
            return;
        }
        var t0 = performance.now(),
            dur = 700;
        (function step(now) {
            var t = Math.min(1, (now - t0) / dur),
                e = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
            view.ra = from.ra + dra * e;
            view.dec = from.dec + (dec - from.dec) * e;
            view.R = Math.exp(
                Math.log(from.R) + (Math.log(R) - Math.log(from.R)) * e,
            );
            clampView();
            redraw();
            if (t < 1) anim = requestAnimationFrame(step);
            else anim = null;
        })(t0);
    }
    function stopAnim() {
        if (anim) {
            cancelAnimationFrame(anim);
            anim = null;
        }
    }

    var pointers = {},
        dragMoved = 0,
        pinch = 0,
        downAt = null;
    function sh() {
        return panelShift();
    }
    canvas.addEventListener("pointerdown", function (e) {
        stopAnim();
        canvas.setPointerCapture(e.pointerId);
        pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
        downAt = { x: e.clientX, y: e.clientY };
        dragMoved = 0;
        pinch = 0;
    });
    canvas.addEventListener("pointermove", function (e) {
        var p = pointers[e.pointerId];
        if (!p) return;
        var ids = Object.keys(pointers);
        if (ids.length === 2) {
            var a = pointers[ids[0]],
                b = pointers[ids[1]];
            var d0 = Math.hypot(a.x - b.x, a.y - b.y);
            p.x = e.clientX;
            p.y = e.clientY;
            var d1 = Math.hypot(a.x - b.x, a.y - b.y);
            if (d0 > 0) {
                view.R *= d1 / d0;
                clampView();
                redraw();
            }
            dragMoved = 99;
            return;
        }
        var dx = e.clientX - p.x,
            dy = e.clientY - p.y;
        p.x = e.clientX;
        p.y = e.clientY;
        dragMoved += Math.abs(dx) + Math.abs(dy);
        var cd = Math.max(0.15, Math.cos(view.dec));
        view.ra += dx / (view.R * cd);
        view.dec += dy / view.R;
        clampView();
        redraw();
    });
    function up(e) {
        if (!pointers[e.pointerId]) return;
        delete pointers[e.pointerId];
        if (e.type === "pointerup" && dragMoved < 6 && downAt)
            pick(e.clientX, e.clientY);
    }
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener(
        "wheel",
        function (e) {
            e.preventDefault();
            stopAnim();
            view.R *= Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016));
            clampView();
            redraw();
        },
        { passive: false },
    );
    canvas.addEventListener("keydown", function (e) {
        var step = 0.12 / Math.max(0.4, view.R / 300);
        var k = e.key,
            used = true;
        if (k === "ArrowLeft")
            view.ra += step / Math.max(0.2, Math.cos(view.dec));
        else if (k === "ArrowRight")
            view.ra -= step / Math.max(0.2, Math.cos(view.dec));
        else if (k === "ArrowUp") view.dec += step;
        else if (k === "ArrowDown") view.dec -= step;
        else if (k === "+" || k === "=") view.R *= 1.25;
        else if (k === "-" || k === "_") view.R /= 1.25;
        else if (k === "Escape") {
            select(null);
        } else used = false;
        if (used) {
            e.preventDefault();
            stopAnim();
            clampView();
            redraw();
        }
    });

    function distSeg(px, py, a, b) {
        var vx = b.x - a.x,
            vy = b.y - a.y,
            l = vx * vx + vy * vy;
        var t = l
            ? Math.max(0, Math.min(1, ((px - a.x) * vx + (py - a.y) * vy) / l))
            : 0;
        return Math.hypot(px - (a.x + t * vx), py - (a.y + t * vy));
    }
    function pick(cx, cy) {
        var r = canvas.getBoundingClientRect(),
            s = sh();
        var x = cx - r.left + s.x,
            y = cy - r.top - s.y;
        var best = null,
            bd = 16;
        cons.forEach(function (k) {
            if (!k.sp) return;
            k.c.stars.forEach(function (st, i) {
                var p = k.sp[i];
                if (!p) return;
                var d = Math.hypot(p.x - x, p.y - y) - starRadius(st[4]) * 0.6;
                if (d < bd) {
                    bd = d;
                    best = { k: k, i: i };
                }
            });
        });
        if (best) {
            select(best.k, best.i);
            return;
        }
        var bc = null,
            cd = 14;
        cons.forEach(function (k) {
            if (!k.sp) return;
            k.c.lines.forEach(function (l) {
                var a = k.sp[l[0]],
                    b = k.sp[l[1]];
                if (!a || !b) return;
                var d = distSeg(x, y, a, b);
                if (d < cd) {
                    cd = d;
                    bc = k;
                }
            });
            if (
                k.labelBox &&
                Math.abs(k.labelBox.x - x) < k.labelBox.w / 2 + 6 &&
                Math.abs(k.labelBox.y - y) < k.labelBox.h / 2 + 6
            ) {
                cd = 0;
                bc = k;
            }
        });
        select(bc);
    }

    function find(id) {
        for (var i = 0; i < cons.length; i++)
            if (cons[i].c.id === id) return cons[i];
        return null;
    }

    var panel = document.getElementById("panel-body");
    function seasonList(season) {
        var ul = el("ul", { class: "intro-list" });
        D.list
            .filter(function (c) {
                return c.season === season;
            })
            .forEach(function (c) {
                var b = el("button", { type: "button" }, [
                    el("span", { text: c.ru }),
                    el("i", { text: c.la }),
                ]);
                b.addEventListener("click", function () {
                    select(find(c.id), null, true);
                });
                ul.appendChild(el("li", null, b));
            });
        return ul;
    }

    function renderIntro(season) {
        panel.textContent = "";
        panel.appendChild(
            el("h2", {
                text: season ? D.seasons[season] : "Атлас звёздного неба",
            }),
        );
        panel.appendChild(
            el("p", {
                class: "lead",
                text: season
                    ? "Созвездия, которые высоко над горизонтом в вечерние часы этого сезона."
                    : "Тяните карту, чтобы двигать небо, колесом или щипком меняйте масштаб. Нажмите на созвездие или звезду, чтобы открыть справку.",
            }),
        );
        if (season) panel.appendChild(seasonList(season));
        else {
            panel.appendChild(
                el("p", {
                    class: "help",
                    text: "Латунные линии — фигуры созвездий. Пунктир — эклиптика, путь Солнца по небу. Размер точки зависит от блеска звезды.",
                }),
            );
            panel.appendChild(el("h3", { text: "Все созвездия" }));
            var ul = el("ul", { class: "intro-list" });
            D.list
                .slice()
                .sort(function (a, b) {
                    return a.ru.localeCompare(b.ru, "ru");
                })
                .forEach(function (c) {
                    var b = el("button", { type: "button" }, [
                        el("span", { text: c.ru }),
                        el("i", { text: c.abbr }),
                    ]);
                    b.addEventListener("click", function () {
                        select(find(c.id), null, true);
                    });
                    ul.appendChild(el("li", null, b));
                });
            panel.appendChild(ul);
        }
    }

    function renderCons(k) {
        var c = k.c;
        panel.textContent = "";
        panel.appendChild(el("h2", { text: c.ru }));
        panel.appendChild(
            el("p", { class: "latin", text: c.la + " · " + c.abbr }),
        );
        panel.appendChild(el("p", { class: "lead", text: c.lead }));
        panel.appendChild(
            el("ul", { class: "facts" }, [
                el("li", {
                    text: D.seasons[c.season] + (c.circ ? ", не заходит" : ""),
                }),
                el("li", { text: D.hemis[c.hemi] + " полушарие" }),
                el("li", { text: D.vis[c.vis] }),
            ]),
        );
        var fav = el(
            "button",
            {
                type: "button",
                class: "icon-btn",
                "aria-pressed": store.isFav(c.id) ? "true" : "false",
                "aria-label": "В избранное",
                title: "В избранное",
            },
            Atlas.icon("star", store.isFav(c.id)),
        );
        fav.addEventListener("click", function () {
            var on = store.toggleFav(c.id);
            fav.setAttribute("aria-pressed", on ? "true" : "false");
            fav.replaceChildren(Atlas.icon("star", on));
        });
        panel.appendChild(
            el("div", { class: "panel-actions" }, [
                el(
                    "a",
                    {
                        class: "btn",
                        href:
                            "constellation.html?c=" + encodeURIComponent(c.id),
                    },
                    ["История и карточки", Atlas.icon("arrow")],
                ),
                fav,
            ]),
        );
        panel.appendChild(el("h3", { text: "Звёзды" }));
        var ul = el("ul", { class: "star-list" });
        c.stars
            .map(function (s, i) {
                return Atlas.starObj(c, i);
            })
            .sort(function (a, b) {
                return a.mag - b.mag;
            })
            .forEach(function (s) {
                var dot = el("span", { class: "dot" });
                dot.style.background = Atlas.specColor(s.spec);
                var b = el(
                    "button",
                    {
                        type: "button",
                        "aria-current": selStar === s.i ? "true" : "false",
                    },
                    [
                        dot,
                        el("span", { text: s.title }),
                        el("span", {
                            class: "m",
                            text: Atlas.fmtMag(s.mag) + "",
                        }),
                    ],
                );
                b.addEventListener("click", function () {
                    select(k, s.i, true);
                });
                ul.appendChild(el("li", null, b));
            });
        panel.appendChild(ul);
        if (selStar != null) {
            var s = Atlas.starObj(c, selStar);
            var dot2 = el("span", { class: "dot" });
            dot2.style.background = Atlas.specColor(s.spec);
            var card = el(
                "section",
                { class: "starcard", "aria-label": "Карточка звезды" },
                [
                    el("h3", null, [dot2, s.title]),
                    el("p", { class: "code", text: s.code }),
                    el("dl", { class: "data" }, [
                        el("dt", { text: "Блеск" }),
                        el("dd", { text: Atlas.fmtMag(s.mag) + " m" }),
                        el("dt", { text: "Расстояние" }),
                        el("dd", { text: Atlas.fmtDist(s.dist) }),
                        el("dt", { text: "Класс" }),
                        el("dd", {
                            text: s.spec + ", " + Atlas.specName(s.spec),
                        }),
                        el("dt", { text: "Координаты" }),
                        el("dd", { text: coord(s.ra, s.dec) }),
                    ]),
                ],
            );
            if (s.note)
                card.appendChild(el("p", { class: "note", text: s.note }));
            panel.insertBefore(card, panel.querySelector("h3"));
        }
        panel.scrollTop = 0;
    }
    function coord(ra, dec) {
        var h = Math.floor(ra),
            m = Math.round((ra - h) * 60);
        if (m === 60) {
            h++;
            m = 0;
        }
        var sign = dec < 0 ? "−" : "+",
            ad = Math.abs(dec),
            d = Math.floor(ad),
            dm = Math.round((ad - d) * 60);
        if (dm === 60) {
            d++;
            dm = 0;
        }
        return h + "ч " + m + "м, " + sign + d + "° " + dm + "′";
    }

    function select(k, starIdx, fly) {
        sel = k;
        selStar = k && starIdx != null ? starIdx : null;
        if (k) {
            renderCons(k);
            if (location.hash !== "#" + k.c.id)
                history.replaceState(null, "", "#" + k.c.id);
            stage.setAttribute("data-panel", "open");
            syncToggle();
            if (fly) {
                var tgt =
                    selStar != null
                        ? { ra: k.pts[selStar].ra, dec: k.pts[selStar].dec }
                        : k.cen;
                var R = selStar != null ? Math.max(view.R, 420) : fitR(k);
                flyTo(tgt.ra, tgt.dec, R);
            }
            announce(
                k.c.ru +
                    (selStar != null
                        ? ", " + Atlas.starObj(k.c, selStar).title
                        : ""),
            );
        } else {
            history.replaceState(null, "", location.pathname + location.search);
            renderIntro(activeSeason);
        }
        redraw();
    }
    function fitR(k) {
        var ps = k.pts
            .map(function (p) {
                return Atlas.project(
                    p.ra,
                    p.dec,
                    Atlas.mkCenter(k.cen.ra, k.cen.dec),
                );
            })
            .filter(Boolean);
        var m = 0.05;
        ps.forEach(function (p) {
            m = Math.max(m, Math.abs(p.x), Math.abs(p.y));
        });
        var avail = Math.min(
            W -
                (stage.getAttribute("data-panel") === "closed" ||
                window.innerWidth <= 760
                    ? 0
                    : 400),
            window.innerWidth <= 760 ? H * 0.46 : H,
        );
        return Math.max(R_MIN * 1.4, Math.min(1400, (avail * 0.38) / m));
    }
    function announce(t) {
        document.getElementById("live").textContent = t;
    }

    var SEASON_VIEW = {
        winter: { ra: 5.4, dec: 12 },
        spring: { ra: 11.2, dec: 18 },
        summer: { ra: 18.8, dec: 18 },
        autumn: { ra: 0.8, dec: 26 },
    };
    var activeSeason = null;
    var seasonBtns = [].slice.call(document.querySelectorAll("[data-season]"));
    seasonBtns.forEach(function (b) {
        b.addEventListener("click", function () {
            var s = b.getAttribute("data-season");
            activeSeason = activeSeason === s ? null : s;
            seasonBtns.forEach(function (x) {
                x.setAttribute(
                    "aria-pressed",
                    x.getAttribute("data-season") === activeSeason
                        ? "true"
                        : "false",
                );
            });
            sel = null;
            selStar = null;
            history.replaceState(null, "", location.pathname);
            renderIntro(activeSeason);
            stage.setAttribute("data-panel", "open");
            syncToggle();
            if (activeSeason) {
                var v = SEASON_VIEW[activeSeason];
                flyTo(
                    v.ra * HOUR,
                    v.dec * RAD,
                    Math.min(430, Math.max(190, Math.min(W, H) / 2.3)),
                );
            }
            redraw();
        });
    });
    document.getElementById("zoom-in").addEventListener("click", function () {
        stopAnim();
        flyTo(view.ra, view.dec, view.R * 1.5);
    });
    document.getElementById("zoom-out").addEventListener("click", function () {
        stopAnim();
        flyTo(view.ra, view.dec, view.R / 1.5);
    });
    document
        .getElementById("zoom-reset")
        .addEventListener("click", function () {
            activeSeason = null;
            seasonBtns.forEach(function (x) {
                x.setAttribute("aria-pressed", "false");
            });
            select(null);
            flyTo(5.9 * HOUR, 8 * RAD, startR());
        });
    var toggle = document.getElementById("panel-toggle");
    function syncToggle() {
        var open = stage.getAttribute("data-panel") !== "closed";
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
        toggle.querySelector("span").textContent = open
            ? "Скрыть панель"
            : "Справка";
        setTimeout(redraw, 380);
    }
    toggle.addEventListener("click", function () {
        stage.setAttribute(
            "data-panel",
            stage.getAttribute("data-panel") === "closed" ? "open" : "closed",
        );
        syncToggle();
        redraw();
    });

    var input = document.getElementById("q"),
        list = document.getElementById("results");
    var hits = [],
        active = -1;
    function norm(t) {
        return t.toLowerCase().replace(/ё/g, "е");
    }
    function search(q) {
        q = norm(q.trim());
        hits = [];
        if (q.length < 1) return;
        cons.forEach(function (k) {
            var c = k.c;
            if (
                norm(c.ru).indexOf(q) >= 0 ||
                norm(c.la).indexOf(q) >= 0 ||
                norm(c.abbr) === q
            )
                hits.push({ k: k, label: c.ru, kind: c.la });
        });
        cons.forEach(function (k) {
            k.c.stars.forEach(function (s, i) {
                if (s[0] && norm(s[0]).indexOf(q) >= 0)
                    hits.push({
                        k: k,
                        i: i,
                        label: s[0],
                        kind:
                            "звезда, " +
                            k.c.gen.replace(/^./, function (m) {
                                return m;
                            }),
                    });
            });
        });
        hits = hits.slice(0, 8);
    }
    function renderHits() {
        list.textContent = "";
        active = -1;
        if (!input.value.trim()) {
            list.hidden = true;
            input.setAttribute("aria-expanded", "false");
            return;
        }
        if (!hits.length)
            list.appendChild(
                el("li", { class: "none", text: "Ничего не найдено" }),
            );
        hits.forEach(function (h, i) {
            var b = el(
                "button",
                {
                    type: "button",
                    role: "option",
                    id: "hit-" + i,
                    "aria-selected": "false",
                    tabindex: "-1",
                },
                [
                    el("span", { text: h.label }),
                    el("span", { class: "kind", text: h.kind }),
                ],
            );
            b.addEventListener("click", function () {
                choose(h);
            });
            list.appendChild(el("li", { role: "presentation" }, b));
        });
        list.hidden = false;
        input.setAttribute("aria-expanded", "true");
    }
    function choose(h) {
        list.hidden = true;
        input.setAttribute("aria-expanded", "false");
        input.value = "";
        select(h.k, h.i == null ? null : h.i, true);
        canvas.focus({ preventScroll: true });
    }
    function mark(i) {
        var opts = list.querySelectorAll("[role=option]");
        opts.forEach(function (o, j) {
            o.setAttribute("aria-selected", j === i ? "true" : "false");
        });
        active = i;
        if (opts[i]) input.setAttribute("aria-activedescendant", opts[i].id);
        else input.removeAttribute("aria-activedescendant");
    }
    input.addEventListener("input", function () {
        search(input.value);
        renderHits();
    });
    input.addEventListener("keydown", function (e) {
        if (e.key === "ArrowDown") {
            e.preventDefault();
            if (hits.length) mark((active + 1) % hits.length);
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            if (hits.length) mark((active - 1 + hits.length) % hits.length);
        } else if (e.key === "Enter") {
            e.preventDefault();
            var h = hits[active >= 0 ? active : 0];
            if (h) choose(h);
        } else if (e.key === "Escape") {
            input.value = "";
            renderHits();
        }
    });
    document.addEventListener("click", function (e) {
        if (!e.target.closest(".hud-search")) {
            list.hidden = true;
            input.setAttribute("aria-expanded", "false");
        }
    });
    document.addEventListener("keydown", function (e) {
        if (
            e.key === "/" &&
            document.activeElement !== input &&
            !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)
        ) {
            e.preventDefault();
            input.focus();
        }
    });

    function startR() {
        return Math.max(180, Math.min(W, H) / 2.4);
    }
    readColors();
    document.addEventListener("atlas:theme", readColors);
    window.addEventListener("resize", function () {
        resize();
    });
    if (window.innerWidth <= 760) stage.setAttribute("data-panel", "closed");
    syncToggle();
    resize();
    view.R = startR();
    renderIntro(null);
    var hash = decodeURIComponent(location.hash.slice(1));
    var start = hash && find(hash);
    frame();
    if (start) {
        view.ra = start.cen.ra;
        view.dec = start.cen.dec;
        view.R = fitR(start);
        select(start, null, false);
        stage.setAttribute("data-panel", "open");
        syncToggle();
    }
    window.addEventListener("hashchange", function () {
        var k = find(decodeURIComponent(location.hash.slice(1)));
        if (k && k !== sel) select(k, null, true);
    });
})();
