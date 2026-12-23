# Flow through a narrowing | 4B | Continuity and Bernoulli in a stenosed vessel
from omc import *

class Flow(StudyScene):
    def construct(self):
        self.title("Blood flow through a narrowing")
        R = lambda x: 1.25 - .7 * np.exp(-(x / 1.3) ** 4); sh = UP * .55
        up = FunctionGraph(lambda x: R(x), x_range=[-6.5, 6.5], color=BLUE_, stroke_width=6).shift(sh); dn = FunctionGraph(lambda x: -R(x), x_range=[-6.5, 6.5], color=BLUE_, stroke_width=6).shift(sh)
        self.play(Create(up), Create(dn))
        # particles follow the flow: speed is proportional to 1/area
        xs = np.linspace(-6.5, 6.5, 1301); v = 1 / R(xs) ** 2; T = np.concatenate([[0], np.cumsum(.01 / ((v[1:] + v[:-1]) / 2))]); tot = T[-1]; clock = ValueTracker(0)
        ds = VGroup()
        for i in range(60):
            lane, ph0 = (i % 6 - 2.5) / 3.1, (i * .618) % 1
            dt = Dot(radius=.055, color=ROSE_)
            def upd(m, lane=lane, ph0=ph0):
                x = np.interp(((ph0 + clock.get_value()) % 1) * tot, T, xs); m.move_to([x, lane * R(x), 0] + sh)
            dt.add_updater(upd); ds.add(dt)
        self.add(ds); go = lambda t, *an: self.play(clock.animate(rate_func=linear).increment_value(t * .11), *an, run_time=t)
        def cap(s, t):
            c = Text(s, font_size=26).to_edge(DOWN, buff=.35); old = self._caption
            go(.5, FadeIn(c), *([FadeOut(old)] if old else [])); self._caption = c; go(t)
        go(2); cap("The same volume must pass every point each second", 2.4)
        e1 = MathTypst("A_1 v_1 = A_2 v_2", font_size=40).move_to([-3.4, -1.9, 0]); go(1, Write(e1)); cap("Smaller area means higher speed", 2.4)
        e2 = MathTypst('P + 1/2 rho v^2 = "constant"', font_size=40).move_to([2.8, -1.9, 0]); go(1, Write(e2))
        gs = VGroup()
        for x, p in [(-4.5, 1.0), (0, .3), (4.5, .92)]:
            tube = Line([x, R(x), 0] + sh, [x, R(x) + 1.15, 0] + sh, color=DIM, stroke_width=14, stroke_opacity=.35) if x else Line([0, R(0), 0] + sh, [0, 1.25 + 1.15, 0] + sh, color=DIM, stroke_width=14, stroke_opacity=.35)
            b = tube.get_start(); gs.add(tube, Line(b, b + UP * (tube.get_length() * p), color=GOLD_, stroke_width=10))
        go(1, FadeIn(gs)); cap("Higher speed means lower pressure at the narrowing", 3); cap("A severe narrowing can let outside pressure pinch the vessel closed", 3)
