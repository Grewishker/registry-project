import type { Letterhead, LetterStyle } from '../types';
import { formatLetterDate } from '../utils/date';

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

interface LetterCanvasPreviewProps {
  letterhead?: Letterhead | null;
  data: LetterCanvasData;
}

/**
 * A styled div standing in for the printed page — not an actual <canvas>
 * element. This keeps it editable/inspectable/accessible and needs no
 * extra libraries; true print/PDF export (pixel-identical paper output)
 * is a separate, natural next step if wanted, not attempted here.
 */
export default function LetterCanvasPreview({ letterhead, data }: LetterCanvasPreviewProps) {
  const {
    letterStyle, date, through, recipientAddress, salutation,
    subject, body, closingPhrase, signatoryName, signatoryTitle, cc,
  } = data;

  const ccLines = (cc || '').split('\n').map((l) => l.trim()).filter(Boolean);

  return (
    <div className="bg-white shadow-md border border-gray-200 rounded-lg overflow-hidden mx-auto w-full" style={{ maxWidth: 720 }}>
      <div className="flex flex-col" style={{ minHeight: 960 }}>
        {/* Header */}
        {letterhead?.header_image ? (
          <img src={letterhead.header_image} alt="Letterhead header" className="w-full block" />
        ) : (
          <div className="w-full py-6 text-center text-xs text-gray-400 border-b-2 border-dashed border-gray-200">
            No letterhead header uploaded yet — use "Manage Letterhead" above
          </div>
        )}

        {/* Letter body */}
        <div className="flex-1 px-8 sm:px-12 py-8" style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}>
          <p className="text-right text-sm mb-6">{formatLetterDate(date)}</p>

          {letterStyle === 'ADDRESSED' ? (
            <>
              {recipientAddress && (
                <div className="text-sm mb-4 whitespace-pre-line">{recipientAddress}</div>
              )}
              {through && (
                <div className="text-sm mb-4">
                  <span className="italic">Thru:</span>
                  <div className="whitespace-pre-line">{through}</div>
                </div>
              )}
              {salutation && <p className="text-sm mb-4">{salutation}</p>}
            </>
          ) : (
            recipientAddress && (
              <div className="text-sm mb-4">
                <p className="font-semibold">Attention:</p>
                <div className="whitespace-pre-line">{recipientAddress}</div>
              </div>
            )
          )}

          {subject && (
            <p className="text-center font-bold uppercase text-sm mb-4">{subject}</p>
          )}

          {body && <div className="text-sm whitespace-pre-line leading-relaxed mb-8">{body}</div>}

          {closingPhrase && <p className="text-sm mb-10">{closingPhrase}</p>}

          {(signatoryName || signatoryTitle) && (
            <div className="text-sm mb-6">
              {signatoryName && <p className="font-bold">{signatoryName}</p>}
              {signatoryTitle && <p className="italic">{signatoryTitle}</p>}
            </div>
          )}

          {ccLines.length > 0 && (
            <div className="text-sm">
              <p className="font-semibold mb-1">cc:</p>
              {ccLines.map((line) => <p key={line} className="ml-4">{line}</p>)}
            </div>
          )}
        </div>

        {/* Footer */}
        {letterhead?.footer_image ? (
          <img src={letterhead.footer_image} alt="Letterhead footer" className="w-full block mt-auto" />
        ) : (
          <div className="w-full py-3 text-center text-xs text-gray-400 border-t-2 border-dashed border-gray-200 mt-auto">
            No footer uploaded yet
          </div>
        )}
      </div>
    </div>
  );
}
