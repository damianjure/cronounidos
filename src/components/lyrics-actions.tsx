import { CopyLyricsButton } from "@/components/copy-lyrics-button";
import { DownloadProPresenterButton } from "@/components/download-propresenter-button";

// The two ways to take a lyric out of the app, always together: copy it, or
// download the .txt that ProPresenter imports (one slide per paragraph).
export function LyricsActions({
  lyrics,
  title,
}: {
  lyrics: string;
  title: string;
}) {
  return (
    <div className="editor-toolbar">
      <CopyLyricsButton lyrics={lyrics} title={title} />
      <DownloadProPresenterButton lyrics={lyrics} title={title} />
    </div>
  );
}
