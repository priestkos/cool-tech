import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "dropzone",
  title: "Dropzone",
  group: "Inputs",
  description: "Drop files to upload. The drop area takes them like stretched fabric.",
  files: ["components/fabricui/dropzone.tsx", "components/fabricui/dropzone.css", "lib/fabricui/dropzone-engine.js"],
  shared: ["lib/fabricui/mount.js", "lib/fabricui/cloth-drop.js", "lib/fabricui/dither.js"],
  uses: ["button", "progress"],
  usage: `"use client";

import { Dropzone, type UploadFn } from "@/components/fabricui/dropzone";

// send one file, reporting 0–1 as it goes
const upload: UploadFn = (file, { onProgress, signal }) =>
  new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/upload");
    xhr.upload.onprogress = e => onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status < 300 ? resolve(xhr.response) : reject(new Error(xhr.statusText)));
    xhr.onerror = reject;
    signal.addEventListener("abort", () => xhr.abort());
    const body = new FormData();
    body.append("file", file as File);
    xhr.send(body);
  });

export function Attachments() {
  return (
    <Dropzone
      label="Upload files: drop them here, or press Enter to browse"
      title={<>Drop files here or <u>browse</u></>}
      hint="Images, PDFs and ZIPs, up to 20 MB each"
      upload={upload}
      maxSize={20 * 2 ** 20}
    />
  );
}`,
  props: [
    { name: "title", type: "ReactNode", description: "The drop area's text. Wrap the word to click in <u>." },
    { name: "hint", type: "ReactNode", description: "The dim line under it." },
    { name: "icon", type: "ReactNode", description: "The drop area's icon, an <svg className=\"icon\">." },
    { name: "label", type: "string", description: "What screen readers hear for the drop area." },
    { name: "upload", type: "(file, { onProgress, signal }) => Promise", description: "Sends one file. With it, the zone keeps a list with a bar for each file; reject to fail it (its row offers Retry)." },
    { name: "onFiles", type: "(files) => void", description: "Called with the files as they arrive, before any upload." },
    { name: "maxSize", type: "number", description: "The largest file, in bytes. Bigger ones are listed with the reason, not sent." },
    { name: "accept", type: "string[]", description: "Extensions it takes, like [\".pdf\"]." },
    { name: "single", type: "boolean", default: "false", description: "One file at a time: a new one replaces it." },
    { name: "compact", type: "boolean", default: "false", description: "One line, for a field in a form." },
    { name: "onCountChange", type: "(count: number) => void", description: "Called when the number of files in the list changes." },
    { name: "handoff", type: "number", default: "0", description: "ms after a drop before the files are handed over, so the dip lands first." },
    { name: "children", type: "ReactNode", description: "Goes between the drop area and the list: a header with a count and Clear, say." },
    { name: "ref", type: "{ drop(files), clear(), sample(el, make) }", description: "Drop files from code, clear the list, or make an element a file that can be dragged in." },
  ],
};

export default entry;
