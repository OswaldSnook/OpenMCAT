# Layout of the disk image, read by dmgbuild. It writes the layout itself, so Finder is not needed.
app = defines["app"]
files, symlinks = [app], {"Applications": "/Applications"}
format, window_rect, icon_size, text_size = "UDZO", ((200, 200), (640, 440)), 112, 13
background = defines["back"]
icon_locations = {"OpenMCAT.app": (170, 190), "Applications": (470, 190)}
show_toolbar = show_sidebar = show_status_bar = show_pathbar = show_tab_view = False
default_view, include_icon_view_settings = "icon-view", True
