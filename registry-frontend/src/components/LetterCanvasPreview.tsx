import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Letterhead, LetterStyle } from "../types";
import { formatLetterDate } from "../utils/date";
import { useAuthenticatedImage } from "../hooks/useAuthenticatedImage";

export interface LetterCanvasData {
  letterStyle: LetterStyle;
  date: string; // ISO yyyy-mm-dd
  through?: string;
  recipientAddress?: string;
  salutation?: string;
  subject: string;
  body: string;
  closingPhrase?: string;
  signatoryName?: string;
  signatoryTitle?: string;
  cc?: string;
}

export interface PrintSettings {
  marginX: number; // Outer paper margin
  marginY: number;
  paddingX: number; // Inner text padding
  paddingY: number;
}

interface LetterCanvasPreviewProps {
  letterhead?: Letterhead | null;
  data: LetterCanvasData;
  settings?: PrintSettings; // NEW: User settings
}

// ---- A4 geometry in CSS px @ 96dpi ----
const A4_W = 794;
const A4_H = 1123;

// Same serif stack as the original component
const SERIF = 'Georgia, "Times New Roman", serif';

// Safety cushion to prevent subpixel text clipping at the bottom
const BOTTOM_SAFETY = 12;

type Block =
  | { kind: "date"; text: string }
  | { kind: "address"; text: string }
  | { kind: "through"; text: string }
  | { kind: "salutation"; text: string }
  | { kind: "subject"; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "closing"; text: string }
  | { kind: "signature" }
  | { kind: "cc" };

type KeyedBlock = Block & { key: string };

export default function LetterCanvasPreview({
  letterhead,
  data,
  settings = { marginX: 48, marginY: 48, paddingX: 24, paddingY: 24 },
}: LetterCanvasPreviewProps) {
  const blocks = useMemo<KeyedBlock[]>(() => buildBlocks(data), [data]);

  const [blockHeights, setBlockHeights] = useState<number[] | null>(null);
  const measureRef = useRef<HTMLDivElement | null>(null);

  // Track heights of header and footer so we can subtract them from the page height
  const [headerHeight, setHeaderHeight] = useState(0);
  const [footerHeight, setFooterHeight] = useState(0);
  const headerImage = useAuthenticatedImage(letterhead?.header_image);
  const footerImage = useAuthenticatedImage(letterhead?.footer_image);
  const headerRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);

  // The actual width available for text
  const contentWidth = A4_W - settings.marginX * 2 - settings.paddingX * 2;
  
  // The actual height available for text (only on the first/last pages)
  // We calculate this dynamically in the paginator to account for header/footer images.

  // Re-measure blocks whenever content width or block list changes
  useLayoutEffect(() => {
    const root = measureRef.current;
    if (!root) return;
    const children = Array.from(root.children) as HTMLElement[];
    setBlockHeights(children.map((c) => c.getBoundingClientRect().height + 1));
  }, [blocks, contentWidth]);

  // Re-measure header and footer when they change
  useLayoutEffect(() => {
    if (headerRef.current) setHeaderHeight(headerRef.current.offsetHeight);
    if (footerRef.current) setFooterHeight(footerRef.current.offsetHeight);
  }, [headerImage, footerImage]);

  const pages = useMemo(() => {
    if (!blockHeights) return null;
    return paginate(
      blocks,
      blockHeights,
      A4_H,
      settings.marginY,
      settings.paddingY,
      headerHeight,
      footerHeight
    );
  }, [blocks, blockHeights, settings, headerHeight, footerHeight]);

  return (
    <div className="flex flex-col items-center w-full gap-6">
      {/* ---- Off-screen measurement pass ---- */}
      <div
        ref={measureRef}
        aria-hidden
        style={{
          position: "fixed",
          top: -10000,
          left: -10000,
          width: contentWidth,
          fontFamily: SERIF,
          visibility: "hidden",
          pointerEvents: "none",
        }}
      >
        {blocks.map((b, i) => (
          <BlockView key={i} block={b} data={data} />
        ))}
      </div>

      {/* Hidden refs to measure header/footer heights */}
      <div style={{ position: "fixed", top: -10000, left: -10000, width: A4_W, visibility: "hidden" }}>
        <div ref={headerRef}><PageHeader letterhead={letterhead} imageUrl={headerImage} /></div>
        <div ref={footerRef}><PageFooter letterhead={letterhead} imageUrl={footerImage} /></div>
      </div>

      {/* ---- Real pages ---- */}
      {!pages && (
        <div
          className="bg-white border border-gray-200 rounded-lg shadow-md animate-pulse"
          style={{ width: A4_W, height: A4_H, maxWidth: "100%" }}
        />
      )}

      {pages?.map((pageBlocks, pageIdx) => {
        const isFirst = pageIdx === 0;
        const isLast = pageIdx === pages.length - 1;
        return (
          <div key={pageIdx} className="flex flex-col items-center">
            <div
              className="flex flex-col overflow-hidden bg-white border border-gray-200 rounded-lg shadow-md"
              style={{
                width: A4_W,
                height: A4_H,
                maxWidth: "100%",
                fontFamily: SERIF,
                // Apply outer margin here
                padding: `${settings.marginY}px ${settings.marginX}px`,
              }}
            >
              {isFirst && <PageHeader letterhead={letterhead} imageUrl={headerImage} />}

              {/* 
                The content column. 
                We subtract the header/footer heights from the available space 
                so the padding doesn't push text out of bounds.
              */}
              <div
                className="flex-1 min-h-0"
                style={{
                  padding: `${settings.paddingY}px ${settings.paddingX}px`,
                  overflow: "visible", // never clip the last line
                }}
              >
                {pageBlocks.map((b) => (
                  <BlockView key={b.key} block={b} data={data} />
                ))}
              </div>

              {isLast && <PageFooter letterhead={letterhead} imageUrl={footerImage} />}
            </div>
            <p className="mt-2 text-[10px] text-gray-400 tabular-nums">
              Page {pageIdx + 1} of {pages.length}
            </p>
          </div>
        );
      })}
    </div>
  );
}

