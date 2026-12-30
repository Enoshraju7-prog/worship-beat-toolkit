// Gives a finished file away: into the share menu of the device, or as a download where there is no such menu.

export function save(file: File) {
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: file.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 600_000); // an iPhone asks first, and the answer may take a while
}

/** what became of it. "tap" = the device wants a fresh tap first, because fetching the file took too long. "none" = this device cannot share such a file */
export type Given = "sent" | "stopped" | "tap" | "none";
type Device = { canShare?: (d: ShareData) => boolean; share?: (d: ShareData) => Promise<void> };

export async function give(file: File, device: Device = navigator): Promise<Given> {
  if (!device.share || !device.canShare?.({ files: [file] })) return "none";
  try {
    await device.share({ files: [file] });
    return "sent";
  } catch (e) {
    const { name } = e as Error;
    return name === "AbortError" ? "stopped" : name === "NotAllowedError" ? "tap" : "none";
  }
}
