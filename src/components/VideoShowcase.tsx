import { useEffect, useRef, useState } from "react";
import { Pause, Play, ArrowUpRight, Film } from "lucide-react";
import { CountUp, Reveal, useInView } from "./ScrollReveal";
import { AmbientTruckVideo } from "./AmbientTruckVideo";

interface VideoShowcaseProps {
  videoSrc: string;
  posterUrl: string;
  onOpenInquiry: (service?: string) => void;
}

const INTERNET_TRUCK_CLIPS = {
  highway: "https://assets.mixkit.co/videos/28787/28787-720.mp4",
  sunset3d: "https://assets.mixkit.co/videos/33856/33856-720.mp4",
  night: "https://assets.mixkit.co/videos/17228/17228-720.mp4",
  foggy: "https://assets.mixkit.co/videos/1919/1919-720.mp4",
};

const SPEEDS = [0.5, 1, 1.5];

const STATS = [
  { value: 14, suffix: "+", label: "Yillik tajriba", detail: "Xalqaro yuk tashish bozorida" },
  { value: 320, suffix: "+", label: "Texnika birligi", detail: "Fura, refrijerator va reach-stacker" },
  { value: 48, suffix: "", label: "Mamlakat", detail: "Yevropa va Osiyo yo‘nalishlari" },
  { value: 99.2, suffix: "%", decimals: 1, label: "O‘z vaqtida", detail: "2025-yilgi yetkazish ko‘rsatkichi" },
];

