"""
Reproducible real-recording audio stem processor for APEX VELOCITY.
Extracts zero-crossing seamless loops & transients from verified open-licensed
(CC0 / CC-BY / CC-BY-SA) Wikimedia Commons and OpenGameArt motorsport recordings,
and writes compact 44.1kHz OGG Vorbis assets to frontend/public/audio/.

Run via Blender Python (`aud` + `numpy`):
  blender.exe --background --python tools/build_gt3_audio.py
"""

import os
import json
import numpy as np
import aud

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
OUT_ROOT = os.path.join(PROJECT_ROOT, "frontend", "public", "audio")
SRC_ROOT = os.environ.get(
    "APEX_AUDIO_SOURCES",
    r"C:\Users\kadali bharat\.gemini\antigravity\brain\25722533-db3c-4eef-b8b7-7b9404539d23\scratch\audio_sources",
)
SR = 44100


def load_mono(rel_path):
    fp = os.path.join(SRC_ROOT, rel_path)
    snd = aud.Sound(fp)
    src_sr = float(snd.specs[0])
    arr = snd.data()
    mono = arr.mean(axis=1) if arr.ndim == 2 else arr.astype(np.float64)
    if abs(src_sr - SR) > 1:
        n_out = max(1, int(round(len(mono) * SR / src_sr)))
        x_old = np.linspace(0.0, 1.0, len(mono), endpoint=False)
        x_new = np.linspace(0.0, 1.0, n_out, endpoint=False)
        mono = np.interp(x_new, x_old, mono)
    mono = highpass_dc(mono, cutoff_hz=26.0)
    return mono.astype(np.float64)


def highpass_dc(sig, cutoff_hz=26.0):
    if len(sig) < 8:
        return sig
    sig = sig - np.mean(sig)
    spec = np.fft.rfft(sig)
    freqs = np.fft.rfftfreq(len(sig), 1.0 / SR)
    atten = np.clip((freqs - cutoff_hz * 0.5) / max(1.0, cutoff_hz), 0.0, 1.0)
    return np.fft.irfft(spec * (atten ** 1.5), n=len(sig))


def lowpass(sig, cutoff_hz=7500.0):
    if len(sig) < 8:
        return sig
    spec = np.fft.rfft(sig)
    freqs = np.fft.rfftfreq(len(sig), 1.0 / SR)
    roll = 1.0 / (1.0 + (freqs / cutoff_hz) ** 4)
    return np.fft.irfft(spec * roll, n=len(sig))


def pitch_resample(sig, factor):
    if abs(factor - 1.0) < 0.002 or len(sig) < 16:
        return sig
    n_out = max(16, int(round(len(sig) / factor)))
    x_old = np.linspace(0.0, 1.0, len(sig), endpoint=False)
    x_new = np.linspace(0.0, 1.0, n_out, endpoint=False)
    return np.interp(x_new, x_old, sig)


def slice_sec(sig, t0, t1):
    i0 = max(0, int(round(t0 * SR)))
    i1 = min(len(sig), int(round(t1 * SR)))
    if i1 <= i0 + 64:
        return sig.copy()
    return sig[i0:i1].copy()


def find_upward_zc(sig, approx_idx, radius=1200):
    lo = max(1, approx_idx - radius)
    hi = min(len(sig) - 1, approx_idx + radius)
    sub = sig[lo:hi]
    zcs = np.where((sub[:-1] <= 0.0) & (sub[1:] > 0.0))[0]
    if len(zcs) == 0:
        return approx_idx
    rel_target = approx_idx - lo
    best = zcs[int(np.argmin(np.abs(zcs - rel_target)))]
    return lo + int(best)


