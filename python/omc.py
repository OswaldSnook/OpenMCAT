"""Shared look and helpers for OpenMCAT animations."""
from manim import *
import numpy as np

BG, INK, DIM = "#111216", "#ECEAE4", "#8B8D96"
BLUE_, GOLD_, TEAL_, ROSE_ = "#58A6F5", "#F0B03A", "#2CC4A4", "#F0717F"
config.background_color = BG
Text.set_default(color=INK, font="Helvetica Neue")
MathTypst.set_default(color=INK)


class StudyScene(Scene):
    _title = None
    _caption = None

    def title(self, text):
        t = Text(text, font_size=34, weight=BOLD).to_edge(UP, buff=0.35)
        if self._title:
            self.play(FadeOut(self._title, shift=UP * 0.2), FadeIn(t, shift=UP * 0.2), run_time=0.6)
        else:
            self.play(FadeIn(t, shift=DOWN * 0.2), run_time=0.6)
        self._title = t
        return t

    def caption(self, text, wait=2.0):
        c = Text(text, font_size=26, color=INK, line_spacing=0.8)
        if c.width > 12.6:
            c.scale_to_fit_width(12.6)
        c.to_edge(DOWN, buff=0.35)
        if self._caption:
            self.play(Succession(FadeOut(self._caption, run_time=0.2), FadeIn(c, run_time=0.3)))
        else:
            self.play(FadeIn(c), run_time=0.5)
        self._caption = c
        self.wait(wait)
        return c

    def clear_all(self):
        keep = [m for m in (self._title,) if m]
        rest = [m for m in self.mobjects if m not in keep]
        if rest:
            self.play(*[FadeOut(m) for m in rest], run_time=0.6)
        self._caption = None


def axes(x, y, w=8.0, h=4.2, xl="", yl=""):
    a = Axes(x_range=x, y_range=y, x_length=w, y_length=h, tips=False,
             axis_config={"color": DIM, "stroke_width": 2, "include_ticks": True, "tick_size": 0.05})
    g = VGroup(a)
    if xl:
        g.add(Text(xl, font_size=22, color=DIM).next_to(a, DOWN, buff=0.2))
    if yl:
        g.add(Text(yl, font_size=22, color=DIM).rotate(PI / 2).next_to(a, LEFT, buff=0.2))
    return a, g
