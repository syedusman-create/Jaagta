"""Jaagta means "awake". The two a's in the middle of the name are a pair of open eyes."""
NIGHT, CREAM, LAMP = '#0b1f33', '#fbfaf6', '#d8bb7c'
R, W = 50, 27            # letter radius on the centre line, stroke weight
CY, TOP, BOT = 0, -50, 50

def ring(x, ink): return f'<circle cx="{x}" cy="0" r="{R}" fill="none" stroke="{ink}" stroke-width="{W}"/>'
def stem(x, a, b, ink): return f'<path d="M{x} {a}V{b}" stroke="{ink}" stroke-width="{W}" stroke-linecap="butt" fill="none"/>'
END = 63.5               # letters end flat on the baseline

def a(x, ink): return ring(x, ink) + stem(x + R, -END, END, ink)
def eye(x, ink, white, pupil, look=(9, -7), pr=20.5):
    return f'<circle cx="{x}" cy="0" r="{R}" fill="{white}"/>' + a(x, ink) + f'<circle cx="{x+look[0]}" cy="{look[1]}" r="{pr}" fill="{pupil}"/>'
def j(x, ink, dot): return f'<path d="M{x} {-END}V74q0 36-36 36h-10" stroke="{ink}" stroke-width="{W}" fill="none"/><circle cx="{x}" cy="-96" r="18.5" fill="{dot}"/>'
def g(x, ink): return ring(x, ink) + f'<path d="M{x+R} {-END}V74q0 36-36 36h-44" stroke="{ink}" stroke-width="{W}" fill="none"/>'
def t(x, ink): return f'<path d="M{x} -104V14q0 36 34 36h12M{x-30} -50h72" stroke="{ink}" stroke-width="{W}" fill="none"/>'

def word(ink, white=LAMP, pupil=NIGHT, dot=None):
    # the pair of eyes sits closer than the other letters
    return j(0, ink, dot or ink) + eye(90, ink, white, pupil) + eye(226, ink, white, pupil) + g(364, ink) + t(478, ink) + a(604, ink)
WORD_BOX = '-60 -128 742 266'
def mark(ink, white=LAMP, pupil=NIGHT): return eye(-73, ink, white, pupil) + eye(61, ink, white, pupil)

def svg(box, body, w=None, bg=None):
    x, y, bw, bh = map(float, box.split())
    r = f'<rect x="{x}" y="{y}" width="{bw}" height="{bh}" fill="{bg}"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}">{r}{body}</svg>'
if __name__ == '__main__':
    F = {'jaagta-logo-on-dark': svg(WORD_BOX, word(CREAM)), 'jaagta-logo-on-light': svg(WORD_BOX, word(NIGHT)),
         'jaagta-mark': svg('-140 -72 266 144', mark(CREAM)), 'jaagta-profile': svg('-176 -170 340 340', mark(CREAM), bg=NIGHT)}
    for n, s in F.items(): open(n + '.svg', 'w').write(s)
    H = f'''<body style="margin:0;width:1400px;font-size:0">
<div style="background:{NIGHT};padding:60px"><img src="jaagta-logo-on-dark.svg" width="1000"></div>
<div style="background:{CREAM};padding:40px 60px"><img src="jaagta-logo-on-light.svg" width="520"><img src="jaagta-logo-on-light.svg" width="150" style="margin-left:80px"></div>
<div style="background:#999;padding:30px 60px;display:flex;gap:40px;align-items:center">{''.join(f'<img src="jaagta-profile.svg" width="{s}" style="border-radius:50%">' for s in (320,110,56,32))}</div></body>'''
    open('look.html', 'w').write(H)
