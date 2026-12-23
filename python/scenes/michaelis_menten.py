# Enzyme kinetics | 1A | Why the rate curve flattens, and what each inhibitor does to it
from omc import *

class EnzymeKinetics(StudyScene):
    def construct(self):
        self.title("Why enzyme rate levels off")
        a, g = axes([0, 10, 1], [0, 1.2, 0.2], xl="Substrate concentration [S]", yl="Reaction rate v")
        g.shift(LEFT * 1.4 + UP * 0.15)
        self.play(FadeIn(g))
        f = lambda s, km=1.5, vm=1.0: vm * s / (km + s)
        curve = a.plot(lambda s: f(s), x_range=[0, 10], color=BLUE_, stroke_width=5)
        self.play(Create(curve), run_time=2.5, rate_func=linear)
        # enzyme active sites filling
        sites = VGroup(*[Circle(0.2, color=DIM, stroke_width=3) for _ in range(12)]).arrange_in_grid(4, 3, buff=0.2).to_edge(RIGHT, buff=0.8).shift(UP * 0.2)
        lab = Text("Active sites", font_size=22, color=DIM).next_to(sites, UP, buff=0.25)
        self.play(FadeIn(sites), FadeIn(lab))
        dot = Dot(a.c2p(0, 0), color=GOLD_, radius=0.1)
        self.add(dot)
        for s, n, c in [(0.5, 3, "Low [S]: most sites are empty, so more substrate means more product"), (1.5, 6, "At [S] = Km, half the sites are full and the rate is half of Vmax"), (9.5, 10, "High [S]: nearly every site is busy, so the rate approaches Vmax")]:
            self.play(dot.animate.move_to(a.c2p(s, f(s))), *[sites[i].animate.set_fill(GOLD_, 0.9 if i < n else 0) for i in range(12)], run_time=1.2)
            self.caption(c, 2.4)
        vm = DashedLine(a.c2p(0, 1), a.c2p(10, 1), color=DIM)
        half = VGroup(DashedLine(a.c2p(0, .5), a.c2p(1.5, .5), color=GOLD_), DashedLine(a.c2p(1.5, .5), a.c2p(1.5, 0), color=GOLD_))
        self.play(Create(vm), Create(half), FadeIn(Text("Vmax", font_size=22).next_to(a.c2p(10, 1), UP, buff=0.1)), FadeIn(Text("Km", font_size=22, color=GOLD_).next_to(a.c2p(1.5, 0), UP + RIGHT, buff=0.12)))
        eq = MathTypst('v = (V_"max" [S]) / (K_m + [S])', font_size=40).move_to(a.c2p(6.6, 0.4))
        self.play(Write(eq)); self.wait(1.5)
        self.play(FadeOut(eq), FadeOut(sites), FadeOut(lab), FadeOut(dot))
        self.title("What inhibitors change")
        for km, vmx, col, name, cap in [(4.5, 1.0, ROSE_, "Competitive", "Competitive: Km rises, Vmax stays. More substrate can win the site back"), (1.5, .5, TEAL_, "Noncompetitive", "Noncompetitive: Vmax falls, Km stays. Extra substrate cannot fix it"), (.75, .5, GOLD_, "Uncompetitive", "Uncompetitive: both fall by the same factor")]:
            c = a.plot(lambda s: f(s, km, vmx), x_range=[0, 10], color=col, stroke_width=5)
            t = Text(name, font_size=22, color=col).next_to(a.c2p(10, f(10, km, vmx)), RIGHT, buff=0.15)
            self.play(Create(c), FadeIn(t), run_time=1.4); self.caption(cap, 2.6); self.play(FadeOut(c), FadeOut(t), run_time=0.5)
        self.wait(0.5)
