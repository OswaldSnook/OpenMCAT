# Weak acid titration | 5A | Buffer region, half-equivalence and equivalence on one curve
from omc import *

class Titration(StudyScene):
    def construct(self):
        self.title("Titrating a weak acid with strong base")
        a, g = axes([0, 50, 10], [0, 14, 2], w=8, h=4.3, xl="Strong base added (mL)", yl="pH")
        a.add_coordinates(font_size=18) if False else None
        g.to_edge(LEFT, buff=.7).shift(UP * .1); self.play(FadeIn(g))
        pka, C = 4.76, .1
        def ph(v):
            lo, hi = 0., 14.
            va = 25.
            na, nb, V = C * va, C * v, va + v
            for _ in range(60):
                m = (lo + hi) / 2; h = 10 ** -m; ka = 10 ** -pka
                q = nb / V + h - 1e-14 / h - na / V * ka / (ka + h)
                lo, hi = (m, hi) if q > 0 else (lo, m)
            return (lo + hi) / 2
        t = ValueTracker(0.01)
        curve = always_redraw(lambda: a.plot(ph, x_range=[0, max(.02, t.get_value()), .25], color=BLUE_, stroke_width=5, use_smoothing=False))
        dot = always_redraw(lambda: Dot(a.c2p(t.get_value(), ph(t.get_value())), color=GOLD_, radius=.1))
        bars = VGroup(Rectangle(width=.7, height=3, stroke_color=DIM), Rectangle(width=.7, height=3, stroke_color=DIM)).arrange(RIGHT, buff=.6).to_edge(RIGHT, buff=.9)
        def fill(i, col, fr): return always_redraw(lambda: Rectangle(width=.7, height=max(.001, 3 * fr()), stroke_width=0, fill_color=col, fill_opacity=.9).align_to(bars[i], DOWN).set_x(bars[i].get_x()))
        frac = lambda: 1 / (1 + 10 ** (pka - ph(t.get_value())))
        self.play(FadeIn(bars), FadeIn(Text("HA", font_size=24).next_to(bars[0], DOWN)), FadeIn(Text("A⁻", font_size=24).next_to(bars[1], DOWN)))
        self.add(fill(0, ROSE_, lambda: 1 - frac()), fill(1, TEAL_, frac), curve, dot)
        self.caption("Before any base, almost all of the acid is HA", 1.6)
        self.play(t.animate.set_value(12.5), run_time=3)
        h = DashedLine(a.c2p(0, pka), a.c2p(12.5, pka), color=GOLD_)
        self.play(Create(h), FadeIn(MathTypst('"pH" = p K_a', font_size=34, color=GOLD_).move_to(a.c2p(19, 2.7))))
        self.caption("Half-equivalence: [HA] = [A⁻], so pH = pKa. Buffering is strongest here", 2.8)
        self.play(t.animate.set_value(25), run_time=2.6)
        self.play(FadeIn(Text("Equivalence, pH ≈ 8.7", font_size=22, color=GOLD_).next_to(a.c2p(25, 8.7), LEFT, buff=.25)))
        self.caption("Equivalence: only A⁻ remains. It is a weak base, so the pH is above 7", 2.8)
        self.play(t.animate.set_value(50), run_time=2)
        self.caption("Past equivalence, extra OH⁻ sets the pH", 2)
