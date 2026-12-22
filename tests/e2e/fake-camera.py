"""Fabrique barcode.y4m : la vidéo d'un code-barres EAN-13, vue par la fausse caméra des tests."""
from pathlib import Path

CODE = "3017620422003"
L = "0001101 0011001 0010011 0111101 0100011 0110001 0101111 0111011 0110111 0001011".split()
G = [c[::-1].translate(str.maketrans("01", "10")) for c in L]
R = [c.translate(str.maketrans("01", "10")) for c in L]
PARITY = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"]

digits = [int(c) for c in CODE]
left = "".join((L if p == "L" else G)[d] for p, d in zip(PARITY[digits[0]], digits[1:7]))
bars = "101" + left + "01010" + "".join(R[d] for d in digits[7:]) + "101"

W, H, MODULE = 640, 480, 4
start = (W - len(bars) * MODULE) // 2
row = bytearray([235] * W)
for i, bit in enumerate(bars):
    if bit == "1":
        row[start + i * MODULE : start + (i + 1) * MODULE] = bytes([16] * MODULE)
blank = bytes([235] * W)
luma = b"".join(bytes(row) if 140 <= y < 340 else blank for y in range(H))
frame = b"FRAME\n" + luma + bytes([128]) * (W * H // 2)
Path(__file__).with_name("barcode.y4m").write_bytes(f"YUV4MPEG2 W{W} H{H} F10:1 Ip A1:1 C420\n".encode() + frame * 2)
