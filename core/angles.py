import math


def get_line_angle(p1, p2) -> float | None:
    dx = abs(p2[0] - p1[0])
    dy = p2[1] - p1[1]
    if dx == 0.0 and dy == 0.0:
        return None
    return math.degrees(math.atan2(dy, dx))