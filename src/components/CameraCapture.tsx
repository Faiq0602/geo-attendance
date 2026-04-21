"use client";

import { type ChangeEvent, useEffect, useMemo, useRef, useState } from "react";

type CameraCaptureProps = {
  isOpen: boolean;
  title: string;
  submitLabel: string;
  onClose: () => void;
  onSubmit: (file: File, onProgress: (progress: number) => void) => Promise<void>;
};

function isMobileDevice() {
  if (typeof window === "undefined") {
    return false;
  }

  return /Android|iPhone|iPad|iPod|Mobile/i.test(window.navigator.userAgent);
}

function stopMediaStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop());
}

async function compressImage(blob: Blob) {
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(blob);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Failed to load image"));
    };
    img.src = objectUrl;
  });

  const maxWidth = 800;
  const scale = Math.min(1, maxWidth / image.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Could not process image");
  }

  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  const compressedBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (nextBlob) => {
        if (!nextBlob) {
          reject(new Error("Could not compress image"));
          return;
        }

        resolve(nextBlob);
      },
      "image/jpeg",
      0.82,
    );
  });

  return new File([compressedBlob], "attendance.jpg", { type: "image/jpeg" });
}

export function CameraCapture({ isOpen, title, submitLabel, onClose, onSubmit }: CameraCaptureProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const mobile = useMemo(() => isMobileDevice(), []);

  useEffect(() => {
    if (!isOpen || mobile || file) {
      return;
    }

    let cancelled = false;

    const startCamera = async () => {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setError("Camera preview is not supported on this device");
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });

        if (cancelled) {
          stopMediaStream(stream);
          return;
        }

        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch {
        setError("Camera access denied. You can still upload a photo from your device.");
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      stopMediaStream(streamRef.current);
      streamRef.current = null;
    };
  }, [file, isOpen, mobile]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  if (!isOpen) {
    return null;
  }

  const clearPreview = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    setFile(null);
    setPreviewUrl(null);
    setUploadProgress(0);
    setError(null);
    setSubmitting(false);
  };

  const handleClose = () => {
    clearPreview();
    stopMediaStream(streamRef.current);
    streamRef.current = null;
    onClose();
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const nextFile = event.target.files?.[0];

    if (!nextFile) {
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    setFile(nextFile);
    setPreviewUrl(URL.createObjectURL(nextFile));
    setError(null);
  };

  const handleTakePhoto = async () => {
    const video = videoRef.current;

    if (!video) {
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");

    if (!context) {
      setError("Could not capture photo");
      return;
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, "image/jpeg", 0.95);
    });

    if (!blob) {
      setError("Could not capture photo");
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    setFile(new File([blob], "capture.jpg", { type: "image/jpeg" }));
    setPreviewUrl(URL.createObjectURL(blob));
    setError(null);
    stopMediaStream(streamRef.current);
    streamRef.current = null;
  };

  const handleUsePhoto = async () => {
    if (!file) {
      setError("Please capture or upload a photo first");
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      setUploadProgress(0);
      const compressed = await compressImage(file);
      await onSubmit(compressed, setUploadProgress);
      handleClose();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Upload failed");
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-4 sm:items-center">
      <div className="w-full max-w-lg rounded-[28px] bg-white p-4 shadow-soft">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
            <p className="mt-1 text-sm text-slate-500">Take a clear selfie before submitting attendance.</p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="min-h-[44px] rounded-xl px-3 text-sm font-medium text-slate-500"
          >
            Close
          </button>
        </div>

        <div className="mt-4 overflow-hidden rounded-3xl border border-slate-200 bg-slate-100">
          {previewUrl ? (
            <img src={previewUrl} alt="Captured preview" className="h-72 w-full object-cover" />
          ) : mobile ? (
            <label className="flex h-72 cursor-pointer flex-col items-center justify-center gap-3 p-6 text-center">
              <span className="rounded-2xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white">Open Camera</span>
              <span className="text-sm text-slate-500">Use your rear camera or choose an existing image.</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={handleFileChange}
              />
            </label>
          ) : (
            <div className="relative h-72">
              <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" />
              <div className="absolute inset-x-0 bottom-0 flex justify-center p-4">
                <button
                  type="button"
                  onClick={handleTakePhoto}
                  className="min-h-[48px] rounded-full bg-white px-5 py-3 text-sm font-semibold text-slate-900 shadow"
                >
                  Take Photo
                </button>
              </div>
            </div>
          )}
        </div>

        {!mobile && !previewUrl ? (
          <label className="mt-3 inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-2xl border border-slate-200 px-4 text-sm font-medium text-slate-700">
            Upload Instead
            <input type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
          </label>
        ) : null}

        {error ? <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}

        {submitting ? (
          <div className="mt-4">
            <div className="h-2 rounded-full bg-slate-200">
              <div className="h-2 rounded-full bg-indigo-600 transition-all" style={{ width: `${uploadProgress}%` }} />
            </div>
            <p className="mt-2 text-sm text-slate-500">Uploading photo... {uploadProgress}%</p>
          </div>
        ) : null}

        {previewUrl ? (
          <div className="mt-4 flex gap-3">
            <button
              type="button"
              onClick={clearPreview}
              className="min-h-[48px] flex-1 rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700"
            >
              Retake
            </button>
            <button
              type="button"
              onClick={handleUsePhoto}
              disabled={submitting}
              className="min-h-[48px] flex-1 rounded-2xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white disabled:bg-slate-300"
            >
              {submitLabel}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
