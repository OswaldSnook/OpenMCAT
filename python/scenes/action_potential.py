# Action potential | 3A | Which channels open at each phase of a nerve impulse
from omc import *

class ActionPotential(StudyScene):
    def construct(self):
        self.title("The action potential, phase by phase")
        a, g = axes([0, 6, 1], [-100, 60, 20], w=7.6, h=4.3, xl="Time (ms)", yl="Membrane potential (mV)")
        g.to_edge(LEFT, buff=0.6).shift(UP * 0.1)
        self.play(FadeIn(g))
        marks = VGroup()
        for v, n in [(-70, "−70 rest"), (-55, "−55 threshold"), (30, "+30 peak")]:
            marks.add(DashedLine(a.c2p(0, v), a.c2p(6, v), color=DIM, stroke_opacity=.45, stroke_width=1.5), Text(n, font_size=18, color=DIM).next_to(a.c2p(6, v), RIGHT, buff=0.12))
        self.play(FadeIn(marks))
        pts = [(0, -70), (.9, -70), (1.4, -55), (1.75, 5), (2.0, 30), (2.35, 5), (2.9, -60), (3.4, -82), (4.3, -75), (5.2, -70), (6, -70)]
        def seg(i, j, col):
            m = VMobject(color=col, stroke_width=6); m.set_points_smoothly([a.c2p(*p) for p in pts]); n = len(pts) - 1
            return VMobject(color=col, stroke_width=6).pointwise_become_partial(m, i / n, j / n)
        # membrane panel
        x0 = 4.75
        mem = Rectangle(width=2.6, height=0.55, stroke_width=0, fill_color="#2B2D36", fill_opacity=1).move_to([x0, .4, 0])
        out, ins = Text("Outside", font_size=18, color=DIM).next_to(mem, UP, buff=1.35), Text("Inside", font_size=18, color=DIM).next_to(mem, DOWN, buff=1.35)
        na = Rectangle(width=.36, height=.55, stroke_color=GOLD_, fill_color=BG, fill_opacity=1).move_to([x0 - .6, .4, 0]); k = Rectangle(width=.36, height=.55, stroke_color=TEAL_, fill_color=BG, fill_opacity=1).move_to([x0 + .6, .4, 0])
        nl = Text("Na⁺", font_size=20, color=GOLD_).next_to(na, UP, buff=.95); kl = Text("K⁺", font_size=20, color=TEAL_).next_to(k, DOWN, buff=.95)
        gn = Line(na.get_left(), na.get_right(), color=GOLD_, stroke_width=7); gk = Line(k.get_left(), k.get_right(), color=TEAL_, stroke_width=7)
        self.play(FadeIn(VGroup(mem, out, ins, na, k, nl, kl, gn, gk)))
        self.caption("Rest: K⁺ leak channels hold the membrane near −70 mV", 0.3); self.play(Create(seg(0, 1, INK)), run_time=.8); self.wait(2)
        self.caption("A stimulus reaches threshold, about −55 mV", 0.3); self.play(Create(seg(1, 2, INK)), run_time=.8); self.wait(1.8)
        flow = lambda r, col, d: LaggedStart(*[Dot(radius=.07, color=col).move_to(r.get_center() + UP * d * .9).animate(rate_func=linear).shift(DOWN * d * 1.8) for _ in range(6)], lag_ratio=.18)
        def run(r, col, d, *an, t=1.6):
            ds = VGroup(*[Dot(radius=.07, color=col).move_to(r.get_center() + UP * d * .85) for _ in range(6)])
            self.play(LaggedStart(*[Succession(FadeIn(x, run_time=.1), x.animate(rate_func=linear, run_time=.7).shift(DOWN * d * 1.7), FadeOut(x, run_time=.1)) for x in ds], lag_ratio=.18), *an, run_time=t)
        self.play(gn.animate.rotate(PI / 2, about_point=na.get_left()).set_opacity(.35), run_time=.4)
        self.caption("Rising phase: voltage-gated Na⁺ channels open and Na⁺ rushes in", 0.3); run(na, GOLD_, 1, Create(seg(2, 4, GOLD_))); self.wait(2.4)
        self.play(FadeOut(gn), FadeIn(Line(na.get_corner(DL), na.get_corner(DR), color=ROSE_, stroke_width=7)), gk.animate.rotate(-PI / 2, about_point=k.get_right()).set_opacity(.35), run_time=.5)
        self.caption("Falling phase: Na⁺ channels inactivate, K⁺ channels open, K⁺ leaves", 0.3); run(k, TEAL_, -1, Create(seg(4, 6, TEAL_))); self.wait(2.4)
        self.caption("Hyperpolarization: K⁺ channels are slow to close", 0.3); run(k, TEAL_, -1, Create(seg(6, 8, ROSE_)), t=1.4); self.wait(2.2)
        self.caption("Refractory period: inactivated Na⁺ channels keep the impulse moving one way", 0.3); self.play(Create(seg(8, 10, INK))); self.wait(3)