// ---------------- Sub-renderers ----------------

function PageHeader({ letterhead, imageUrl }: { letterhead?: Letterhead | null; imageUrl: string | null }) {
  if (letterhead?.header_image) {
    if (!imageUrl) return <div className="w-full min-h-8 shrink-0" />;
    return (
      <img
        src={imageUrl}
        alt="Letterhead header"
        className="block w-full shrink-0"
      />
    );
  }
  return (
    <div className="w-full py-4 text-xs text-center text-gray-400 border-b-2 border-gray-200 border-dashed shrink-0">
      No letterhead header uploaded yet
    </div>
  );
}

function PageFooter({ letterhead, imageUrl }: { letterhead?: Letterhead | null; imageUrl: string | null }) {
  if (letterhead?.footer_image) {
    if (!imageUrl) return <div className="w-full min-h-8 shrink-0" />;
    return (
      <img
        src={imageUrl}
        alt="Letterhead footer"
        className="block w-full shrink-0"
      />
    );
  }
  return (
    <div className="w-full py-3 text-xs text-center text-gray-400 border-t-2 border-gray-200 border-dashed shrink-0">
      No footer uploaded yet
    </div>
  );
}

function BlockView({
  block,
  data,
}: {
  block: KeyedBlock;
  data: LetterCanvasData;
}) {
  const { letterStyle } = data;

  switch (block.kind) {
    case "date":
      return <p className="mb-6 text-sm text-right">{formatLetterDate(block.text)}</p>;
    case "address":
      return letterStyle === "ADDRESSED" ? (
        <div className="mb-4 text-sm whitespace-pre-line">{block.text}</div>
      ) : (
        <div className="mb-4 text-sm">
          <p className="font-semibold">Attention:</p>
          <div className="whitespace-pre-line">{block.text}</div>
        </div>
      );
    case "through":
      if (letterStyle !== "ADDRESSED") return null;
      return (
        <div className="mb-4 text-sm">
          <span className="italic">Thru:</span>
          <div className="whitespace-pre-line">{block.text}</div>
        </div>
      );
    case "salutation":
      if (letterStyle !== "ADDRESSED") return null;
      return <p className="mb-4 text-sm">{block.text}</p>;
    case "subject":
      return (
        <p className="mb-4 text-sm font-bold text-center uppercase">
          {block.text}
        </p>
      );
    case "paragraph":
      return (
        <div className="mb-3 text-sm leading-relaxed whitespace-pre-line last:mb-0">
          {block.text}
        </div>
      );
    case "closing":
      return <p className="mb-10 text-sm">{block.text}</p>;
    case "signature":
      if (!data.signatoryName && !data.signatoryTitle) return null;
      return (
        <div className="mb-6 text-sm">
          {data.signatoryName && <p className="font-bold">{data.signatoryName}</p>}
          {data.signatoryTitle && <p className="italic">{data.signatoryTitle}</p>}
        </div>
      );
    case "cc": {
      const ccLines = (data.cc || "")
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);
      if (ccLines.length === 0) return null;
      return (
        <div className="text-sm">
          <p className="mb-1 font-semibold">cc:</p>
          {ccLines.map((line) => (
            <p key={line} className="ml-4">{line}</p>
          ))}
        </div>
      );
    }
  }
}

