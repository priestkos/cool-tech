import React, { useEffect, useRef } from 'react';
import { registerTrustedBlobUrl, revokeTrustedBlobUrl } from '../utils/safeMediaUrl';

type MocapVideoPreviewProps = {
  file: File;
  className?: string;
};

/**
 * Assigns video src from a File blob in an effect (no user-controlled string in JSX src).
 */
export const MocapVideoPreview: React.FC<MocapVideoPreviewProps> = ({ file, className }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (typeof URL.createObjectURL !== 'function') return;
    const objectUrl = URL.createObjectURL(file);
    objectUrlRef.current = objectUrl;
    registerTrustedBlobUrl(objectUrl);
    const el = videoRef.current;
    if (el) {
      el.src = objectUrl;
      el.load();
    }
    return () => {
      if (objectUrlRef.current) {
        revokeTrustedBlobUrl(objectUrlRef.current);
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, [file]);

  return (
    <video
      ref={videoRef}
      controls
      muted
      playsInline
      className={className}
    />
  );
};