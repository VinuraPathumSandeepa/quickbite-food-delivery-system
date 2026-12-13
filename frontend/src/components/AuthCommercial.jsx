import { useCallback, useEffect, useRef, useState } from "react";

const VIDEO_SOURCE = "/media/quickbite-commercial.mp4";

function AuthCommercial({ headline, subtitle }) {
  const videoRef = useRef(null);
  const [commercialEnabled, setCommercialEnabled] = useState(false);
  const [autoplayAllowed, setAutoplayAllowed] = useState(false);
  const [commercialPlaying, setCommercialPlaying] = useState(false);
  const [commercialFailed, setCommercialFailed] = useState(false);
  const userPausedRef = useRef(false);
  const autoplayBlockedRef = useRef(false);
  const resumeOnVisibleRef = useRef(false);

  const playCommercial = useCallback((video) => {
    video.defaultMuted = true;
    video.muted = true;
    try {
      Promise.resolve(video.play()).catch((error) => {
        if (error?.name === "NotAllowedError") autoplayBlockedRef.current = true;
        setCommercialPlaying(false);
      });
    } catch {
      setCommercialPlaying(false);
    }
  }, []);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const reducedData = window.matchMedia("(prefers-reduced-data: reduce)");
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    const updateAutoplay = () => {
      const allowed = !reducedMotion.matches && !reducedData.matches && !connection?.saveData;
      setAutoplayAllowed(allowed);
      if (allowed) {
        setCommercialEnabled(true);
      } else {
        videoRef.current?.pause();
        setCommercialPlaying(false);
        setCommercialEnabled(false);
        resumeOnVisibleRef.current = false;
      }
    };

    updateAutoplay();
    reducedMotion.addEventListener("change", updateAutoplay);
    reducedData.addEventListener("change", updateAutoplay);
    connection?.addEventListener?.("change", updateAutoplay);
    return () => {
      reducedMotion.removeEventListener("change", updateAutoplay);
      reducedData.removeEventListener("change", updateAutoplay);
      connection?.removeEventListener?.("change", updateAutoplay);
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (commercialEnabled && autoplayAllowed && !commercialFailed && video &&
        !document.hidden && !userPausedRef.current && !autoplayBlockedRef.current) {
      playCommercial(video);
    }
  }, [commercialEnabled, autoplayAllowed, commercialFailed, playCommercial]);

  useEffect(() => {
    const onVisibilityChange = () => {
      const video = videoRef.current;
      if (!video || !commercialEnabled) return;
      if (document.hidden) {
        resumeOnVisibleRef.current = !video.paused && autoplayAllowed && !userPausedRef.current;
        video.pause();
      } else if (resumeOnVisibleRef.current) {
        resumeOnVisibleRef.current = false;
        playCommercial(video);
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [commercialEnabled, autoplayAllowed, playCommercial]);

  const toggleCommercial = () => {
    const video = videoRef.current;
    if (commercialFailed || !video) return;
    if (!video.paused) {
      userPausedRef.current = true;
      resumeOnVisibleRef.current = false;
      video.pause();
      setCommercialPlaying(false);
      return;
    }
    userPausedRef.current = false;
    autoplayBlockedRef.current = false;
    if (!commercialEnabled) {
      video.src = VIDEO_SOURCE;
      setCommercialEnabled(true);
    }
    playCommercial(video);
  };

  return (
    <div className="login-visual">
      {!commercialFailed && (
        <video
          ref={videoRef}
          className="login-commercial-media"
          src={commercialEnabled ? VIDEO_SOURCE : undefined}
          poster="/quickbite-commercial-poster.jpg"
          autoPlay={autoplayAllowed}
          muted
          loop
          playsInline
          webkit-playsinline="true"
          disablePictureInPicture
          preload="none"
          aria-hidden="true"
          onPlay={() => {
            if (document.hidden) videoRef.current?.pause();
            else setCommercialPlaying(true);
          }}
          onPause={() => setCommercialPlaying(false)}
          onError={() => {
            setCommercialFailed(true);
            setCommercialPlaying(false);
            setCommercialEnabled(false);
          }}
        />
      )}
      {(!commercialEnabled || commercialFailed) && (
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
