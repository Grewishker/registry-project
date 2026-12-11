import { useEffect, useMemo, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  FaFilePdf,
  FaFileImage,
  FaDownload,
  FaCloudUploadAlt,
  FaPaperclip,
  FaStamp,
  FaPenNib,
  FaArrowRight,
  FaChevronLeft,
  FaEnvelopeOpenText,
  FaRegClock,
  FaUserTie,
  FaCalendarAlt,
  FaInbox,
  FaPaperPlane,
  FaThumbtack,
  FaCheck,
  FaRegFileAlt,
  FaTimes,
  FaChevronDown,
  FaExternalLinkAlt,
  FaSearchPlus,
  FaSearchMinus,
  FaEdit,
} from "react-icons/fa";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";

import { api } from "../api/axios";
import { uploadCorrespondenceAttachment } from "../api/attachments";
import {
  StatusBadge,
  PriorityBadge,
  OverdueBadge,
} from "../components/StatusBadge";
import { SelectField } from "../components/SelectField";
import TextAreaField from "../components/TextAreaField";
import { PrimaryButton, OutlineButton } from "../components/Buttons";
import LetterCanvasPreview from "../components/LetterCanvasPreview";
import type { Correspondence, Letterhead, User } from "../types";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

const STATUS_OPTIONS = [
  { value: "PENDING", label: "Pending" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "ACTIONED", label: "Actioned" },
  { value: "FILED", label: "Filed" },
  { value: "ARCHIVED", label: "Archived" },
];

const WORKFLOW_STEPS = [
  "PENDING",
  "IN_PROGRESS",
  "ACTIONED",
  "FILED",
  "ARCHIVED",
];

const STEP_LABELS: Record<string, string> = {
  PENDING: "Pending",
  IN_PROGRESS: "In Progress",
  ACTIONED: "Actioned",
  FILED: "Filed",
  ARCHIVED: "Archived",
};

