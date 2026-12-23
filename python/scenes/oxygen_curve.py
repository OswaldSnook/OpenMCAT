# Oxygen and hemoglobin | 3B | Cooperative binding and the Bohr shift
from omc import *

class Oxygen(StudyScene):
    def construct(self):
        self.title("How hemoglobin unloads oxygen")
        a, g = axes([0, 100, 20], [0, 1.05, .25], w=7.8, h=4.3, xl="Partial pressure of O₂ (mmHg)", yl="Hemoglobin saturation")
        g.to_edge(LEFT, buff=.6).shift(UP * .1); self.play(FadeIn(g))
        hb = lambda p, p50=26.6: p ** 2.7 / (p50 ** 2.7 + p ** 2.7) if p > 0 else 0
        subs = VGroup(*[RoundedRectangle(corner_radius=.18, width=.85, height=.85, stroke_color=BLUE_, stroke_width=3) for _ in range(4)]).arrange_in_grid(2, 2, buff=.1).to_edge(RIGHT, buff=1.1).shift(UP * .3)
        o = VGroup(*[Dot(s.get_center(), radius=.2, color=ROSE_) for s in subs]); lab = Text("Hemoglobin", font_size=22, color=DIM).next_to(subs, UP)
        self.play(FadeIn(subs), FadeIn(lab))
        c = a.plot(hb, x_range=[0, 100], color=BLUE_, stroke_width=5)
        self.play(Create(c), LaggedStart(*[FadeIn(x, scale=.3) for x in o], lag_ratio=.5), run_time=3)
        self.caption("Each O₂ that binds makes the next bind more easily, so the curve is S-shaped", 2.6)
        d1, d2 = Dot(a.c2p(98, hb(98)), color=GOLD_, radius=.1), Dot(a.c2p(40, hb(40)), color=GOLD_, radius=.1)
        self.play(FadeIn(d1), FadeIn(Text("Lungs", font_size=22, color=GOLD_).next_to(d1, UP + LEFT * .3, buff=.12))); self.play(FadeIn(d2), FadeIn(Text("Resting tissue", font_size=22, color=GOLD_).next_to(d2, UP + LEFT, buff=.12)), FadeOut(o[3]))
        self.caption("At rest, about a quarter of the oxygen is released", 2.4)
        s = a.plot(lambda p: hb(p, 38), x_range=[0, 100], color=ROSE_, stroke_width=5)
        ar = Arrow(a.c2p(27, .52), a.c2p(38, .52), color=ROSE_, buff=0, stroke_width=5)
        self.play(TransformFromCopy(c, s), GrowArrow(ar), run_time=1.6)
        self.caption("Exercise raises CO₂, H⁺, temperature and 2,3-BPG: the curve shifts right", 2.8)
        d3 = Dot(a.c2p(40, hb(40, 38)), color=ROSE_, radius=.1); self.play(FadeIn(d3), Create(Line(d2.get_center(), d3.get_center(), color=INK, stroke_width=4)), FadeOut(o[2]))
        self.caption("At the same O₂ pressure, working muscle now receives more oxygen", 3)
