import { AudioLines, Layers, Megaphone, MicVocal, Music2 } from "lucide-react";
import { blockPresentation } from "@/lib/editor/presentation";
export function BlockIcon({ name }: { name: string }) {
  const kind = blockPresentation(name).kind;
  const Icon = {
    audio: AudioLines,
    activity: Layers,
    announcement: Megaphone,
    message: MicVocal,
    music: Music2,
  }[kind];
  // Size comes from the --icon-size-block token (see .block-icon).
  return <Icon className="block-icon" aria-hidden="true" />;
}