def make_seamless_loop(seg, target_dur=1.25, xfade_dur=0.14, pitch=1.0, target_rms=0.22):
    """
    Turns any steady real recording slice into a click-free, phase-correlated seamless loop.
    Uses sliding correlation to pick an optimal phase-locked splice + equal-power half-cosine overlap.
    """
    if pitch != 1.0:
        seg = pitch_resample(seg, pitch)

    xfade = max(256, min(int(xfade_dur * SR), len(seg) // 3))
    target_samples = max(int(0.55 * SR), int(round(target_dur * SR)))

    # If the clean slice is shorter than target_dur + xfade, tile & correlation-blend segments smoothly
    while len(seg) < target_samples + xfade:
        half = max(xfade + 256, len(seg) // 2)
        seg = correlation_overlap_concat(seg, seg.copy(), xfade=min(xfade, half - 64))

    if len(seg) > target_samples + xfade + int(0.15 * SR):
        seg = seg[: target_samples + xfade + int(0.10 * SR)]

    # Align start and end upward zero crossings + maximum cross-correlation around loop point
    start_idx = find_upward_zc(seg, min(400, len(seg) // 10), radius=350)
    raw_end = min(len(seg) - xfade - 1, start_idx + target_samples)
    head_tmpl = seg[start_idx : start_idx + xfade]
    search_lo = max(start_idx + xfade + 512, raw_end - 2200)
    search_hi = min(len(seg) - xfade, raw_end + 1200)

    best_end = raw_end
    if search_hi > search_lo + xfade:
        best_corr = -1e18
        for cand in range(search_lo, search_hi - xfade, 8):
            c = float(np.dot(head_tmpl, seg[cand : cand + xfade]))
            if c > best_corr:
                best_corr = c
                best_end = cand
    best_end = find_upward_zc(seg, best_end, radius=180)
    if best_end + xfade > len(seg):
        best_end = len(seg) - xfade

    body = seg[start_idx:best_end].copy()
    tail = seg[best_end : best_end + xfade].copy()
    if len(body) < xfade:
        return normalize_rms(body, target_rms)

    # Equal-power fade curves: tail fades out while start of body fades in over xfade window
    theta = np.linspace(0.0, np.pi * 0.5, xfade, endpoint=False)
    fade_in = np.sin(theta)
    fade_out = np.cos(theta)
    body[:xfade] = body[:xfade] * fade_in + tail * fade_out
    return normalize_rms(body, target_rms)


def correlation_overlap_concat(a, b, xfade=3200):
    xf = min(xfade, len(a) // 3, len(b) // 3)
    theta = np.linspace(0.0, np.pi * 0.5, xf, endpoint=False)
    out = np.empty(len(a) + len(b) - xf, dtype=np.float64)
    out[: len(a) - xf] = a[:-xf]
    out[len(a) - xf : len(a)] = a[-xf:] * np.cos(theta) + b[:xf] * np.sin(theta)
    out[len(a) :] = b[xf:]
    return out


def normalize_rms(sig, target_rms=0.22):
    sig = highpass_dc(sig, 24.0)
    rms = float(np.sqrt(np.mean(sig ** 2)))
    if rms > 1e-6:
        sig = sig * (target_rms / rms)
    # Soft tanh ceiling prevents hard clipping while preserving transients
    peak = float(np.max(np.abs(sig))) if len(sig) else 0.0
    if peak > 0.88:
        sig = np.tanh(sig * 0.92) / np.tanh(0.92) * 0.88
    return sig.astype(np.float32)


def make_spectral_shape(source_timbre_seg, base_steady_loop, mix_timbre=0.45):
    """
    Transfers recorded spectral envelope / firing harmonics from source_timbre_seg
    onto an ultra-steady loop, giving true engine character with zero Doppler siren wobble.
    """
    n = min(len(source_timbre_seg), len(base_steady_loop), int(0.45 * SR))
    s_fft = np.abs(np.fft.rfft(source_timbre_seg[:n] * np.hanning(n)))
    b_fft = np.abs(np.fft.rfft(base_steady_loop[:n] * np.hanning(n)))
    # Smooth envelopes across 35 bins (~80Hz smoothing) to preserve genuine formant resonance
    k = 31
    kernel = np.hanning(k)
    kernel /= np.sum(kernel)
    s_env = np.convolve(s_fft, kernel, mode="same") + 1e-4
    b_env = np.convolve(b_fft, kernel, mode="same") + 1e-4
    ratio = np.clip(s_env / b_env, 0.28, 3.2)

    full_spec = np.fft.rfft(base_steady_loop)
    freqs_full = np.fft.rfftfreq(len(base_steady_loop), 1.0 / SR)
    freqs_n = np.fft.rfftfreq(n, 1.0 / SR)
    ratio_interp = np.interp(freqs_full, freqs_n, ratio)
    blended_filter = (1.0 - mix_timbre) + mix_timbre * ratio_interp
    return np.fft.irfft(full_spec * blended_filter, n=len(base_steady_loop))


def blend_recorded_loop(timbre_slice, steady_base, pitch_base=1.0, timbre_weight=0.58, slice_blend=0.35, target_dur=1.25):
    shaped = make_spectral_shape(timbre_slice, pitch_resample(steady_base, pitch_base), mix_timbre=timbre_weight)
    steady_loop = make_seamless_loop(shaped, target_dur=target_dur, target_rms=0.22)
    real_loop = make_seamless_loop(timbre_slice, target_dur=target_dur, target_rms=0.22)
    min_len = min(len(steady_loop), len(real_loop))
    out = steady_loop[:min_len] * (1.0 - slice_blend) + real_loop[:min_len] * slice_blend
    return normalize_rms(out, 0.22)


def make_oneshot_envelope(sig, attack_s=0.012, release_s=0.06, target_rms=0.26):
    n = len(sig)
    env = np.ones(n, dtype=np.float64)
    na = min(n // 4, int(attack_s * SR))
    nr = min(n // 2, int(release_s * SR))
    if na > 1:
        env[:na] = np.sin(np.linspace(0, np.pi * 0.5, na)) ** 2
    if nr > 1:
        env[-nr:] = np.cos(np.linspace(0, np.pi * 0.5, nr)) ** 2
    return normalize_rms(sig * env, target_rms)


def make_start_sample(crank_wav, car_idle, pitch_crank=1.0):
    crank = slice_sec(pitch_resample(crank_wav, pitch_crank), 0.05, 0.72)
    flare = make_seamless_loop(car_idle, target_dur=0.80, pitch=1.18, target_rms=0.24)
    # Decay flare smoothly into idle level
    env = np.linspace(1.22, 0.85, len(flare))
    out = correlation_overlap_concat(crank, flare * env, xfade=int(0.14 * SR))
    return make_oneshot_envelope(out, attack_s=0.01, release_s=0.14, target_rms=0.25)


def make_stop_sample(car_idle):
    dur_s = 0.72
    n = int(dur_s * SR)
    tiled = make_seamless_loop(car_idle, target_dur=0.95, pitch=1.0, target_rms=0.22)
    # Slow time-varying spin-down pitch envelope from 1.0x down to 0.42x
    t = np.linspace(0.0, 1.0, n)
    inst_rate = 1.0 - 0.58 * (t ** 1.15)
    phase = np.cumsum(inst_rate)
    phase = np.mod(phase, len(tiled) - 2)
    idx0 = np.floor(phase).astype(np.int64)
    frac = phase - idx0
    spindown = tiled[idx0] * (1.0 - frac) + tiled[idx0 + 1] * frac
    fade = np.cos(t * np.pi * 0.5) ** 1.35
    return make_oneshot_envelope(spindown * fade, attack_s=0.006, release_s=0.10, target_rms=0.20)


def make_shift_sample(mechanical_thump, engine_bark, upshift=True):
    mech = slice_sec(mechanical_thump, 0.0, 0.14)
    if upshift:
        bark = slice_sec(pitch_resample(engine_bark, 1.06), 0.04, 0.24)
        # Brief ignition cut dip followed by crisp torque bite
        t = np.linspace(0, 1, len(bark))
        dip = 0.25 + 0.75 * np.clip((t - 0.22) / 0.35, 0, 1)
        sig = normalize_rms(bark * dip, 0.24)
        out = np.zeros(max(len(mech), len(sig)), dtype=np.float64)
        out[: len(mech)] += mech * 0.48
        out[: len(sig)] += sig * 0.85
        return make_oneshot_envelope(out, attack_s=0.005, release_s=0.07, target_rms=0.25)
    else:
        # Downshift blip: quick rising throttle blip + crisp exhaust burble
        bark = slice_sec(pitch_resample(engine_bark, 1.16), 0.02, 0.36)
        t = np.linspace(0, 1, len(bark))
        blip_env = np.sin(np.pi * np.clip(t / 0.65, 0, 1)) * 0.9 + 0.3 * (1 - t)
        out = np.zeros(max(len(mech), len(bark)), dtype=np.float64)
        out[: len(mech)] += mech * 0.42
        out[: len(bark)] += normalize_rms(bark * blip_env, 0.26)
        return make_oneshot_envelope(out, attack_s=0.006, release_s=0.09, target_rms=0.26)


def make_backfire_sample(pop_src, bark_src, pitch=1.0):
    p1 = slice_sec(pitch_resample(pop_src, pitch * 1.1), 0.0, 0.12) * 0.85
    bark = lowpass(slice_sec(bark_src, 0.05, 0.34), 4800.0) * 0.65
    n = int(0.38 * SR)
    out = np.zeros(n, dtype=np.float64)
    out[: len(p1)] += p1
    # Double crackle echo for authentic motorsport overrun pop
    off2 = int(0.085 * SR)
    l2 = min(len(p1), n - off2)
    out[off2 : off2 + l2] += p1[:l2] * 0.58
    l3 = min(len(bark), n)
    out[:l3] += bark[:l3]
    return make_oneshot_envelope(out, attack_s=0.003, release_s=0.11, target_rms=0.28)


def save_ogg(rel_out, data, channels=1):
    fp = os.path.join(OUT_ROOT, rel_out)
    os.makedirs(os.path.dirname(fp), exist_ok=True)
    arr = data.astype(np.float32)
    if channels == 1 and arr.ndim == 1:
        arr = arr[:, None]
    elif channels == 2 and arr.ndim == 1:
        arr = np.column_stack([arr, arr])
    snd = aud.Sound.buffer(arr, SR)
    snd.write(
        fp,
        rate=SR,
        channels=channels,
        format=aud.FORMAT_FLOAT32,
        container=aud.CONTAINER_OGG,
        codec=aud.CODEC_VORBIS,
    )
    return fp, os.path.getsize(fp)


def mix_equal(a, wa, b, wb):
    n = min(len(a), len(b))
    return a[:n] * wa + b[:n] * wb


def main():
    print("Loading verified open-licensed audio recordings from:", SRC_ROOT)

    # Shared CC0 / CC-BY / CC-BY-SA engine anchors
    loop_idle_base = load_mono("oga_engine_loop_prev.mp3")  # CC-BY 3.0 LeeZH 96kHz steady idle
    loop0 = load_mono("oga_loop_0.wav")  # CC0 qubodup 87Hz
    loop1 = load_mono("oga_loop_1.wav")  # CC0 qubodup 60Hz
    loop2 = load_mono("oga_loop_2.wav")  # CC0 qubodup 64Hz
    loop3 = load_mono("oga_loop_3.wav")  # CC0 qubodup 69Hz
    loop4 = load_mono("oga_loop_4.wav")  # CC0 qubodup 71Hz
    loop5 = load_mono("oga_loop_5.wav")  # CC0 qubodup 76Hz
    v8_acc = load_mono(os.path.join("generic_v8", "Acc_05570.wav"))  # CC-BY-SA 4.0 Umplix
    v8_dec = load_mono(os.path.join("generic_v8", "Dec_05581.wav"))  # CC-BY-SA 4.0 Umplix

    start_crank_a = load_mono("oga_startup_02.wav")
    start_crank_b = load_mono("oga_generic_start.wav")
    bump_front = load_mono(os.path.join("stunt_rally", "sounds", "bump_front.wav"))
    bump_rear = load_mono(os.path.join("stunt_rally", "sounds", "bump_rear.wav"))
    crash_pop = load_mono(os.path.join("stunt_rally", "sounds", "crash", "04.wav"))

    # Wikimedia Commons CC BY-SA 3.0 genuine GT/endurance/racing field recordings
    wm_bmw = load_mono("wm_bmw_m3_gt2.ogg")
    wm_bmw_f1 = load_mono("wm_mclaren_bmw_f1_gtr.ogg")
    wm_ferrari_tt = load_mono("wm_ferrari_126c4_turbo.ogg")
    wm_ferrari_hi = load_mono("wm_ferrari_f430.ogg")
    wm_v10 = load_mono("wm_audi_r8_lms_v10.ogg")
    wm_amg = load_mono("wm_mercedes_clk_lm_v8.ogg")
    wm_bentley = load_mono("wm_bentley_speed8.ogg")
    wm_aston = load_mono("wm_aston_rapide.ogg")
    wm_american = load_mono("wm_american_v8s.ogg")
    wm_cobra = load_mono("wm_ac_cobra_v8.ogg")

    cars_spec = {
        "bmw-m4-gt3": {
            "idle_t": slice_sec(wm_bmw, 0.9, 1.5),
            "idle_b": loop_idle_base, "idle_p": 0.96, "idle_mix": (0.55, 0.25),
            "low_t": slice_sec(wm_bmw, 1.6, 2.3),
            "low_b": loop2, "low_p": 1.15, "low_mix": (0.62, 0.35),
            "mid_t": slice_sec(wm_bmw, 3.0, 3.6),
            "mid_b": loop4, "mid_p": 1.48, "mid_mix": (0.65, 0.42),
            "high_t": slice_sec(wm_bmw_f1, 3.6, 4.3),
            "high_b": loop5, "high_p": 1.85, "high_mix": (0.68, 0.45),
            "red_t": slice_sec(wm_bmw_f1, 2.3, 2.9),
            "red_b": v8_acc, "red_p": 1.32, "red_mix": (0.72, 0.48),
            "acc_t": slice_sec(wm_bmw, 3.9, 4.5),
            "acc_b": v8_acc, "acc_p": 1.16, "acc_mix": (0.64, 0.40),
            "dec_t": slice_sec(wm_bmw, 4.9, 5.6),
            "dec_b": v8_dec, "dec_p": 1.05, "dec_mix": (0.65, 0.45),
            "ovr_t": slice_sec(wm_bmw, 5.2, 5.9),
            "ovr_b": v8_dec, "ovr_p": 0.88, "ovr_mix": (0.62, 0.40),
            "crank": start_crank_a, "crank_p": 1.06, "pop_p": 1.08,
        },
        "ferrari-296-gt3": {
            "idle_t": slice_sec(wm_ferrari_tt, 0.4, 1.3),
            "idle_b": loop_idle_base, "idle_p": 1.04, "idle_mix": (0.60, 0.32),
            "low_t": slice_sec(wm_ferrari_tt, 4.1, 4.9),
            "low_b": loop3, "low_p": 1.24, "low_mix": (0.66, 0.42),
            "mid_t": slice_sec(wm_ferrari_tt, 8.8, 9.6),
            "mid_b": v8_acc, "mid_p": 1.05, "mid_mix": (0.66, 0.46),
            "high_t": slice_sec(wm_ferrari_hi, 5.8, 6.5),
            "high_b": loop5, "high_p": 2.02, "high_mix": (0.72, 0.50),
            "red_t": slice_sec(wm_ferrari_hi, 6.9, 7.5),
            "red_b": v8_acc, "red_p": 1.48, "red_mix": (0.75, 0.54),
            "acc_t": slice_sec(wm_ferrari_tt, 9.8, 10.6),
            "acc_b": v8_acc, "acc_p": 1.24, "acc_mix": (0.68, 0.45),
            "dec_t": slice_sec(wm_ferrari_hi, 7.6, 8.3),
            "dec_b": v8_dec, "dec_p": 1.16, "dec_mix": (0.68, 0.46),
            "ovr_t": slice_sec(wm_ferrari_tt, 11.2, 12.0),
            "ovr_b": v8_dec, "ovr_p": 0.96, "ovr_mix": (0.65, 0.42),
            "crank": start_crank_a, "crank_p": 1.12, "pop_p": 1.18,
        },
        "lamborghini-huracan-gt3": {
            "idle_t": slice_sec(wm_v10, 0.4, 1.1),
            "idle_b": loop_idle_base, "idle_p": 1.08, "idle_mix": (0.60, 0.28),
            "low_t": slice_sec(wm_v10, 1.3, 2.0),
            "low_b": loop3, "low_p": 1.32, "low_mix": (0.68, 0.44),
            "mid_t": slice_sec(wm_v10, 2.5, 3.2),
            "mid_b": loop4, "mid_p": 1.65, "mid_mix": (0.72, 0.48),
            "high_t": slice_sec(wm_v10, 3.2, 3.9),
            "high_b": loop5, "high_p": 2.15, "high_mix": (0.74, 0.52),
            "red_t": slice_sec(wm_v10, 3.4, 4.1),
            "red_b": v8_acc, "red_p": 1.56, "red_mix": (0.78, 0.54),
            "acc_t": slice_sec(wm_v10, 2.8, 3.5),
            "acc_b": v8_acc, "acc_p": 1.30, "acc_mix": (0.72, 0.48),
            "dec_t": slice_sec(wm_v10, 4.5, 5.2),
            "dec_b": v8_dec, "dec_p": 1.22, "dec_mix": (0.70, 0.48),
            "ovr_t": slice_sec(wm_v10, 5.0, 5.7),
            "ovr_b": v8_dec, "ovr_p": 1.02, "ovr_mix": (0.68, 0.44),
            "crank": start_crank_b, "crank_p": 1.14, "pop_p": 1.24,
        },
        "mercedes-amg-gt3": {
            "idle_t": slice_sec(wm_amg, 2.1, 2.8),
            "idle_b": loop_idle_base, "idle_p": 0.84, "idle_mix": (0.62, 0.34),
            "low_t": slice_sec(wm_amg, 2.8, 3.5),
            "low_b": loop1, "low_p": 1.06, "low_mix": (0.68, 0.42),
            "mid_t": slice_sec(wm_amg, 3.9, 4.6),
            "mid_b": v8_acc, "mid_p": 0.92, "mid_mix": (0.65, 0.44),
            "high_t": slice_sec(wm_amg, 4.6, 5.3),
            "high_b": v8_acc, "high_p": 1.16, "high_mix": (0.68, 0.48),
            "red_t": slice_sec(wm_amg, 4.8, 5.4),
            "red_b": v8_acc, "red_p": 1.32, "red_mix": (0.70, 0.48),
            "acc_t": slice_sec(wm_amg, 4.0, 4.7),
            "acc_b": v8_acc, "acc_p": 1.02, "acc_mix": (0.66, 0.42),
            "dec_t": slice_sec(wm_amg, 6.4, 7.6),
            "dec_b": v8_dec, "dec_p": 0.94, "dec_mix": (0.68, 0.46),
            "ovr_t": slice_sec(wm_amg, 7.4, 8.4),
            "ovr_b": v8_dec, "ovr_p": 0.80, "ovr_mix": (0.66, 0.46),
            "crank": start_crank_a, "crank_p": 0.90, "pop_p": 0.92,
        },
        "bentley-continental-gt3": {
            "idle_t": slice_sec(wm_aston, 0.8, 1.5),
            "idle_b": loop_idle_base, "idle_p": 0.80, "idle_mix": (0.62, 0.32),
            "low_t": slice_sec(wm_aston, 1.7, 2.4),
            "low_b": loop1, "low_p": 1.02, "low_mix": (0.66, 0.40),
            "mid_t": slice_sec(wm_bentley, 8.3, 9.1),
            "mid_b": v8_acc, "mid_p": 0.88, "mid_mix": (0.66, 0.46),
            "high_t": slice_sec(wm_bentley, 9.1, 9.9),
            "high_b": v8_acc, "high_p": 1.12, "high_mix": (0.70, 0.48),
            "red_t": slice_sec(wm_bentley, 9.5, 10.2),
            "red_b": v8_acc, "red_p": 1.28, "red_mix": (0.72, 0.48),
            "acc_t": slice_sec(wm_bentley, 8.8, 9.5),
            "acc_b": v8_acc, "acc_p": 0.96, "acc_mix": (0.66, 0.45),
            "dec_t": slice_sec(wm_bentley, 10.3, 11.1),
            "dec_b": v8_dec, "dec_p": 0.88, "dec_mix": (0.66, 0.44),
            "ovr_t": slice_sec(wm_aston, 5.2, 6.2),
            "ovr_b": v8_dec, "ovr_p": 0.78, "ovr_mix": (0.64, 0.42),
            "crank": start_crank_b, "crank_p": 0.86, "pop_p": 0.88,
        },
        "ford-mustang-gt3": {
            "idle_t": slice_sec(wm_american, 15.0, 16.5),
            "idle_b": loop1, "idle_p": 0.82, "idle_mix": (0.65, 0.42),
            "low_t": slice_sec(wm_american, 55.0, 56.6),
            "low_b": loop1, "low_p": 1.04, "low_mix": (0.68, 0.46),
            "mid_t": slice_sec(wm_american, 62.5, 64.0),
            "mid_b": v8_acc, "mid_p": 0.86, "mid_mix": (0.68, 0.48),
            "high_t": slice_sec(wm_cobra, 8.3, 9.1),
            "high_b": v8_acc, "high_p": 1.10, "high_mix": (0.70, 0.48),
            "red_t": slice_sec(wm_cobra, 9.1, 10.0),
            "red_b": v8_acc, "red_p": 1.28, "red_mix": (0.72, 0.50),
            "acc_t": slice_sec(wm_american, 63.5, 65.2),
            "acc_b": v8_acc, "acc_p": 0.94, "acc_mix": (0.68, 0.48),
            "dec_t": slice_sec(wm_cobra, 10.4, 11.4),
            "dec_b": v8_dec, "dec_p": 0.88, "dec_mix": (0.66, 0.46),
            "ovr_t": slice_sec(wm_american, 23.0, 24.5),
            "ovr_b": v8_dec, "ovr_p": 0.76, "ovr_mix": (0.68, 0.46),
            "crank": start_crank_a, "crank_p": 0.84, "pop_p": 0.85,
        },
    }

    manifest = {"engines": {}, "sfx": {}}
    total_bytes = 0

    for car_id, cfg in cars_spec.items():
        manifest["engines"][car_id] = {}
        loops_def = [
            ("idle", cfg["idle_t"], cfg["idle_b"], cfg["idle_p"], cfg["idle_mix"], 1.35),
            ("low", cfg["low_t"], cfg["low_b"], cfg["low_p"], cfg["low_mix"], 1.25),
            ("mid", cfg["mid_t"], cfg["mid_b"], cfg["mid_p"], cfg["mid_mix"], 1.20),
            ("high", cfg["high_t"], cfg["high_b"], cfg["high_p"], cfg["high_mix"], 1.15),
            ("redline", cfg["red_t"], cfg["red_b"], cfg["red_p"], cfg["red_mix"], 1.10),
            ("accel_load", cfg["acc_t"], cfg["acc_b"], cfg["acc_p"], cfg["acc_mix"], 1.18),
            ("decel", cfg["dec_t"], cfg["dec_b"], cfg["dec_p"], cfg["dec_mix"], 1.22),
            ("overrun", cfg["ovr_t"], cfg["ovr_b"], cfg["ovr_p"], cfg["ovr_mix"], 1.25),
        ]

        built_loops = {}
        for name, ts, bs, pb, (tw, sb), dur in loops_def:
            arr = blend_recorded_loop(ts, bs, pitch_base=pb, timbre_weight=tw, slice_blend=sb, target_dur=dur)
            built_loops[name] = arr
            rel = f"engines/{car_id}/{name}.ogg"
            _, sz = save_ogg(rel, arr, channels=1)
            total_bytes += sz
            manifest["engines"][car_id][name] = {"path": f"./audio/{rel}", "bytes": sz, "dur": round(len(arr) / SR, 2)}

        upshift = make_shift_sample(bump_front, built_loops["high"], upshift=True)
        downshift = make_shift_sample(bump_rear, built_loops["mid"], upshift=False)
        backfire = make_backfire_sample(crash_pop, built_loops["overrun"], pitch=cfg["pop_p"])
        start_s = make_start_sample(cfg["crank"], built_loops["idle"], pitch_crank=cfg["crank_p"])
        stop_s = make_stop_sample(built_loops["idle"])

        for name, arr in [
            ("upshift", upshift),
            ("downshift", downshift),
            ("backfire", backfire),
            ("start", start_s),
            ("stop", stop_s),
        ]:
            rel = f"engines/{car_id}/{name}.ogg"
            _, sz = save_ogg(rel, arr, channels=1)
            total_bytes += sz
            manifest["engines"][car_id][name] = {"path": f"./audio/{rel}", "bytes": sz, "dur": round(len(arr) / SR, 2)}

    # Road, tyre, kerb, gravel, collision, wind/nitro & tunnel acoustics (all sourced from open recordings)
    tyre_squeal_raw = load_mono("oga_tires_squeal.wav")
    terrain1 = load_mono(os.path.join("stunt_rally", "sounds", "terrain1.wav"))
    terrain3 = load_mono(os.path.join("stunt_rally", "sounds", "terrain3.wav"))
    rumble_raw = load_mono("oga_rumble.wav")
    gravel_raw = load_mono(os.path.join("stunt_rally", "sounds", "gravel.wav"))
    crash_light_raw = load_mono(os.path.join("stunt_rally", "sounds", "crash", "05.wav"))
    crash_heavy_raw = load_mono(os.path.join("stunt_rally", "sounds", "crash", "10.wav"))
    crash_screech = load_mono(os.path.join("stunt_rally", "sounds", "crash", "screech.wav"))
    boost_raw = load_mono(os.path.join("stunt_rally", "sounds", "boost.wav"))
    wind_raw = load_mono(os.path.join("stunt_rally", "sounds", "wind.wav"))
    ambience_raw = load_mono("oga_background_ambience.ogg")

    # 1. Tyre screech loop
    tyre_screech = make_seamless_loop(tyre_squeal_raw, target_dur=1.8, target_rms=0.22)
    # 2. Tyre rolling road noise loop (asphalt tread texture + low-frequency chassis road roar)
    roll_mix = normalize_rms(
        mix_equal(slice_sec(terrain1, 0.0, 1.0), 0.6, lowpass(slice_sec(rumble_raw, 1.0, 2.0), 650.0), 0.7),
        0.20,
    )
    tyre_rolling = make_seamless_loop(roll_mix, target_dur=1.35, target_rms=0.20)
    # 3. Kerb rumble loop (staggered raised FIA kerb impact sequence from bump_front/bump_rear/terrain3)
    kerb_cell = np.zeros(int(0.082 * SR), dtype=np.float64)
    bf = slice_sec(bump_front, 0.0, 0.065) * 0.72
    t3 = slice_sec(terrain3, 0.08, 0.145) * 0.45
    kerb_cell[: len(bf)] += bf
    kerb_cell[: len(t3)] += t3
    kerb_seq = np.tile(kerb_cell, 14)
    kerb_rumble = make_seamless_loop(kerb_seq, target_dur=1.05, xfade_dur=0.06, target_rms=0.24)
    # 4. Gravel loop
    gravel_loop = make_seamless_loop(gravel_raw, target_dur=1.45, target_rms=0.22)
    # 5. Brake rasp loop
    brake_mix = make_seamless_loop(
        mix_equal(lowpass(slice_sec(crash_screech, 0.1, 1.5), 3200.0), 0.6, lowpass(slice_sec(rumble_raw, 2.0, 3.4), 520.0), 0.5),
        target_dur=1.30,
        target_rms=0.20,
    )
    # 6. Collision one-shots
    col_light = make_oneshot_envelope(crash_light_raw, attack_s=0.002, release_s=0.09, target_rms=0.28)
    col_heavy = make_oneshot_envelope(crash_heavy_raw, attack_s=0.002, release_s=0.14, target_rms=0.32)
    # 7. Nitro / boost induction roar
    nitro_loop = make_seamless_loop(
        mix_equal(slice_sec(boost_raw, 0.25, 1.55), 0.5, slice_sec(wind_raw, 0.1, 1.4), 0.6),
        target_dur=1.15,
        target_rms=0.22,
    )
    # 8. Stadium outdoor crowd/wind bed
    crowd_bed = make_seamless_loop(
        mix_equal(lowpass(slice_sec(ambience_raw, 1.0, 3.5), 2400.0), 0.7, slice_sec(wind_raw, 0.2, 2.7), 0.35),
        target_dur=2.2,
        target_rms=0.16,
    )
    # 9. Tunnel low-frequency enclosed roar
    tunnel_amb = make_seamless_loop(
        mix_equal(lowpass(slice_sec(rumble_raw, 3.0, 5.2), 420.0), 0.8, lowpass(slice_sec(wind_raw, 0.2, 2.4), 800.0), 0.35),
        target_dur=2.1,
        target_rms=0.18,
    )

    # 10. Concrete Tunnel Stereo Impulse Response built from real textured acoustic noise bursts
    ir_len = int(0.88 * SR)
    t_ir = np.linspace(0.0, 0.88, ir_len)
    tex = np.tile(terrain1 / max(1e-5, float(np.max(np.abs(terrain1)))), 2)[:ir_len]
    tex_r = np.tile(np.roll(terrain1, 317) / max(1e-5, float(np.max(np.abs(terrain1)))), 2)[:ir_len]
    decay = np.exp(-t_ir * 5.2) * (1.0 - np.exp(-t_ir * 95.0))
    ir_l = lowpass(tex * decay, 2600.0) * 0.55
    ir_r = lowpass(tex_r * decay, 2500.0) * 0.55
    # Distinct concrete bore wall & arch early reflections
    for delay_ms, gain_l, gain_r in [(11, 0.42, 0.28), (19, 0.24, 0.40), (31, 0.22, 0.20), (47, 0.14, 0.15)]:
        idx = int(delay_ms * 0.001 * SR)
        if idx < ir_len - 16:
            ir_l[idx] += gain_l
            ir_r[idx] += gain_r
    ir_stereo = np.column_stack([ir_l, ir_r])
    ir_stereo = ir_stereo / max(1.0, float(np.max(np.abs(ir_stereo))) * 1.15)

    sfx_items = [
        ("tyre_screech", tyre_screech, 1),
        ("tyre_rolling", tyre_rolling, 1),
        ("kerb_rumble", kerb_rumble, 1),
        ("gravel_loop", gravel_loop, 1),
        ("brake_rasp", brake_mix, 1),
        ("collision_light", col_light, 1),
        ("collision_heavy", col_heavy, 1),
        ("nitro_whoosh", nitro_loop, 1),
        ("crowd_ambience", crowd_bed, 1),
        ("tunnel_ambience", tunnel_amb, 1),
        ("tunnel_ir", ir_stereo.astype(np.float32), 2),
    ]
    for name, arr, ch in sfx_items:
        rel = f"sfx/{name}.ogg"
        _, sz = save_ogg(rel, arr, channels=ch)
        total_bytes += sz
        manifest["sfx"][name] = {"path": f"./audio/{rel}", "bytes": sz, "dur": round(len(arr) / SR, 2)}

    manifest_fp = os.path.join(OUT_ROOT, "manifest.json")
    with open(manifest_fp, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    print(f"DONE! Built 6 car engine banks + 11 SFX/IR assets ({total_bytes / 1024:.1f} KB total OGG Vorbis).")


if __name__ == "__main__":
    main()
