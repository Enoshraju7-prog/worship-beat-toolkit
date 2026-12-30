// Gives a finished file away: into the share menu of the device, or as a download where there is no such menu.

export function save(file: File) {
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: file.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 600_000); // an iPhone asks first, and the answer may take a while
}

/** what became of it. "tap" = the device wants a fresh tap first, because fetching the file took too long. "none" = this device cannot share such a file */
export type Given = "sent" | "stopped" | "tap" | "none";
type Device = { canShare?: (d: ShareData) => boolean; share?: (d: ShareData) => Promise<void>; userActivation?: { isActive: boolean }; userAgentData?: unknown };

/** again = this is the extra tap already. Chrome says that it can share an .rmxl and then refuses it with the same mistake as for a tap that is too old */
export async function give(file: File, again = false, device: Device = navigator): Promise<Given> {
  if (!device.share || !device.canShare?.({ files: [file] })) return "none";
  if (device.userAgentData && file.name.endsWith(".rmxl")) return "none"; // Chrome and its relatives never pass it on
  const fresh = again || device.userActivation?.isActive === true;
  try {
    await device.share({ files: [file] });
    return "sent";
  } catch (e) {
    const { name } = e as Error;
    return name === "AbortError" ? "stopped" : name === "NotAllowedError" && !fresh ? "tap" : "none";
  }
}
