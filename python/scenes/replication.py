# DNA replication | 1B | Leading and lagging strands at the replication fork
from omc import *

class Replication(StudyScene):
    def construct(self):
        self.title("Why one strand is made in pieces")
        L, x0 = 12.0, -6.0; k = ValueTracker(0.0)
        fork = lambda: x0 + 1 + k.get_value()
        def strand(s, col):
            def mk():
                f = fork(); m = VMobject(color=col, stroke_width=7); m.set_points_smoothly([np.array([x0, s * 1.35, 0]), np.array([max(x0 + .1, f - 1.6), s * 1.3, 0]), np.array([f - .5, s * .7, 0]), np.array([f + .2, s * .2, 0]), np.array([6.2, s * .2, 0])]); return m
            return always_redraw(mk)
        top, bot = strand(1, BLUE_), strand(-1, BLUE_)
        rungs = always_redraw(lambda: VGroup(*[Line([x, .2, 0], [x, -.2, 0], color=DIM, stroke_width=3) for x in np.arange(-5.8, 6.2, .4) if x > fork() + .3]))
        hel = always_redraw(lambda: Triangle(color=GOLD_, fill_color=GOLD_, fill_opacity=1).scale(.24).rotate(-PI / 2).move_to([fork() + .1, 0, 0]))
        self.add(rungs, top, bot, hel)
        labs = VGroup(Text("3′", font_size=22, color=DIM).move_to([-6.6, 1.35, 0]), Text("5′", font_size=22, color=DIM).move_to([-6.6, -1.35, 0])); self.play(FadeIn(labs))
        hl = always_redraw(lambda: Text("helicase", font_size=20, color=GOLD_).next_to(hel, DOWN, buff=.45)); self.play(FadeIn(hl))
        self.caption("Helicase opens the double helix at the fork", 0.3); self.play(k.animate.set_value(3), run_time=1.6); self.wait(1.8)
        lead = always_redraw(lambda: Arrow([x0 + .1, .98, 0], [fork() - 1.55, .98, 0], buff=0, color=TEAL_, stroke_width=7, max_tip_length_to_length_ratio=.08))
        self.caption("Leading strand: polymerase builds 5′→3′ toward the fork, without stopping", 0.3); self.play(FadeIn(lead)); self.wait(2.4)
        pieces = VGroup()
        def okazaki(start, end):
            pr = Line([start, -.98, 0], [start - .35, -.98, 0], color=GOLD_, stroke_width=8); ar = Arrow([start - .35, -.98, 0], [end, -.98, 0], buff=0, color=ROSE_, stroke_width=7, max_tip_length_to_length_ratio=.16)
            self.play(Create(pr), run_time=.4); self.play(GrowArrow(ar), run_time=.9); pieces.add(pr, ar)
        self.caption("Lagging strand: 5′→3′ now points away from the fork, so it starts from an RNA primer", 0.3); okazaki(-3.7, -5.9); self.wait(2.8)
        for i in range(2):
            self.play(k.animate.increment_value(2.4), run_time=1.3); okazaki(-3.7 + 2.4 * (i + 1), -3.6 + 2.4 * i)
        self.caption("Each opening needs a new primer. The pieces are Okazaki fragments", 2.6)
        self.caption("Primers are replaced with DNA, then ligase joins the fragments", 0.3); self.play(*[m.animate.set_color(ROSE_) for m in pieces], run_time=1); self.wait(3)
