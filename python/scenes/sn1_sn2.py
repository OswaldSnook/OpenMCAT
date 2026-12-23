# SN2 and SN1 | 5D | Backside attack with inversion, and the carbocation route
from omc import *

def ball(l, c, p, r=.34): return VGroup(Circle(r, color=c, fill_color=c, fill_opacity=.95, stroke_width=0), Text(l, font_size=24, color=BG, weight=BOLD)).move_to(p)
class Substitution(StudyScene):
    def construct(self):
        self.title("SN2: one step, backside attack")
        C = ball("C", INK, ORIGIN); lg = ball("Br", ROSE_, RIGHT * 1.5, .4); nu = ball("Nu", TEAL_, LEFT * 5, .4)
        ang = ValueTracker(115)
        cols = [GOLD_, BLUE_, DIM]; dirs = [1, 0, -1]
        def sub(i):
            def mk():
                th = ang.get_value() * DEGREES
                p = C.get_center() + np.array([1.15 * np.cos(th), 1.15 * np.sin(th) * dirs[i], 0]) if dirs[i] else C.get_center() + np.array([.8 * np.cos(th), -.32, 0])
                return VGroup(Line(C.get_center(), p, color=DIM, stroke_width=5), Circle(.2, fill_color=cols[i], fill_opacity=1, stroke_width=0).move_to(p))
            return always_redraw(mk)
        subs = VGroup(*[sub(i) for i in range(3)])
        bond = always_redraw(lambda: Line(C.get_center(), lg.get_center(), color=INK, stroke_width=5, stroke_opacity=max(0, min(1, 1.9 - np.linalg.norm(lg.get_center() - C.get_center()) / 1.6))))
        nb = always_redraw(lambda: Line(nu.get_center(), C.get_center(), color=TEAL_, stroke_width=5, stroke_opacity=max(0, min(1, 2.3 - np.linalg.norm(nu.get_center() - C.get_center()) / 1.3))))
        self.add(bond, nb, subs); self.play(FadeIn(C), FadeIn(lg), FadeIn(nu))
        self.caption("The nucleophile approaches opposite the leaving group", 1.6)
        self.play(nu.animate.move_to(LEFT * 1.9), lg.animate.move_to(RIGHT * 1.9), ang.animate.set_value(90), run_time=2)
        br = Text("transition state ‡", font_size=24, color=DIM).shift(UP * 2.1); self.play(FadeIn(br))
        self.caption("One transition state: one bond forms as the other breaks", 2.2)
        self.play(FadeOut(br), nu.animate.move_to(LEFT * 1.5), lg.animate.move_to(RIGHT * 5), ang.animate.set_value(65), run_time=1.8)
        self.caption("The other groups flip over, like an umbrella in wind: inversion", 2.4)
        self.caption("Best for methyl and primary carbons, with a strong nucleophile", 0.3); r = MathTypst('"rate" = k ["Nu"]["RX"]', font_size=40).shift(UP * 2.2); self.play(Write(r)); self.wait(2.4)
        self.play(*[FadeOut(m) for m in (C, lg, nu, r)], FadeOut(subs), FadeOut(bond), FadeOut(nb)); 
        self.title("SN1: two steps, through a carbocation")
        C2 = ball("C⁺", INK, ORIGIN); L2 = ball("Br", ROSE_, RIGHT * 1.5, .4)
        arms = VGroup(*[VGroup(Line(ORIGIN, 1.4 * np.array([np.cos(t), np.sin(t), 0]), color=DIM, stroke_width=5), Circle(.2, fill_color=c, fill_opacity=1, stroke_width=0).move_to(1.4 * np.array([np.cos(t), np.sin(t), 0]))) for t, c in zip([PI / 2, PI * 7 / 6, -PI / 6], cols)])
        b2 = Line(ORIGIN, RIGHT * 1.5, color=INK, stroke_width=5)
        self.play(FadeIn(arms), FadeIn(b2), FadeIn(C2), FadeIn(L2))
        self.play(FadeOut(b2), L2.animate.move_to(RIGHT * 5.2), run_time=2)
        self.caption("Slow step: the leaving group departs by itself, leaving a flat carbocation", 2.4)
        n1, n2 = ball("Nu", TEAL_, UP * 2.3 + LEFT * 3, .4), ball("Nu", TEAL_, DOWN * 1.9 + LEFT * 3, .4)
        self.play(FadeIn(n1), FadeIn(n2)); self.play(n1.animate.move_to(UL * .85 + LEFT * .2), n2.animate.move_to(DOWN * 1.15 + RIGHT * .1), run_time=1.6)
        self.caption("Fast step: attack from either face gives a racemic mixture", 2.4)
        self.caption("Best for tertiary carbons, which stabilize the positive charge", 0.3); r2 = MathTypst('"rate" = k ["RX"]', font_size=40).move_to(UP * 2.3 + RIGHT * 3.2); self.play(Write(r2)); self.wait(2.6)
