# Converging lens | 4D | How the image changes as an object crosses the focal point
from omc import *

class Lens(StudyScene):
    def construct(self):
        self.title("Image formation by a converging lens")
        f = 1.6; ax = Line(LEFT * 6.8, RIGHT * 6.8, color=DIM, stroke_width=2)
        lens = Ellipse(width=.35, height=4.2, color=BLUE_, fill_color=BLUE_, fill_opacity=.2)
        F = VGroup(*[VGroup(Dot([s * f, 0, 0], color=GOLD_), Text("F", font_size=22, color=GOLD_).next_to([s * f, 0, 0], DOWN, buff=.15)) for s in (-1, 1)])
        self.play(Create(ax), FadeIn(lens), FadeIn(F))
        d = ValueTracker(5); h = .95
        di = lambda: 1 / (1 / f - 1 / d.get_value())
        def line(p, q, **k): return Line(p, q, stroke_width=3, **k)
        def rays():
            D = d.get_value(); I = di(); o = np.array([-D, h, 0]); hi = -h * I / D; im = np.array([I, hi, 0]); g = VGroup(); far = 6.8
            for y in (h, 0, hi):
                if abs(y) > 3.2: continue
                L = np.array([0, y, 0]); g.add(line(o, L, color=TEAL_))
                sl = (im - L) / (im[0]) ; end = L + sl * min(far, I if I > 0 else far)
                if abs(end[1]) > 3.0 and abs(sl[1]) > 1e-6: end = L + sl * min(far, abs((3.0 - np.sign(sl[1]) * y) / sl[1]))
                g.add(line(L, end, color=TEAL_))
                if I < 0: g.add(DashedLine(L, im, color=TEAL_, stroke_width=2, stroke_opacity=.6))
            return g
        obj = always_redraw(lambda: Arrow([-d.get_value(), 0, 0], [-d.get_value(), h, 0], buff=0, color=GOLD_, stroke_width=7, max_tip_length_to_length_ratio=.3))
        img = always_redraw(lambda: Arrow([di(), 0, 0], [di(), -h * di() / d.get_value(), 0], buff=0, color=ROSE_, stroke_width=7, max_tip_length_to_length_ratio=.3) if abs(di()) < 6.8 else VGroup())
        r = always_redraw(rays); self.add(r, obj, img)
        self.caption("Beyond 2F: the image is real, inverted and smaller", 2.4)
        self.caption("At 2F: real, inverted and the same size", 0.3); self.play(d.animate.set_value(3.2), run_time=2); self.wait(2.2)
        self.caption("Between F and 2F: real, inverted and larger", 0.3); self.play(d.animate.set_value(2.3), run_time=2); self.wait(2.2)
        self.play(FadeOut(r), FadeOut(img), run_time=.3); r.clear_updaters(); 
        d.set_value(1.0); r2 = always_redraw(rays); self.play(FadeIn(r2), FadeIn(img))
        self.caption("Inside F: rays spread apart. The image is virtual, upright and larger", 3)
        e = MathTypst("1/f = 1/d_o + 1/d_i", font_size=40).move_to([-4.9, 1.6, 0]); self.play(Write(e)); self.wait(2)
