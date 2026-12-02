import { useEffect, useRef, useState } from "react";

function AuthCommercial({ headline, subtitle }) {
  const videoRef = useRef(null);
  const [commercialEnabled, setCommercialEnabled] = useState(false);
  const [commercialPlaying, setCommercialPlaying] = useState(false);
  const [commercialFailed, setCommercialFailed] = useState(false);

  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 980px)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const connection = navigator.connection;
    const updateAutoplay = () => {
      const allowed = !mobile.matches && !reducedMotion.matches && !connection?.saveData;
      if (allowed) setCommercialEnabled(true);
      setCommercialPlaying(allowed);
    };

    updateAutoplay();
    mobile.addEventListener("change", updateAutoplay);
    reducedMotion.addEventListener("change", updateAutoplay);
    connection?.addEventListener?.("change", updateAutoplay);
    return () => {
      mobile.removeEventListener("change", updateAutoplay);
      reducedMotion.removeEventListener("change", updateAutoplay);
      connection?.removeEventListener?.("change", updateAutoplay);
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!commercialEnabled || !video || commercialFailed) return;
    if (commercialPlaying) {
      video.play().catch(() => setCommercialPlaying(false));
    } else {
      video.pause();
    }
  }, [commercialEnabled, commercialPlaying, commercialFailed]);

  const toggleCommercial = () => {
    if (commercialFailed) return;
    if (!commercialEnabled) setCommercialEnabled(true);
    setCommercialPlaying((playing) => !playing);
  };

  return (
    <div className="login-visual">
      {commercialEnabled && !commercialFailed ? (
        <video
          ref={videoRef}
          className="login-commercial-media"
          src="/media/quickbite-commercial.mp4"
          poster="/quickbite-commercial-poster.jpg"
          autoPlay
          muted
          loop
          playsInline
          preload="none"
          aria-hidden="true"
          onPlay={() => setCommercialPlaying(true)}
          onPause={() => setCommercialPlaying(false)}
          onError={() => {
            setCommercialFailed(true);
            setCommercialPlaying(false);
            setCommercialEnabled(false);
          }}
        />
      ) : (
        <img className="login-commercial-media" src="/quickbite-commercial-poster.jpg" alt="" aria-hidden="true" decoding="async" />
      )}
      <button
        className="login-commercial-toggle"
        type="button"
        onClick={toggleCommercial}
        disabled={commercialFailed}
        aria-label={commercialFailed ? "Commercial unavailable" : commercialPlaying ? "Pause QuickBite commercial" : "Play QuickBite commercial"}
        aria-pressed={commercialPlaying}
      >
        {commercialFailed ? "Unavailable" : commercialPlaying ? "Pause" : "Play"}
      </button>
      <div className="login-visual-content">
        <span className="login-visual-kicker">THE QUICKBITE EXPERIENCE</span>
        <h2>{headline}</h2>
        <p>{subtitle}</p>
      </div>
    </div>
  );
}

export default AuthCommercial;