// ---------------- Source → block list ----------------

function buildBlocks(d: LetterCanvasData): KeyedBlock[] {
  const out: KeyedBlock[] = [];
  let i = 0;
  const push = (b: Block) => out.push({ ...b, key: `b${i++}` });

  if (d.date) push({ kind: "date", text: d.date });
  if (d.letterStyle === "ADDRESSED") {
    if (d.recipientAddress) push({ kind: "address", text: d.recipientAddress });
    if (d.through) push({ kind: "through", text: d.through });
    if (d.salutation) push({ kind: "salutation", text: d.salutation });
  } else if (d.recipientAddress) {
    push({ kind: "address", text: d.recipientAddress });
  }
  if (d.subject) push({ kind: "subject", text: d.subject });
  if (d.body) {
    const paragraphs = d.body.split(/\n{2,}/);
    for (const p of paragraphs) {
      const trimmed = p.replace(/^\s+|\s+$/g, "");
      if (trimmed) push({ kind: "paragraph", text: trimmed });
    }
  }
  if (d.closingPhrase) push({ kind: "closing", text: d.closingPhrase });
  if (d.signatoryName || d.signatoryTitle) push({ kind: "signature" });
  if (d.cc) push({ kind: "cc" });

  return out;
}

// ---------------- Greedy pagination ----------------

function paginate(
  blocks: KeyedBlock[],
  heights: number[],
  pageHeight: number,
  marginY: number,
  paddingY: number,
  headerHeight: number,
  footerHeight: number
): KeyedBlock[][] {
  const pages: KeyedBlock[][] = [];
  let current: KeyedBlock[] = [];
  let used = 0;
  let currentIsFirst = true;
  let currentIsLast = false; // We don't know if it's the last page until the end

  // Helper to calculate available height for a specific page
  const getAvailableHeight = (isFirst: boolean, isLast: boolean) => {
    let h = pageHeight - marginY * 2 - paddingY * 2;
    if (isFirst) h -= headerHeight;
    if (isLast) h -= footerHeight;
    return h - BOTTOM_SAFETY;
  };

  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    const h = heights[i] ?? 0;
    
    // Assume this current block MIGHT be the last block
    const isPotentiallyLast = i === blocks.length - 1;
    const available = getAvailableHeight(currentIsFirst, isPotentiallyLast);

    if (current.length > 0 && used + h > available) {
      // Break page. Check if the page we just finished is the last one
      // (It's only the "last" page if we've reached the end, but if we break, it's NOT the last page)
      pages.push(current);
      current = [];
      used = 0;
      currentIsFirst = false;
    }

    current.push(b);
    used += h;
  }

  if (current.length) pages.push(current);
  return pages;
}