export function VideoShowcase({
  videoSrc,
  posterUrl,
  onOpenInquiry,
}: VideoShowcaseProps) {
  const playlist = [
    {
      id: "terminal",
      label: "Terminal krani",
      caption: "Reach-stacker kran 40ft konteynerni tirkamaga joylashtirmoqda",
      src: videoSrc,
      poster: posterUrl,
    },
    {
      id: "highway",
      label: "Magistral fura",
      caption: "Xalqaro yo‘lda harakatlanayotgan yuk mashinasi",
      src: INTERNET_TRUCK_CLIPS.highway,
      poster: posterUrl,
    },
    {
      id: "sunset3d",
      label: "3D Quyosh botishi",
      caption: "Quyosh botishida yo‘lda ketayotgan 3D yarim-tirkama",
      src: INTERNET_TRUCK_CLIPS.sunset3d,
      poster: posterUrl,
    },
    {
      id: "night",
      label: "Tungi reys",
      caption: "24/7 tungi magistral logistika qatnovi",
      src: INTERNET_TRUCK_CLIPS.night,
      poster: posterUrl,
    },
  ];

  const sectionRef = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const reelVideoRef = useRef<HTMLVideoElement>(null);
  const [activeClipId, setActiveClipId] = useState("terminal");
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<number>(1);
  const [progress, setProgress] = useState(0);
  const { ref: statsRef, inView: statsVisible } = useInView(0.25);

  const activeClip = playlist.find((c) => c.id === activeClipId) ?? playlist[0];

  // Smooth scroll-linked cinematic frame scale + subtle 3D tilt
  useEffect(() => {
    const section = sectionRef.current;
    const frame = frameRef.current;
    if (!section || !frame) return;

    const prefersReduced =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    let raf = 0;
    const update = () => {
      raf = 0;
      const rect = section.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const norm = Math.max(0, Math.min(1, (vh - rect.top) / (vh + rect.height)));
      const scale = 0.92 + Math.sin(norm * Math.PI) * 0.08;
      const shiftY = (0.5 - norm) * 32;
      const tiltX = Math.max(-2.5, Math.min(8, (0.48 - norm) * 18));
      frame.style.transform = `perspective(1200px) translate3d(0, ${shiftY.toFixed(1)}px, 0) rotateX(${tiltX.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
    };

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    const v = reelVideoRef.current;
    if (!v) return;
    v.playbackRate = speed;
  }, [speed, activeClipId]);

  useEffect(() => {
    const v = reelVideoRef.current;
    if (!v) return;

    const onTime = () => {
      if (v.duration && Number.isFinite(v.duration)) {
        setProgress((v.currentTime / v.duration) * 100);
      }
    };
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);

    v.addEventListener("timeupdate", onTime);
    v.addEventListener("play", onPlay);
    v.addEventListener("pause", onPause);
    v.play().catch(() => {});
    return () => {
      v.removeEventListener("timeupdate", onTime);
      v.removeEventListener("play", onPlay);
      v.removeEventListener("pause", onPause);
    };
  }, [activeClip.src]);

  const togglePlay = () => {
    const v = reelVideoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => {});
    } else {
      v.pause();
    }
  };

  return (
    <section
      id="video-reel"
      ref={sectionRef}
      className="tk-reel tk-has-ambient"
      aria-label="Yuk mashinalari va terminal video lavhalari"
    >
      {/* Real internet background truck video */}
      <AmbientTruckVideo src={INTERNET_TRUCK_CLIPS.foggy} opacity={0.18} />
      <div className="tk-ambient-scrim is-dark" aria-hidden="true" />

      <div className="tk-container tk-above-ambient">
        <div className="tk-reel-head">
          <Reveal>
            <p className="tk-kicker">Haqiqiy video lavhalar · 4 ta HD klip</p>
            <h2 className="tk-h2 tk-h2-light">
              Fura va kranlar <span className="tk-accent-cobalt">harakatda</span>
            </h2>
          </Reveal>
          <Reveal delay={100} className="tk-reel-copy">
            <p>{activeClip.caption}. Quyidagi tugmalar orqali real yuk mashinalari va terminal videolarini almashtirib tomosha qiling.</p>
            <button
              type="button"
              className="tk-link-cta"
              onClick={() => onOpenInquiry("Loyiha yuklari")}
            >
              Terminal xizmatini buyurtma qilish
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </Reveal>
        </div>

        {/* Full-bleed kinetic auto-playing freight video switcher */}
        <div className="tk-reel-stage">
          <div ref={frameRef} className="tk-reel-frame">
            <video
              key={activeClip.src}
              ref={reelVideoRef}
              className="tk-reel-video"
              src={activeClip.src}
              poster={activeClip.poster}
              autoPlay
              loop
              muted
              playsInline
              preload="auto"
            />
            <div className="tk-reel-scrim" aria-hidden="true" />

            <div className="tk-reel-bar">
              <button
                type="button"
                className="tk-reel-play"
                onClick={togglePlay}
                aria-label={playing ? "Videoni to‘xtatish" : "Videoni ijro etish"}
              >
                {playing ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span>Pauza</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>Ijro</span>
                  </>
                )}
              </button>

              <div className="tk-reel-chapters" role="tablist" aria-label="Video tanlash">
                {playlist.map((clip) => (
                  <button
                    key={clip.id}
                    type="button"
                    role="tab"
                    aria-selected={activeClipId === clip.id}
                    className={`tk-reel-chip${activeClipId === clip.id ? " is-active" : ""}`}
                    onClick={() => {
                      setActiveClipId(clip.id);
                      setProgress(0);
                    }}
                  >
                    <Film className="w-3 h-3" />
                    <span>{clip.label}</span>
                  </button>
                ))}
              </div>

              <div className="tk-reel-speeds" role="group" aria-label="Video tezligi">
                {SPEEDS.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    className={`tk-reel-speed${speed === sp ? " is-active" : ""}`}
                    onClick={() => setSpeed(sp)}
                  >
                    {sp}×
                  </button>
                ))}
              </div>
            </div>

            <div className="tk-reel-progress" aria-hidden="true">
              <div
                className="tk-reel-progress-fill"
                style={{ transform: `scaleX(${(progress / 100).toFixed(4)})` }}
              />
            </div>
          </div>
        </div>

        {/* Full-width 4-column animated proof metrics strip */}
        <div ref={statsRef} className="tk-stats-grid">
          {STATS.map((item, idx) => (
            <div
              key={item.label}
              className={`tk-stat-cell truk-rev truk-rev-up${statsVisible ? " is-visible" : ""}`}
              style={{ ["--rv-delay" as string]: `${idx * 90}ms` }}
            >
              <div className="tk-stat-num">
                <CountUp
                  end={item.value}
                  suffix={item.suffix}
                  decimals={item.decimals ?? 0}
                  active={statsVisible}
                />
              </div>
              <div className="tk-stat-label">{item.label}</div>
              <div className="tk-stat-detail">{item.detail}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Alternating dual kinetic marquee bands */}
      <div className="tk-dual-marquee tk-above-ambient" aria-hidden="true">
        <div className="tk-marquee-row">
          <div className="tk-marquee-track is-left">
            {[
              "REACH-STACKER TERMINAL",
              "20FT / 40FT KONTEYNER",
              "TEMIR YO‘L VA AVTO",
              "BOJXONA KAFOLATI",
              "REACH-STACKER TERMINAL",
              "20FT / 40FT KONTEYNER",
              "TEMIR YO‘L VA AVTO",
              "BOJXONA KAFOLATI",
            ].map((txt, i) => (
              <span key={`a-${i}`} className="tk-marquee-word">
                {txt}
                <span className="tk-marquee-sep">/</span>
              </span>
            ))}
          </div>
        </div>
        <div className="tk-marquee-row is-offset">
          <div className="tk-marquee-track is-right">
            {[
              "TOSHKENT — ISTANBUL",
              "YIVU — TOSHKENT",
              "BOKU — GAMBURG",
              "24/7 DISPETCHER",
              "TOSHKENT — ISTANBUL",
              "YIVU — TOSHKENT",
              "BOKU — GAMBURG",
              "24/7 DISPETCHER",
            ].map((txt, i) => (
              <span key={`b-${i}`} className="tk-marquee-word is-stroke">
                {txt}
                <span className="tk-marquee-sep">·</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
