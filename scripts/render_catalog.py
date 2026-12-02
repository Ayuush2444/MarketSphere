"""Render the source illustrations used by the synthetic storefront catalog."""
from pathlib import Path
import random

from PIL import Image, ImageDraw, ImageFilter

W, H = 900, 620
OUT = Path(__file__).resolve().parents[1] / "apps" / "web" / "public" / "products"
OUT.mkdir(parents=True, exist_ok=True)


def canvas(index, wall, floor):
    randomizer = random.Random(index)
    image = Image.new("RGB", (W, H))
    pixels = image.load()
    for y in range(H):
        for x in range(W):
            noise = randomizer.randrange(-2, 3)
            light = 19 * (1 - min(1, ((x - 320) ** 2 + (y - 230) ** 2) / 470000))
            color = wall if y < 455 else floor
            pixels[x, y] = tuple(max(0, min(255, int(c + light + noise))) for c in color)
    shade = Image.new("RGBA", image.size)
    ImageDraw.Draw(shade).ellipse((225, 455, 690, 550), fill=(25, 31, 29, 84))
    image = Image.alpha_composite(image.convert("RGBA"), shade.filter(ImageFilter.GaussianBlur(21)))
    return image, ImageDraw.Draw(image)


def render(index, tones, paint):
    image, draw = canvas(index, *tones)
    paint(draw)
    image.convert("RGB").save(OUT / f"{index}.jpg", quality=91, optimize=True)


def headphones(d):
    d.arc((270, 95, 630, 516), 179, 360, fill="#233c34", width=33)
    d.arc((288, 114, 612, 490), 194, 346, fill="#486456", width=8)
    d.arc((266, 91, 634, 526), 200, 342, fill="#293932", width=21)
    for x in (280, 532):
        d.rounded_rectangle((x + 30, 280, x + 74, 400), 12, fill="#6b7c6d")
        d.rounded_rectangle((x, 346, x + 95, 490), 39, fill="#192d26")
        d.rounded_rectangle((x + 12, 357, x + 83, 477), 31, fill="#3a5245")
        d.rounded_rectangle((x + 29, 372, x + 72, 465), 20, fill="#293e32")
    d.rounded_rectangle((303, 382, 312, 446), 4, fill="#687f6d")


def bag(d):
    d.arc((306, 113, 585, 477), 168, 364, fill="#74583c", width=21)
    d.arc((326, 128, 565, 469), 177, 357, fill="#bda17b", width=7)
    d.polygon([(235, 280), (662, 280), (636, 500), (260, 500)], fill="#6d7958")
    d.rounded_rectangle((236, 266, 660, 481), 24, fill="#9ea480")
    d.polygon([(250, 290), (340, 289), (334, 478), (257, 478)], fill="#889270")
    d.rounded_rectangle((350, 328, 570, 460), 10, fill="#afb38f", outline="#808866", width=3)
    d.line((365, 347, 555, 347), fill="#6c7657", width=3)
    d.rounded_rectangle((435, 363, 489, 384), 3, fill="#d0b48c")
    for x in (321, 561):
        d.rounded_rectangle((x, 267, x + 24, 326), 6, fill="#8c714e")


def lamp(d):
    d.ellipse((245, 468, 575, 527), fill="#363e36")
    d.ellipse((249, 462, 571, 506), fill="#626e5c")
    d.line([(407, 465), (464, 314), (393, 202), (526, 183)], fill="#26372d", width=27, joint="curve")
    d.line([(410, 460), (470, 313), (400, 201), (523, 185)], fill="#727e6b", width=5, joint="curve")
    for x, y in [(464, 314), (393, 202)]:
        d.ellipse((x - 19, y - 19, x + 19, y + 19), fill="#303f35")
        d.ellipse((x - 7, y - 7, x + 7, y + 7), fill="#9a9e84")
    d.polygon([(510, 158), (584, 159), (659, 278), (464, 278)], fill="#384738")
    d.ellipse((462, 262, 660, 291), fill="#2d392a")
    d.ellipse((477, 267, 642, 285), fill="#e5c68e")
    d.rounded_rectangle((520, 133, 575, 171), 9, fill="#554d39")


def bottle(d):
    d.rounded_rectangle((329, 185, 570, 505), 55, fill="#3e665e")
    d.rounded_rectangle((344, 190, 392, 484), 22, fill="#5f9387")
    d.rounded_rectangle((529, 198, 556, 475), 11, fill="#264f44")
    d.ellipse((337, 178, 561, 224), fill="#578077")
    d.rounded_rectangle((377, 130, 521, 199), 20, fill="#b4bbb4")
    d.rounded_rectangle((367, 108, 531, 163), 14, fill="#2c3d36")
    d.rounded_rectangle((405, 86, 493, 128), 18, fill="#2c3d36")
    d.rounded_rectangle((419, 96, 480, 122), 10, fill="#c3d8ca")
    d.line((383, 133, 514, 133), fill="#698477", width=4)
    d.line((436, 324, 462, 324), fill="#c1d4bf", width=4)


def brew(d):
    d.arc((194, 265, 371, 466), 90, 268, fill="#463c32", width=22)
    d.polygon([(410, 341), (491, 317), (520, 256), (536, 254), (521, 324), (440, 372)], fill="#5d6d58")
    d.rounded_rectangle((252, 285, 459, 491), 62, fill="#58664b")
    d.rounded_rectangle((272, 303, 302, 453), 12, fill="#7c8968")
    d.ellipse((274, 274, 434, 301), fill="#303b2c")
    d.rounded_rectangle((325, 251, 386, 280), 11, fill="#544638")
    d.polygon([(535, 341), (708, 341), (663, 404), (579, 404)], fill="#dec299")
    d.ellipse((533, 325, 710, 358), fill="#73533c")
    d.arc((663, 410, 735, 474), 270, 88, fill="#60503d", width=13)
    d.rounded_rectangle((555, 403, 692, 493), 25, fill="#f2dbc2")
    d.ellipse((562, 401, 686, 426), fill="#a17e5b")


def speaker(d):
    d.rounded_rectangle((245, 235, 671, 489), 52, fill="#283c32")
    d.rounded_rectangle((252, 222, 657, 468), 46, fill="#334d3e")
    d.rounded_rectangle((273, 271, 639, 447), 34, fill="#233528")
    for y in range(287, 437, 6):
        for x in range(294 + y % 2 * 3, 619, 7):
            if (y < 308 or y > 414) and (x < 301 or x > 611):
                continue
            d.ellipse((x, y, x + 3, y + 2), fill="#5a735f" if (x + y) % 4 else "#93a089")
    for x in (419, 451, 483):
        d.ellipse((x - 5, 244, x + 5, 254), fill="#a5b3a3")
    d.arc((605, 188, 721, 329), 245, 58, fill="#2b3c31", width=17)


render(1, ((206, 217, 206), (184, 198, 187)), headphones)
render(2, ((225, 213, 185), (202, 188, 158)), bag)
render(3, ((206, 196, 171), (176, 164, 139)), lamp)
render(4, ((187, 205, 197), (162, 184, 172)), bottle)
render(5, ((222, 206, 185), (194, 175, 150)), brew)
render(6, ((173, 193, 172), (147, 173, 149)), speaker)
