"use client";

interface FormattedJobTextProps {
  text: string;
  maxHeightClass?: string;
}

type Block =
  | { kind: "heading"; text: string }
  | { kind: "bullets"; items: string[] }
  | { kind: "paragraph"; text: string };

const HEADING_REGEX =
  /^(about( the)? (role|company|us|team)|responsibilities|key responsibilities|what you('ll| will) do|requirements|qualifications|required skills|preferred skills|skills|experience|benefits|perks|compensation|job summary|overview|description|who you are|role overview):?$/i;

function parseBlocks(raw: string): Block[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const blocks: Block[] = [];
  let currentBullets: string[] = [];

  const flushBullets = () => {
    if (currentBullets.length > 0) {
      blocks.push({ kind: "bullets", items: currentBullets });
      currentBullets = [];
    }
  };

  for (const line of lines) {
    const bulletMatch = line.match(/^(?:[•\-*▪‣]|\d+[.)])\s+(.+)$/);
    if (bulletMatch) {
      currentBullets.push(bulletMatch[1].trim());
      continue;
    }

    flushBullets();

    const isShortHeading =
      (line.length <= 60 && line.endsWith(":")) ||
      (line.length <= 50 && HEADING_REGEX.test(line));

    if (isShortHeading) {
      blocks.push({ kind: "heading", text: line.replace(/:$/, "") });
    } else {
      blocks.push({ kind: "paragraph", text: line });
    }
  }

  flushBullets();
  return blocks;
}

export function FormattedJobText({ text, maxHeightClass = "max-h-72" }: FormattedJobTextProps) {
  const blocks = parseBlocks(text);

  if (blocks.length === 0) {
    return <p className="text-xs text-slate-500">No description available.</p>;
  }

  return (
    <div className={`${maxHeightClass} space-y-2.5 overflow-y-auto pr-1 text-xs leading-relaxed text-slate-700 sm:text-sm`}>
      {blocks.map((block, i) => {
        if (block.kind === "heading") {
          return (
            <h4
              key={i}
              className="pt-1 text-xs font-bold uppercase tracking-wide text-slate-900 first:pt-0"
            >
              {block.text}
            </h4>
          );
        }
        if (block.kind === "bullets") {
          return (
            <ul key={i} className="list-disc space-y-1 pl-5 text-slate-700">
              {block.items.map((item, j) => (
                <li key={j}>{item}</li>
              ))}
            </ul>
          );
        }
        return <p key={i}>{block.text}</p>;
      })}
    </div>
  );
}
