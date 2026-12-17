import { useEffect, useRef, useState, type DragEvent } from "react";
import { Button, Icon, IconButton } from "./nest";

export type Upload =
  | { state: "empty" }
  | { state: "uploading"; name: string; progress: number }
  | { state: "done"; name: string; size: string; preview?: string }
  | { state: "error"; message: string };

const maxBytes = 10 * 1024 * 1024;
const megabytes = (bytes: number) => `${Math.max(0.1, bytes / 1024 / 1024).toFixed(1)} MB`;

function readable(url: string) {
  return new Promise<boolean>((resolve) => {
    const image = new Image();
    image.onload = () => resolve(true);
    image.onerror = () => resolve(false);
    image.src = url;
  });
}

/** One document. Files are read in the browser only; nothing leaves the device in this preview. */
export function Dropzone({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Upload;
  onChange: (value: Upload) => void;
}) {
  const [over, setOver] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const zone = useRef<HTMLDivElement>(null);
  const run = useRef(0);
  useEffect(() => () => void run.current++, []);
  async function accept(file?: File) {
    if (!file) return;
    const mine = ++run.current;
    const fail = (message: string) => onChange({ state: "error", message });
    if (!["image/jpeg", "image/png", "application/pdf"].includes(file.type))
      return fail("This file type isn’t supported. Use a JPG, PNG or PDF.");
    if (file.size > maxBytes)
      return fail(
        `This file is too large (${Math.round(file.size / 1024 / 1024)} MB). Use a file under 10 MB.`,
      );
    for (let progress = 0; progress < 100; progress += 20) {
      onChange({ state: "uploading", name: file.name, progress });
      await new Promise((resolve) => setTimeout(resolve, 160));
      if (mine !== run.current) return;
    }
    const preview = file.type === "application/pdf" ? undefined : URL.createObjectURL(file);
    if (preview && !(await readable(preview)))
      return fail("We can’t read this image. Retake it in good light with all corners visible.");
    if (mine !== run.current) return;
    onChange({ state: "done", name: file.name, size: megabytes(file.size), preview });
    zone.current?.focus();
  }
  function drop(event: DragEvent) {
    event.preventDefault();
    setOver(false);
    void accept(event.dataTransfer.files[0]);
  }
  const choose = () => picker.current?.click();
  return (
    <div className="upload" ref={zone} tabIndex={-1} role="group" aria-label={label}>
      <p className="upload-label">{label}</p>
      {[picker, camera].map((ref, index) => (
        <input
          key={index}
          ref={ref}
          type="file"
          hidden
          accept={index ? "image/*" : "image/jpeg,image/png,application/pdf"}
          capture={index ? "environment" : undefined}
          onChange={(event) => {
            void accept(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      ))}
      {value.state === "done" ? (
        // data-private: keep ID images out of analytics recordings and screenshots.
        <div className="upload-file" data-private>
          {value.preview ? (
            <img src={value.preview} alt="" />
          ) : (
            <span>
              <Icon name="document" size={28} />
            </span>
          )}
          <p>
            <strong>{value.name}</strong>
            <span>{value.size} · Uploaded</span>
          </p>
          <Button variant="secondary" className="btn-md" onClick={choose}>
            Replace<span className="sr-only"> {label}</span>
          </Button>
          <Button
            variant="secondary"
            className="btn-md"
            onClick={() => {
              onChange({ state: "empty" });
              zone.current?.focus();
            }}
          >
            Remove<span className="sr-only"> {label}</span>
          </Button>
        </div>
      ) : value.state === "uploading" ? (
        <div className="dropzone">
          <p>
            Uploading <strong>{value.name}</strong>
          </p>
          <progress max={100} value={value.progress} aria-label={`Uploading ${value.name}`} />
          <IconButton
            icon="close"
            label="Cancel upload"
            onClick={() => {
              run.current++;
              onChange({ state: "empty" });
            }}
          />
        </div>
      ) : (
        <div
          className={`dropzone ${over ? "is-over" : ""} ${value.state === "error" ? "is-error" : ""}`}
          onDragOver={(event) => {
            event.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={drop}
        >
          {value.state === "error" ? (
            <p className="field-error" role="alert">
              <Icon name="alert" size={16} />
              {value.message}
            </p>
          ) : (
            <Icon name="upload" size={28} />
          )}
          <p className="upload-desktop">
            <strong>Drag a photo or PDF here</strong>, or{" "}
            <button type="button" onClick={choose}>
              choose a file
            </button>
          </p>
          <div className="upload-mobile">
            <Button variant="dark" className="btn-md" onClick={() => camera.current?.click()}>
              <Icon name="camera" size={18} />
              Take a photo
            </Button>
            <Button variant="secondary" className="btn-md" onClick={choose}>
              Choose from files
            </Button>
          </div>
          <small>
            JPG, PNG or PDF, up to 10 MB. Make sure all 4 corners and the photo page are visible.
          </small>
        </div>
      )}
    </div>
  );
}
