import ClipCard from "@/components/posts/ClipCard";
import type { Clip } from "@/lib/clips";

type Props = {
  clips: Clip[];
  onOpen: (id: string) => void;
};

export default function ClipGrid({ clips, onOpen }: Props) {
  return (
    <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
      {clips.map((clip) => (
        <li key={clip.id}>
          <ClipCard clip={clip} onOpen={() => onOpen(clip.id)} />
        </li>
      ))}
    </ul>
  );
}