"""Tonalites d'attente de l'appel : ce que l'appelant entend quand l'autre telephone sonne.

    python3 modules/voice-call/sounds/ringback.py <tonalite> <fichier.wav>

Tonalites : classique (celle de l'app), douce, deux-notes, melodie, pulsation.
Changer celle de l'app = regenerer les DEUX fichiers `voice_call_ringback.wav` du module
(android/src/main/res/raw/ et ios/Sounds/) : ils doivent rester identiques.

Chaque fichier est joue en boucle : il se termine par un silence, qui cache la reprise.
"""

import math
import struct
import sys
import wave

RATE = 16_000
LEVEL = 0.32  # Ecouteur colle a l'oreille : jamais plus fort qu'une voix.


def silence(seconds):
    return [0.0] * round(seconds * RATE)


def steady(partials, seconds, edge):
    """Son tenu, avec une entree et une sortie progressives (sinon on entend un « clic »)."""
    total = round(seconds * RATE)
    fade = round(edge * RATE)
    samples = []
    for index in range(total):
        near = min(index, total - 1 - index)
        gain = 0.5 - 0.5 * math.cos(math.pi * min(near / fade, 1.0))
        samples.append(gain * mix(partials, index / RATE))
    return samples


def struck(partials, seconds, attack, decay):
    """Note frappee (cloche, marimba) : entree breve, puis elle s'eteint."""
    total = round(seconds * RATE)
    samples = []
    for index in range(total):
        time = index / RATE
        gain = min(time / attack, 1.0) * math.exp(-time / decay)
        tail = min((total - 1 - index) / (0.02 * RATE), 1.0)
        samples.append(gain * tail * mix(partials, time))
    return samples


def mix(partials, time):
    return sum(level * math.sin(2 * math.pi * pitch * time) for pitch, level in partials)


def marimba(pitch):
    return [(pitch, 0.86), (pitch * 4, 0.10), (pitch * 2, 0.04)]


def place(length, notes):
    """Pose des notes sur une duree donnee ; elles peuvent se chevaucher."""
    track = silence(length)
    for start, samples in notes:
        offset = round(start * RATE)
        for index, value in enumerate(samples):
            if offset + index < len(track):
                track[offset + index] += value
    return track


def classic():
    """Tonalite d'operateur : 440 Hz, 1,5 s de son puis 3,5 s de silence."""
    return steady([(440.0, 0.95), (880.0, 0.05)], 1.5, 0.015) + silence(3.5)


def soft():
    note = struck([(392.0, 0.55), (587.33, 0.30), (784.0, 0.15)], 2.4, 0.05, 0.75)
    return place(4.0, [(0.0, note)])


def two_notes():
    low = struck(marimba(523.25), 0.9, 0.006, 0.28)
    high = struck(marimba(783.99), 1.1, 0.006, 0.34)
    return place(3.4, [(0.0, low), (0.22, high), (0.85, low), (1.07, high)])


def melody():
    pitches = [392.0, 523.25, 659.25, 587.33, 523.25]
    starts = [0.0, 0.24, 0.48, 0.84, 1.20]
    notes = [struck(marimba(pitch), 1.2, 0.006, 0.36) for pitch in pitches]
    return place(4.2, list(zip(starts, notes)))


def pulse():
    beat = steady([(425.0, 0.75), (637.5, 0.25)], 0.55, 0.16)
    return place(3.6, [(0.0, beat), (0.75, beat)])


TONES = {
    "classique": classic,
    "douce": soft,
    "deux-notes": two_notes,
    "melodie": melody,
    "pulsation": pulse,
}


def write(samples, path):
    peak = max(abs(value) for value in samples)
    scale = LEVEL * 32_767 / peak
    with wave.open(path, "wb") as output:
        output.setnchannels(1)
        output.setsampwidth(2)
        output.setframerate(RATE)
        output.writeframes(b"".join(struct.pack("<h", round(value * scale)) for value in samples))


if __name__ == "__main__":
    if len(sys.argv) != 3 or sys.argv[1] not in TONES:
        sys.exit(__doc__)
    write(TONES[sys.argv[1]](), sys.argv[2])