export default function CorrespondenceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [correspondence, setCorrespondence] = useState<Correspondence | null>(
    null,
  );
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [letterhead, setLetterhead] = useState<Letterhead | null>(null);
  const [minuteNoteOpen, setMinuteNoteOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  // Which attachment is currently shown in the preview
  const [selectedAttachmentId, setSelectedAttachmentId] = useState<
    number | null
  >(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [attachmentLoading, setAttachmentLoading] = useState(false);

  const [newStatus, setNewStatus] = useState("");
  const [comment, setComment] = useState("");
  const [reassignTo, setReassignTo] = useState("");
  const [changingStatus, setChangingStatus] = useState(false);

  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // PDF viewer state
  const [numPages, setNumPages] = useState<number>(0);
  const [pdfScale, setPdfScale] = useState(1);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const [printSettings, setPrintSettings] = useState({
    marginX: 48,
    marginY: 48,
    paddingX: 24,
    paddingY: 24,
  });

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/correspondence/correspondence/${id}/`);
      setCorrespondence(data);
      setNewStatus(data.status);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);
  useEffect(() => {
    api
      .get("/auth/users/")
      .then((res) => setUsers(res.data.results ?? res.data));
  }, []);

  useEffect(() => {
    if (correspondence?.direction === "OUTGOING") {
      api
        .get(`/filing/file-records/${correspondence.file_record}/`)
        .then((res) =>
          api.get("/templates/letterheads/mine/", {
            params: { department: res.data.department },
          }),
        )
        .then((res) => setLetterhead(res.data))
        .catch(() => setLetterhead(null));
    }
  }, [correspondence?.id]);

  // Compute which attachment should be shown:
  // 1. explicit user selection (if still valid)
  // 2. the primary attachment
  // 3. the first attachment
  const selectedAttachment = useMemo(() => {
    if (!correspondence?.attachments?.length) return undefined;
    if (selectedAttachmentId != null) {
      const found = correspondence.attachments.find(
        (a) => a.id === selectedAttachmentId,
      );
      if (found) return found;
    }
    return (
      correspondence.attachments.find((a) => a.is_primary) ||
      correspondence.attachments[0]
    );
  }, [correspondence, selectedAttachmentId]);

  useEffect(() => {
    let active = true;
    let objectUrl = "";
    setPreviewUrl("");
    setPdfError(null);

    if (!selectedAttachment) {
      setAttachmentLoading(false);
      return () => {
        active = false;
      };
    }

    setAttachmentLoading(true);
    api
      .get(selectedAttachment.file, { responseType: "blob" })
      .then(({ data }) => {
        if (active) {
          objectUrl = URL.createObjectURL(data);
          setPreviewUrl(objectUrl);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setPdfError(
            error instanceof Error ? error.message : "Could not load attachment.",
          );
        }
      })
      .finally(() => {
        if (active) setAttachmentLoading(false);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [selectedAttachment?.id, selectedAttachment?.file]);

  const downloadAttachment = async (fileUrl: string, filename: string) => {
    try {
      const { data } = await api.get(fileUrl, { responseType: "blob" });
      const objectUrl = URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = filename || "attachment";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch {
      toast.error("Unable to download attachment.");
    }
  };

  // Reset selection whenever correspondence changes
  useEffect(() => {
    setSelectedAttachmentId(null);
  }, [correspondence?.id]);

  // Reset PDF state whenever the displayed file changes
  useEffect(() => {
    setNumPages(0);
    setPdfScale(1);
    setPdfError(null);
  }, [selectedAttachment?.id]);

  const submitStatusChange = async () => {
    if (!comment.trim()) {
      toast.error(
        "A comment is required — this becomes part of the permanent minute sheet.",
      );
      return;
    }
    setChangingStatus(true);
    try {
      await api.post(`/correspondence/correspondence/${id}/change_status/`, {
        new_status: newStatus,
        comment,
        assigned_to: reassignTo || undefined,
      });
      toast.success("Status updated.");
      setComment("");
      setReassignTo("");
      setMinuteNoteOpen(false);
      load();
    } catch {
      toast.error("Could not update status.");
    } finally {
      setChangingStatus(false);
    }
  };

  const uploadAttachment = async () => {
    if (!uploadFile) return;
    setUploading(true);
    try {
      await uploadCorrespondenceAttachment(String(id), uploadFile);
      toast.success("Attachment uploaded.");
      setUploadFile(null);
      load();
    } catch {
      toast.error("Could not upload the attachment.");
    } finally {
      setUploading(false);
    }
  };

  if (loading || !correspondence) {
    return (
      <div className="h-[calc(100vh-4rem)] flex gap-5 p-4 sm:p-6">
        <div className="flex-1 rounded-2xl bg-stone-100 animate-pulse" />
        <div className="hidden w-96 lg:block rounded-2xl bg-stone-100 animate-pulse" />
      </div>
    );
  }

  const isIncoming = correspondence.direction === "INCOMING";
  const currentStepIdx = WORKFLOW_STEPS.indexOf(correspondence.status);

  const fileType = selectedAttachment?.file_type?.toUpperCase();
  const isPdf = fileType === "PDF";
  const isImage =
    fileType === "IMAGE" ||
    fileType === "JPG" ||
    fileType === "JPEG" ||
    fileType === "PNG" ||
    fileType === "TIF" ||
    fileType === "TIFF";
  const canInline = isPdf || isImage;

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col overflow-hidden">
      {/* ===== TOP BAR ===== */}
      <header className="bg-white border-b border-gray-200 shrink-0">
        <div className="px-4 py-3 sm:px-6">
          <div className="flex items-center gap-4">
            <Link
              to={`/files/${correspondence.file_record}`}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-gray-500 hover:text-[#2B2B8F] hover:bg-gray-100 transition-colors shrink-0"
              title={`Back to ${correspondence.file_number}`}
            >
              <FaChevronLeft className="text-xs" />
            </Link>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-0.5">
                {isIncoming ? (
                  <FaInbox className="text-[#2B2B8F] text-[11px]" />
                ) : (
                  <FaPaperPlane className="text-[#2B2B8F] text-[11px]" />
                )}
                <span className="text-[9px] font-semibold uppercase tracking-[0.2em] text-[#2B2B8F]">
                  {isIncoming ? "Incoming" : "Outgoing"}
                </span>
                <span className="text-[9px] text-gray-300">·</span>
                <span className="text-[10px] font-mono text-gray-500">
                  {correspondence.reference_number}
                </span>
                <span className="text-[9px] text-gray-300 hidden sm:inline">
                  ·
                </span>
                <Link
                  to={`/files/${correspondence.file_record}`}
                  className="hidden sm:inline text-[10px] text-gray-500 hover:text-[#2B2B8F] transition-colors"
                >
                  {correspondence.file_number}
                </Link>
              </div>
              <h1 className="text-sm font-bold leading-tight text-gray-900 truncate sm:text-base">
                {correspondence.subject}
              </h1>
            </div>

            <div className="items-center hidden gap-2 md:flex shrink-0">
              {!isIncoming &&
                ["PENDING", "IN_PROGRESS"].includes(correspondence.status) && (
                  <OutlineButton
                    icon={FaEdit}
                    size="sm"
                    onClick={() =>
                      navigate(`/correspondence/${correspondence.id}/edit`)
                    }
                  >
                    Edit letter
                  </OutlineButton>
                )}
              <PriorityBadge priority={correspondence.priority} />
              <StatusBadge status={correspondence.status} />
              {correspondence.is_overdue && <OverdueBadge />}
            </div>
          </div>
        </div>
      </header>

      {/* ===== MAIN WORKSPACE ===== */}
      <div className="flex flex-col flex-1 overflow-hidden lg:flex-row">
        {/* ============ LEFT: LETTER PREVIEW ============ */}
        <main className="flex flex-col flex-1 min-h-0 border-r border-gray-200 bg-gray-100/50">
          {/* Preview toolbar */}
          <div className="shrink-0 flex items-center justify-between px-4 sm:px-5 py-2.5 bg-white border-b border-gray-200">
            <div className="flex items-center min-w-0 gap-2">
              <FaRegFileAlt className="text-xs text-gray-400 shrink-0" />
              <span className="text-xs font-semibold text-gray-700">
                Letter Preview
              </span>
              {selectedAttachment && (
                <>
                  <span className="text-[10px] text-gray-300">·</span>
                  <span className="text-[10px] text-gray-400 truncate max-w-[20rem]">
                    {selectedAttachment.original_filename}
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {isPdf && numPages > 0 && (
                <div className="hidden sm:flex items-center gap-0.5 mr-1 border-r border-gray-200 pr-2">
                  <button
                    onClick={() =>
                      setPdfScale((s) => Math.max(0.5, +(s - 0.1).toFixed(2)))
                    }
                    className="p-1.5 rounded-md text-gray-500 hover:text-[#2B2B8F] hover:bg-gray-100 transition-colors"
                    aria-label="Zoom out"
                    disabled={pdfScale <= 0.5}
                  >
                    <FaSearchMinus className="text-[10px]" />
                  </button>
                  <span className="text-[10px] text-gray-500 font-medium w-9 text-center tabular-nums">
                    {Math.round(pdfScale * 100)}%
                  </span>
                  <button
                    onClick={() =>
                      setPdfScale((s) => Math.min(2.5, +(s + 0.1).toFixed(2)))
                    }
                    className="p-1.5 rounded-md text-gray-500 hover:text-[#2B2B8F] hover:bg-gray-100 transition-colors"
                    aria-label="Zoom in"
                    disabled={pdfScale >= 2.5}
                  >
                    <FaSearchPlus className="text-[10px]" />
                  </button>
                </div>
              )}

              {selectedAttachment && (
                <>
                  <a
                    href={previewUrl || undefined}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(event) => {
                      if (!previewUrl) event.preventDefault();
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2B2B8F] hover:bg-[#2B2B8F]/8 px-2.5 py-1.5 rounded-lg transition-colors"
                  >
                    <FaExternalLinkAlt className="text-[10px]" />
                    <span className="hidden sm:inline">Open in tab</span>
                  </a>
                  <a
                    href={previewUrl || undefined}
                    download
                    onClick={(event) => {
                      event.preventDefault();
                      if (selectedAttachment) {
                        void downloadAttachment(
                          selectedAttachment.file,
                          selectedAttachment.original_filename,
                        );
                      }
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100 px-2.5 py-1.5 rounded-lg transition-colors"
                  >
                    <FaDownload className="text-[10px]" />
                    <span className="hidden sm:inline">Download</span>
                  </a>
                </>
              )}
            </div>
          </div>

          {/* Preview viewport */}
          <div className="flex-1 min-h-0 overflow-auto bg-gradient-to-b from-gray-100 to-gray-200/60">
            {selectedAttachment && canInline ? (
              isPdf ? (
                <div className="flex flex-col items-center min-h-full p-4 sm:p-8">
                  {pdfError ? (
                    <div className="flex flex-col items-center gap-3 p-10 text-center">
                      <FaFilePdf className="text-4xl text-red-500" />
                      <p className="text-sm font-medium text-gray-700">
                        Could not load PDF
                      </p>
                      <p className="max-w-sm text-xs text-gray-500">
                        {pdfError}
                      </p>
                      {previewUrl && (
                        <a
                          href={previewUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 text-sm font-medium text-white bg-[#2B2B8F] hover:bg-[#2B2B8F]/90 px-4 py-2 rounded-lg transition-colors mt-1"
                        >
                          <FaExternalLinkAlt className="text-[10px]" />
                          Open in new tab
                        </a>
                      )}
                    </div>
                  ) : attachmentLoading ? (
                    <div className="flex flex-col items-center gap-3 py-16">
                      <div className="w-8 h-8 border-2 border-[#2B2B8F]/25 border-t-[#2B2B8F] rounded-full animate-spin" />
                      <p className="text-xs text-gray-500">Loading attachment…</p>
                    </div>
                  ) : previewUrl ? (
                    <Document
                      key={selectedAttachment.id}
                      file={previewUrl}
                      onLoadSuccess={({ numPages }) => {
                        setNumPages(numPages);
                        setPdfError(null);
                      }}
                      onLoadError={(err) =>
                        setPdfError(
                          err?.message ||
                            "The document could not be loaded. It may be missing or blocked by CORS.",
                        )
                      }
                      loading={
                        <div className="flex flex-col items-center gap-3 py-16">
                          <div className="w-8 h-8 border-2 border-[#2B2B8F]/25 border-t-[#2B2B8F] rounded-full animate-spin" />
                          <p className="text-xs text-gray-500">Loading PDF…</p>
                        </div>
                      }
                      className="flex flex-col items-center gap-3"
                    >
                      {Array.from({ length: numPages }, (_, i) => (
                        <div
                          key={i}
                          className="rounded-sm bg-white border border-gray-200 shadow-[0_2px_4px_rgba(0,0,0,0.04),0_12px_32px_-12px_rgba(0,0,0,0.2)] overflow-hidden"
                        >
                          <Page
                            pageNumber={i + 1}
                            scale={pdfScale}
                            className="block"
                            renderAnnotationLayer={false}
                            renderTextLayer={false}
                          />
                        </div>
                      ))}
                    </Document>
                  ) : null}
                </div>
              ) : (
                <div className="flex items-start justify-center min-h-full p-4 sm:p-8">
                  <div className="relative w-full max-w-3xl rounded-sm bg-white border border-gray-200 shadow-[0_2px_4px_rgba(0,0,0,0.04),0_12px_32px_-12px_rgba(0,0,0,0.2)] overflow-hidden">
                    {attachmentLoading ? (
                      <div className="flex flex-col items-center gap-3 py-16">
                        <div className="w-8 h-8 border-2 border-[#2B2B8F]/25 border-t-[#2B2B8F] rounded-full animate-spin" />
                        <p className="text-xs text-gray-500">Loading attachment…</p>
                      </div>
                    ) : pdfError ? (
                      <p className="p-10 text-sm text-center text-gray-500">
                        {pdfError}
                      </p>
                    ) : (
                      <img
                        key={selectedAttachment.id}
                        src={previewUrl}
                        alt={selectedAttachment.original_filename}
                        className="block w-full h-auto"
                        onError={() =>
                          setPdfError("The image preview could not be loaded.")
                        }
                      />
                    )}
                  </div>
                </div>
              )
            ) : selectedAttachment ? (
              <div className="flex flex-col items-center justify-center min-h-full p-8 text-center">
                <div className="flex items-center justify-center w-20 h-20 mb-4 bg-white border border-gray-200 shadow-sm rounded-2xl">
                  {isPdf ? (
                    <FaFilePdf className="text-3xl text-red-500" />
                  ) : (
                    <FaFileImage className="text-3xl text-sky-500" />
                  )}
                </div>
                <p className="font-medium text-gray-800">
                  {selectedAttachment.original_filename}
                </p>
                <p className="mt-1 mb-4 text-xs text-gray-400">
                  This file type can't be previewed inline.
                </p>
                {attachmentLoading ? (
                  <p className="text-xs text-gray-500">Loading attachment…</p>
                ) : pdfError ? (
                  <p className="text-xs text-red-600">{pdfError}</p>
                ) : (
                  <a
                    href={previewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 text-sm font-medium text-white bg-[#2B2B8F] hover:bg-[#2B2B8F]/90 px-4 py-2 rounded-lg transition-colors"
                  >
                    <FaExternalLinkAlt className="text-[10px]" />
                    Open file
                  </a>
                )}
              </div>
            ) : correspondence.direction === "OUTGOING" ? (
              <div className="flex flex-col items-center min-h-full p-4 sm:p-8">
                <p className="max-w-sm mb-3 text-xs text-center text-gray-400">
                  No signed scan uploaded yet — here's how the letter will
                  print. Attach the signed copy from the panel once it's ready.
                </p>
                <div className="w-full max-w-lg px-2 py-1 mb-2">
  <div className="flex items-center gap-1 mb-1">
    <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide">Print</span>
  </div>
  <div className="flex items-start gap-3">
    <div className="flex items-center gap-1">
      <span className="text-[10px] text-gray-600 w-16 truncate">Margin X</span>
      <input
        type="range" min="0" max="100"
        value={printSettings.marginX}
        onChange={(e) => setPrintSettings(s => ({...s, marginX: Number(e.target.value)}))}
        className="w-20 h-1 accent-blue-600"
      />
    </div>
    <div className="flex items-center gap-1">
      <span className="text-[10px] text-gray-600 w-16 truncate">Margin Y</span>
      <input
        type="range" min="0" max="100"
        value={printSettings.marginY}
        onChange={(e) => setPrintSettings(s => ({...s, marginY: Number(e.target.value)}))}
        className="w-20 h-1 accent-blue-600"
      />
    </div>
    <div className="w-px h-5 bg-gray-300" />
    <div className="flex items-center gap-1">
      <span className="text-[10px] text-gray-600 w-16 truncate">Padding X</span>
      <input
        type="range" min="0" max="50"
        value={printSettings.paddingX}
        onChange={(e) => setPrintSettings(s => ({...s, paddingX: Number(e.target.value)}))}
        className="w-20 h-1 accent-blue-600"
      />
    </div>
    <div className="flex items-center gap-1">
      <span className="text-[10px] text-gray-600 w-16 truncate">Padding Y</span>
      <input
        type="range" min="0" max="50"
        value={printSettings.paddingY}
        onChange={(e) => setPrintSettings(s => ({...s, paddingY: Number(e.target.value)}))}
        className="w-20 h-1 accent-blue-600"
      />
    </div>
  </div>
</div>
                <LetterCanvasPreview
                  letterhead={letterhead}
                  settings={printSettings}
                  data={{
                    letterStyle: correspondence.letter_style,
                    date:
                      correspondence.date_on_letter ||
                      correspondence.created_at.slice(0, 10),
                    through: correspondence.through,
                    recipientAddress: correspondence.recipient_address,
                    salutation: correspondence.salutation,
                    subject: correspondence.subject,
                    body: correspondence.description,
                    closingPhrase: correspondence.closing_phrase,
                    signatoryName: correspondence.signatory,
                    signatoryTitle: correspondence.signatory_title,
                    cc: correspondence.cc,
                  }}
                />
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center min-h-full p-8 text-center">
                <div className="flex items-center justify-center w-16 h-16 mb-4 bg-white border border-gray-200 shadow-sm rounded-2xl">
                  <FaRegFileAlt className="text-2xl text-gray-300" />
                </div>
                <p className="font-medium text-gray-600">
                  No scanned letter attached
                </p>
                <p className="max-w-xs mt-1 text-xs text-gray-400">
                  Upload a scan in the panel to view the original document here.
                </p>
              </div>
            )}
          </div>
        </main>

        {/* ============ RIGHT: SIDEBAR ============ */}
        <aside className="w-full lg:w-[400px] xl:w-[440px] shrink-0 flex flex-col min-h-0 bg-white overflow-y-auto">
          {/* Workflow progress */}
          <div className="px-5 py-4 border-b border-gray-100">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-400">
                Workflow
              </p>
              <p className="text-[10px] text-gray-400">
                {currentStepIdx + 1} / {WORKFLOW_STEPS.length}
              </p>
            </div>

            <div className="flex items-center gap-1">
              {WORKFLOW_STEPS.map((step, idx) => {
                const done = idx < currentStepIdx;
                const current = idx === currentStepIdx;
                return (
                  <div key={step} className="flex items-center flex-1 gap-1">
                    <div className="flex flex-col items-center flex-1 min-w-0">
                      <div className="flex items-center w-full">
                        {idx > 0 && (
                          <div
                            className={`flex-1 h-0.5 ${done || current ? "bg-[#2B2B8F]" : "bg-gray-200"}`}
                          />
                        )}
                        <div
                          className={[
                            "w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold shrink-0 border-2 transition-all",
                            done
                              ? "bg-[#2B2B8F] border-[#2B2B8F] text-white"
                              : current
                                ? "bg-white border-[#2B2B8F] text-[#2B2B8F] ring-4 ring-[#2B2B8F]/10"
                                : "bg-white border-gray-200 text-gray-400",
                          ].join(" ")}
                        >
                          {done ? (
                            <FaCheck className="text-[8px]" />
                          ) : (
                            <span>{idx + 1}</span>
                          )}
                        </div>
                        {idx < WORKFLOW_STEPS.length - 1 && (
                          <div
                            className={`flex-1 h-0.5 ${done ? "bg-[#2B2B8F]" : "bg-gray-200"}`}
                          />
                        )}
                      </div>
                      <span
                        className={[
                          "mt-1.5 text-[9px] font-medium text-center truncate w-full",
                          current
                            ? "text-[#2B2B8F]"
                            : done
                              ? "text-gray-600"
                              : "text-gray-400",
                        ].join(" ")}
                      >
                        {STEP_LABELS[step]}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Details */}
          <div className="px-5 py-4 border-b border-gray-100">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-400 mb-3">
              Details
            </p>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3.5">
              <div className="min-w-0">
                <p className="text-[9px] uppercase tracking-widest text-gray-400 font-semibold mb-0.5">
                  {isIncoming ? "From" : "To"}
                </p>
                <p className="text-xs font-medium text-gray-800 truncate">
                  {isIncoming
                    ? correspondence.sender_name
                    : correspondence.recipient_name}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-[9px] uppercase tracking-widest text-gray-400 font-semibold mb-0.5">
                  Due Date
                </p>
                <p className="flex items-center gap-1 text-xs font-medium text-gray-800 truncate">
                  <FaRegClock className="text-gray-400 text-[9px] shrink-0" />
                  <span className="truncate">
                    {correspondence.due_date || "—"}
                  </span>
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-[9px] uppercase tracking-widest text-gray-400 font-semibold mb-0.5">
                  Direction
                </p>
                <p className="flex items-center gap-1 text-xs font-medium text-gray-800 truncate">
                  <FaEnvelopeOpenText className="text-gray-400 text-[9px] shrink-0" />
                  <span className="truncate">{correspondence.direction}</span>
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-[9px] uppercase tracking-widest text-gray-400 font-semibold mb-0.5">
                  Assigned To
                </p>
                <p className="flex items-center gap-1 text-xs font-medium text-gray-800 truncate">
                  <FaUserTie className="text-gray-400 text-[9px] shrink-0" />
                  <span className="truncate">
                    {correspondence.assigned_to_name || "Unassigned"}
                  </span>
                </p>
              </div>
            </div>
          </div>

          {/* Attachments */}
          <div className="px-5 py-4 border-b border-gray-100">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-400 flex items-center gap-1.5">
                <FaPaperclip className="text-gray-400 text-[10px]" />
                Attachments
                <span className="text-gray-300">·</span>
                <span className="text-gray-600">
                  {correspondence.attachments.length}
                </span>
              </p>
            </div>

            {correspondence.attachments.length === 0 ? (
              <div className="px-3 py-5 text-center border border-gray-200 border-dashed rounded-lg bg-gray-50/50">
                <FaPaperclip className="mx-auto mb-1 text-lg text-gray-300" />
                <p className="text-[10px] text-gray-400">
                  No scans attached yet.
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                {correspondence.attachments.map((a) => {
                  const isActive = selectedAttachment?.id === a.id;
                  return (
                    <div
                      key={a.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedAttachmentId(a.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedAttachmentId(a.id);
                        }
                      }}
                      className={[
                        "group flex items-center justify-between gap-2 px-3 py-2 rounded-lg border transition-all cursor-pointer",
                        isActive
                          ? "border-[#2B2B8F] bg-[#2B2B8F]/5 ring-1 ring-[#2B2B8F]/20"
                          : "border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm",
                      ].join(" ")}
                      aria-pressed={isActive}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={[
                            "flex items-center justify-center w-7 h-7 rounded-md shrink-0 border",
                            isActive
                              ? "bg-white border-[#2B2B8F]/30"
                              : "bg-gray-50 border-gray-200",
                          ].join(" ")}
                        >
                          {a.file_type === "PDF" ? (
                            <FaFilePdf className="text-red-500 text-[11px]" />
                          ) : (
                            <FaFileImage className="text-sky-500 text-[11px]" />
                          )}
                        </span>
                        <span className="min-w-0 text-left">
                          <span
                            className={[
                              "block text-xs font-medium truncate",
                              isActive ? "text-[#2B2B8F]" : "text-gray-800",
                            ].join(" ")}
                          >
                            {a.original_filename}
                          </span>
                          <span className="flex items-center gap-1.5 text-[9px] text-gray-400">
                            <span>v{a.version_number}</span>
                            {a.is_primary && (
                              <span className="rounded bg-[#2B2B8F]/10 text-[#2B2B8F] px-1 py-0.5 font-semibold uppercase tracking-wide">
                                Primary
                              </span>
                            )}
                            {isActive && (
                              <span className="text-[9px] font-semibold uppercase tracking-wider text-[#2B2B8F]">
                                · Viewing
                              </span>
                            )}
                          </span>
                        </span>
                      </span>

                      {/* Download — stop propagation so clicking it doesn't also swap the preview */}
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          void downloadAttachment(a.file, a.original_filename);
                        }}
                        className="shrink-0 p-1.5 rounded-md text-gray-300 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                        title="Download"
                        aria-label={`Download ${a.original_filename}`}
                      >
                        <FaDownload className="text-xs" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="pt-3 mt-3 border-t border-gray-100">
              <label className="flex items-center gap-2 text-xs text-[#2B2B8F] cursor-pointer hover:underline">
                <FaCloudUploadAlt className="shrink-0" />
                <span className="truncate">
                  {uploadFile ? uploadFile.name : "Attach a scan"}
                </span>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.tif,.tiff"
                  className="hidden"
                  onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                />
              </label>
              {uploadFile && (
                <OutlineButton
                  size="sm"
                  onClick={uploadAttachment}
                  loading={uploading}
                  className="mt-2"
                >
                  Upload
                </OutlineButton>
              )}
            </div>
          </div>

          {/* Notes */}
          {correspondence.description && (
            <div className="px-5 py-4 border-b border-gray-100">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-400 mb-2">
                Notes
              </p>
              <p className="text-xs leading-6 text-gray-700 whitespace-pre-wrap">
                {correspondence.description}
              </p>
            </div>
          )}

          {/* Minute Sheet history */}
          <div className="px-5 py-4">
            <button
              onClick={() => setHistoryOpen((v) => !v)}
              className="flex items-center justify-between w-full mb-3"
            >
              <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-400 flex items-center gap-1.5">
                <FaStamp className="text-gray-400 text-[10px]" />
                Minute Sheet
                <span className="text-gray-300">·</span>
                <span className="text-gray-600">
                  {correspondence.status_history.length}
                </span>
              </p>
              <FaChevronDown
                className={[
                  "text-gray-400 text-[10px] transition-transform duration-200",
                  historyOpen ? "rotate-180" : "",
                ].join(" ")}
              />
            </button>

            <div
              className={[
                "overflow-hidden transition-[max-height,opacity] duration-300 ease-out",
                historyOpen ? "max-h-[600px] opacity-100" : "max-h-0 opacity-0",
              ].join(" ")}
            >
              {correspondence.status_history.length === 0 ? (
                <div className="py-5 text-center">
                  <FaStamp className="text-2xl text-gray-200 mx-auto mb-1.5" />
                  <p className="text-xs font-medium text-gray-500">
                    No minutes yet
                  </p>
                  <p className="text-[10px] text-gray-400 mt-0.5">
                    Use the pinned note to record one.
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {correspondence.status_history.map((h, idx) => (
                    <div key={h.id} className="relative flex gap-3">
                      <div className="relative flex flex-col items-center pt-1 shrink-0">
                        <span
                          className={[
                            "w-2 h-2 rounded-full ring-2",
                            idx === 0
                              ? "bg-[#2B2B8F] ring-[#2B2B8F]/15"
                              : "bg-gray-300 ring-gray-100",
                          ].join(" ")}
                        />
                        {idx < correspondence.status_history.length - 1 && (
                          <span className="absolute w-px h-full bg-gray-200 top-3" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0 pb-1">
                        <div className="flex items-center gap-1.5 text-[10px] flex-wrap">
                          {h.previous_status && (
                            <>
                              <StatusBadge status={h.previous_status} />
                              <FaArrowRight className="text-[7px] text-gray-400" />
                            </>
                          )}
                          <StatusBadge status={h.new_status} />
                        </div>
                        <p className="mt-1.5 text-[11px] text-gray-700 whitespace-pre-wrap leading-5">
                          {h.comment}
                        </p>
                        <p className="mt-1 text-[9px] text-gray-400 flex items-center gap-1.5 flex-wrap">
                          <FaUserTie className="text-[8px]" />
                          <span className="font-medium text-gray-500">
                            {h.changed_by_name || "System"}
                          </span>
                          <span>·</span>
                          <span>{new Date(h.created_at).toLocaleString()}</span>
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* ============ PINNED STICKY NOTE ============ */}
        <div className="fixed bottom-6 right-4 sm:bottom-8 sm:right-8 z-40 lg:absolute lg:bottom-6 lg:right-[420px] xl:right-[460px]">
          {!minuteNoteOpen && (
            <button
              onClick={() => setMinuteNoteOpen(true)}
              className="group relative flex items-center gap-2 rounded-lg bg-amber-100 border border-amber-300 pl-3 pr-3.5 py-2.5 shadow-[0_6px_20px_-6px_rgba(180,140,80,0.6)] hover:shadow-[0_10px_28px_-8px_rgba(180,140,80,0.7)] transition-all hover:-translate-y-1 rotate-[-2deg]"
            >
              <FaThumbtack className="text-sm text-red-500 drop-shadow-sm" />
              <div className="text-left">
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                  Minute Sheet
                </p>
                <p className="text-[10px] text-amber-700">
                  {correspondence.status_history.length}{" "}
                  {correspondence.status_history.length === 1
                    ? "entry"
                    : "entries"}
                </p>
              </div>
            </button>
          )}

          {minuteNoteOpen && (
            <div className="w-[calc(100vw-2rem)] sm:w-[22rem] max-w-sm rotate-[-1deg] origin-bottom-right">
              <div className="relative rounded-lg bg-amber-100 border border-amber-300 shadow-[0_20px_40px_-12px_rgba(120,80,20,0.5)]">
                <div className="absolute z-10 -translate-x-1/2 -top-2 left-1/2">
                  <div className="w-4 h-4 rounded-full bg-red-500 shadow-[0_2px_4px_rgba(0,0,0,0.3),inset_0_-2px_2px_rgba(0,0,0,0.2),inset_0_2px_2px_rgba(255,255,255,0.4)]" />
                </div>

                <div className="flex items-center justify-between px-4 pt-4 pb-2 border-b border-amber-300/60">
                  <div className="flex items-center gap-2">
                    <FaStamp className="text-xs text-amber-700" />
                    <p className="text-[10px] font-bold uppercase tracking-widest text-amber-800">
                      Minute Sheet
                    </p>
                  </div>
                  <button
                    onClick={() => setMinuteNoteOpen(false)}
                    className="p-1 transition-colors rounded text-amber-700 hover:bg-amber-200/60"
                    aria-label="Close"
                  >
                    <FaTimes className="text-[10px]" />
                  </button>
                </div>

                <div className="p-4 space-y-3 max-h-[65vh] overflow-y-auto">
                  {correspondence.status_history.length > 0 && (
                    <div className="pb-3 space-y-2 border-b border-dashed border-amber-300/60">
                      <p className="text-[9px] font-semibold uppercase tracking-widest text-amber-700/80">
                        Recent Activity
                      </p>
                      {correspondence.status_history.slice(0, 2).map((h) => (
                        <div key={h.id} className="text-[11px] leading-snug">
                          <p className="font-semibold text-amber-900">
                            {STEP_LABELS[h.new_status] ?? h.new_status}
                          </p>
                          <p className="text-amber-800/80 line-clamp-2">
                            {h.comment}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  <div>
                    <div className="flex items-center gap-1.5 mb-2">
                      <FaPenNib className="text-amber-700 text-[10px]" />
                      <p className="text-[9px] font-bold uppercase tracking-widest text-amber-800">
                        Record a New Minute
                      </p>
                    </div>

                    <div className="space-y-2">
                      <div className="[&_label]:text-amber-800 [&_label]:text-[10px]">
                        <SelectField
                          label="New Status"
                          value={newStatus}
                          onChange={(v) => setNewStatus(String(v))}
                          options={STATUS_OPTIONS}
                        />
                      </div>
                      <div className="[&_label]:text-amber-800 [&_label]:text-[10px]">
                        <SelectField
                          label="Reassign To"
                          value={reassignTo}
                          onChange={(v) => setReassignTo(String(v))}
                          options={[
                            { value: "", label: "Keep current" },
                            ...users.map((u) => ({
                              value: u.id,
                              label: u.full_name,
                            })),
                          ]}
                          searchable
                        />
                      </div>
                      <div className="[&_label]:text-amber-800 [&_label]:text-[10px]">
                        <TextAreaField
                          label="Comment"
                          value={comment}
                          onChange={setComment}
                          rows={2}
                          helpText=""
                        />
                      </div>
                      <PrimaryButton
                        onClick={submitStatusChange}
                        loading={changingStatus}
                        className="w-full"
                      >
                        Save Minute
                      </PrimaryButton>
                    </div>
                  </div>
                </div>

                <div className="h-2 bg-[linear-gradient(135deg,transparent_50%,#fcd34d_50%)] bg-[length:8px_8px] bg-repeat-x rounded-b-lg" />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
