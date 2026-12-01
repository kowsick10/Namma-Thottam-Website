import { useEffect, useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';

export const cameraScanSupported = () => typeof window !== 'undefined' && 'BarcodeDetector' in window
  && !!navigator.mediaDevices?.getUserMedia;

/**
 * Scans product barcodes with the device camera using the browser's BarcodeDetector API
 * (Chrome on Android, ChromeOS and macOS). Elsewhere, a USB / Bluetooth scanner typing into the
 * barcode box works the same way.
 */
export default function CameraScanner({ onCode, onClose }) {
  const videoRef = useRef(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let stream;
    let timer;
    let last = '';
    let lastAt = 0;
    let cancelled = false;
    (async () => {
      try {
        const detector = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code'] });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (cancelled) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        timer = setInterval(async () => {
          try {
            const codes = await detector.detect(videoRef.current);
            const value = codes[0]?.rawValue;
            // the same code is accepted again only after 1.5 s so one item is not counted twice
            if (value && (value !== last || Date.now() - lastAt > 1500)) {
              last = value;
              lastAt = Date.now();
              onCode(value);
            }
          } catch {
            // frame not ready
          }
        }, 300);
      } catch (e) {
        setError(e?.name === 'NotAllowedError' ? 'Camera permission was denied.' : 'Could not start the camera.');
      }
    })();
    return () => {
      cancelled = true;
      clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onCode]);

  return (
    <div className="relative overflow-hidden rounded-2xl bg-black">
      {error ? <p className="p-6 text-center text-sm text-white">{error}</p> : (
        <video ref={videoRef} className="aspect-video w-full object-cover" muted playsInline aria-label="Camera barcode scanner" />
      )}
      <div className="pointer-events-none absolute inset-x-10 top-1/2 h-0.5 -translate-y-1/2 bg-red-500/80" />
      <p className="absolute bottom-2 left-3 flex items-center gap-1 text-xs text-white"><Camera className="h-3.5 w-3.5" /> Point at the barcode</p>
      <button className="absolute right-2 top-2 rounded-full bg-white/90 p-1.5" onClick={onClose} aria-label="Close camera"><X className="h-4 w-4" /></button>
    </div>
  );
}
