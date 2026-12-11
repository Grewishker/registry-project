import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
  FaCheck,
  FaCloudUploadAlt,
  FaInbox,
  FaStamp,
  FaFolderOpen,
  FaPaperclip,
  FaRoute,
  FaClipboardCheck,
  FaChevronLeft,
  FaFileAlt,
  FaCalendarAlt,
  FaUserTie,
  FaBuilding,
  FaStickyNote,
  FaLayerGroup,
  FaImage,
  FaFilePdf,
  FaTimes,
  FaQuestion,
} from "react-icons/fa";
import { api } from "../api/axios";
import { combineImagesToPdf, uploadCorrespondenceAttachment } from "../api/attachments";
import { InputField } from "../components/InputField";
import { SelectField } from "../components/SelectField";
import TextAreaField from "../components/TextAreaField";
import { PrimaryButton, OutlineButton } from "../components/Buttons";
import { useAuth } from "../context/AuthContext";
import type { Cabinet, Department, FileRecord, User } from "../types";

const STEPS = [
  { key: "basic", label: "Basic Info", icon: FaInbox },
  { key: "classify", label: "Classify", icon: FaFolderOpen },
  { key: "scan", label: "Scan / Upload", icon: FaPaperclip },
  { key: "route", label: "Route", icon: FaRoute },
  { key: "review", label: "Review & Confirm", icon: FaClipboardCheck },
];

const PRIORITIES = [
  { value: "LOW", label: "Low" },
  { value: "NORMAL", label: "Normal" },
  { value: "HIGH", label: "High" },
  { value: "URGENT", label: "Urgent" },
];

/* ───────── InfoHint — small badge next to the label text ───────── */
function InfoHint({ text }: { text: string }) {
  return (
    <span className="relative inline-flex group align-middle">
      <button
        type="button"
        tabIndex={0}
        aria-label="More information"
        className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full border border-gray-300 text-gray-400 hover:border-[#2B2B8F] hover:text-[#2B2B8F] focus:outline-none focus:border-[#2B2B8F] focus:text-[#2B2B8F] transition-colors cursor-help"
      >
        <FaQuestion className="text-[6px]" />
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute z-[100] bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 max-w-[min(14rem,calc(100vw-2rem))] rounded-lg bg-gray-900 text-white text-[11px] leading-snug px-3 py-2 shadow-xl opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0 transition-all duration-150"
      >
        {text}
        <span className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 w-2 h-2 bg-gray-900 rotate-45" />
      </span>
    </span>
  );
}

/* ───────── FieldLabel — small label row above the field ───────── */
function FieldLabel({
  children,
  hint,
  required,
}: {
  children: React.ReactNode;
  hint?: string;
  required?: boolean;
}) {
  return (
    <div className="flex items-center gap-1.5 mb-1">
      <span className="text-[11px] font-medium text-gray-700 uppercase tracking-wide">
        {children}
        {required && <span className="text-[#CC0000] ml-1">*</span>}
      </span>
      {hint && <InfoHint text={hint} />}
    </div>
  );
}

export default function IncomingWizardPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedFileId = searchParams.get("file_record");
  const { user } = useAuth();

  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const [dateReceived, setDateReceived] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [receivedBy, setReceivedBy] = useState(user?.full_name || "");
  const [senderName, setSenderName] = useState("");
  const [senderOrganization, setSenderOrganization] = useState("");
  const [knownSenders, setKnownSenders] = useState<string[]>([]);
  const [knownSenderOrgs, setKnownSenderOrgs] = useState<string[]>([]);
  const [subject, setSubject] = useState("");
  const [priority, setPriority] = useState("NORMAL");

  const [departments, setDepartments] = useState<Department[]>([]);
  const [cabinets, setCabinets] = useState<Cabinet[]>([]);
  const [departmentId, setDepartmentId] = useState("");
  const [cabinetId, setCabinetId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [existingFiles, setExistingFiles] = useState<FileRecord[]>([]);
  const [fileMode, setFileMode] = useState<"existing" | "new">("new");
  const [selectedFileId, setSelectedFileId] = useState(preselectedFileId || "");
  const [newFileTitle, setNewFileTitle] = useState("");

  const [uploadMode, setUploadMode] = useState<"pdf" | "images">("pdf");
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [imageFiles, setImageFiles] = useState<File[]>([]);

  const [users, setUsers] = useState<User[]>([]);
  const [assignedTo, setAssignedTo] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    api.get("/departments/departments/").then((r) => setDepartments(r.data.results ?? r.data));
    api.get("/auth/users/").then((r) => setUsers(r.data.results ?? r.data));
    api
      .get("/correspondence/correspondence/known_correspondents/", {
        params: { direction: "INCOMING" },
      })
      .then((r) => {
        setKnownSenders(r.data.names);
        setKnownSenderOrgs(r.data.organizations);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (departmentId)
      api.get("/departments/cabinets/", { params: { department: departmentId } })
        .then((r) => setCabinets(r.data.results ?? r.data));
  }, [departmentId]);

  useEffect(() => {
    if (cabinetId)
      api.get("/filing/file-records/", { params: { cabinet: cabinetId } })
        .then((r) => setExistingFiles(r.data.results ?? r.data));
  }, [cabinetId]);

  const selectedCabinet = cabinets.find((c) => String(c.id) === cabinetId);

  const canGoNext = () => {
    if (step === 0) return !!(receivedBy && senderName && subject);
    if (step === 1) {
      if (preselectedFileId) return true;
      if (fileMode === "existing") return !!selectedFileId;
      return !!(departmentId && cabinetId && newFileTitle);
    }
    return true;
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      let fileRecordId = preselectedFileId || selectedFileId;
      if (!fileRecordId && fileMode === "new") {
        const { data: created } = await api.post("/filing/file-records/", {
          title: newFileTitle,
          department: departmentId,
          cabinet: cabinetId,
          category: categoryId || null,
        });
        fileRecordId = created.id;
      }

      const { data: correspondence } = await api.post(
        "/correspondence/correspondence/",
        {
          file_record: fileRecordId,
          direction: "INCOMING",
          subject,
          sender_name: senderName,
          sender_organization: senderOrganization,
          date_received: dateReceived,
          received_by: receivedBy,
          priority,
          assigned_to: assignedTo || null,
          description,
        },
      );

      if (uploadMode === "pdf" && pdfFile) {
        await uploadCorrespondenceAttachment(String(correspondence.id), pdfFile);
      } else if (uploadMode === "images" && imageFiles.length > 0) {
        if (import.meta.env.VITE_BLOB_UPLOAD_URL) {
          const combinedPdf = await combineImagesToPdf(imageFiles);
          await uploadCorrespondenceAttachment(String(correspondence.id), combinedPdf);
        } else {
          const form = new FormData();
          form.append("correspondence", String(correspondence.id));
          imageFiles.forEach((img) => form.append("images", img));
          await api.post("/correspondence/attachments/combine_images/", form, {
            headers: { "Content-Type": "multipart/form-data" },
          });
        }
      }

      toast.success(`Logged as ${correspondence.reference_number}`);
      navigate(`/correspondence/${correspondence.id}`);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Could not log this letter.");
    } finally {
      setSubmitting(false);
    }
  };

  const selectedDept = departments.find((d) => String(d.id) === departmentId);

  return (
    <div className="max-w-3xl mx-auto h-[calc(100vh-4rem)] flex flex-col gap-3 p-2 sm:p-0">
      {/* Header — compact */}
      <div className="shrink-0 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#2B2B8F] mb-0.5">
            <FaInbox className="text-[10px]" />
            <span>Receiving Desk</span>
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-gray-900 tracking-tight leading-tight">
            Log Incoming Letter
          </h1>
        </div>
        <div className="hidden sm:block shrink-0 px-2.5 py-1.5 rounded-md border-2 border-dashed border-[#2B2B8F]/40 bg-[#2B2B8F]/5 rotate-[-2deg]">
          <div className="flex items-center gap-1.5">
            <FaStamp className="text-[#2B2B8F] text-[9px]" />
            <span className="text-[8px] font-black uppercase tracking-[0.15em] text-[#2B2B8F]">
              New Intake
            </span>
          </div>
        </div>
      </div>

      {/* Stepper — compact */}
      <div className="shrink-0 rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
        <div className="h-0.5 bg-gradient-to-r from-[#2B2B8F] via-[#2B2B8F]/60 to-transparent" />
        <div className="px-4 py-3">
          <div className="hidden sm:flex items-center">
            {STEPS.map((s, i) => {
              const Icon = s.icon;
              const done = i < step;
              const current = i === step;
              return (
                <div key={s.key} className="flex-1 flex items-center">
                  <div className="flex flex-col items-center flex-1 min-w-0">
                    <div className="flex items-center w-full">
                      {i > 0 && (
                        <div className={`flex-1 h-0.5 ${done || current ? "bg-[#2B2B8F]" : "bg-gray-200"}`} />
                      )}
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 border-2 ${
                          done
                            ? "bg-[#2B2B8F] border-[#2B2B8F] text-white"
                            : current
                              ? "bg-white border-[#2B2B8F] text-[#2B2B8F] ring-2 ring-[#2B2B8F]/10"
                              : "bg-white border-gray-200 text-gray-400"
                        }`}
                      >
                        {done ? <FaCheck className="text-[9px]" /> : <Icon className="text-[10px]" />}
                      </div>
                      {i < STEPS.length - 1 && (
                        <div className={`flex-1 h-0.5 ${done ? "bg-[#2B2B8F]" : "bg-gray-200"}`} />
                      )}
                    </div>
                    <span
                      className={`mt-1 text-[9px] font-medium text-center truncate w-full ${
                        current ? "text-[#2B2B8F]" : done ? "text-gray-600" : "text-gray-400"
                      }`}
                    >
                      {s.label}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="sm:hidden">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-semibold text-[#2B2B8F]">
                Step {step + 1} of {STEPS.length} · {STEPS[step].label}
              </span>
              <span className="text-[10px] text-gray-400">
                {Math.round(((step + 1) / STEPS.length) * 100)}%
              </span>
            </div>
            <div className="h-1 rounded-full bg-gray-100 overflow-hidden">
              <div
                className="h-full bg-[#2B2B8F] rounded-full transition-all duration-500"
                style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Form card — flex-1, its content scrolls internally if a step overflows */}
      <div className="relative flex-1 min-h-0 rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden flex flex-col">
        <div
          className="absolute inset-0 opacity-[0.2] pointer-events-none"
          style={{
            backgroundImage:
              "repeating-linear-gradient(0deg, transparent, transparent 31px, rgba(180,140,80,0.15) 31px, rgba(180,140,80,0.15) 32px)",
          }}
        />

        {/* Step strip */}
        <div className="relative shrink-0 flex items-center justify-between px-4 py-2.5 border-b border-gray-100 bg-gray-50/60">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-white border border-gray-200 flex items-center justify-center shadow-sm">
              {(() => {
                const Icon = STEPS[step].icon;
                return <Icon className="text-[#2B2B8F] text-[11px]" />;
              })()}
            </div>
            <p className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
              {STEPS[step].label}
              <InfoHint
                text={
                  step === 0
                    ? "Record who received the letter, when, and from whom."
                    : step === 1
                      ? "Decide where this letter lives."
                      : step === 2
                        ? "Attach the actual scanned letter."
                        : step === 3
                          ? "Decide who acts on the letter."
                          : "Review everything before confirming."
                }
              />
            </p>
          </div>
          <span className="text-[9px] font-mono text-gray-400">
            STEP {step + 1} / {STEPS.length}
          </span>
        </div>

        {/* Step content — scrolls internally only if needed */}
        <div className="relative flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-4">
          {step === 0 && (
            <div className="space-y-3.5">
              <SectionLabel icon={FaCalendarAlt} text="Receipt" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
                <div>
                  <FieldLabel hint="The date the letter physically arrived." required>
                    Date Received
                  </FieldLabel>
                  <InputField label="" type="date" value={dateReceived} onChange={setDateReceived} required />
                </div>
                <div>
                  <FieldLabel hint="The staff member who signed for the letter." required>
                    Received By
                  </FieldLabel>
                  <InputField label="" value={receivedBy} onChange={setReceivedBy} required />
                </div>
              </div>

              <SectionLabel icon={FaUserTie} text="Sender" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
                <div>
                  <FieldLabel hint="The person named on the letter." required>
                    Sender Name
                  </FieldLabel>
                  <InputField label="" value={senderName} onChange={setSenderName} required suggestions={knownSenders} />
                </div>
                <div>
                  <FieldLabel hint="The institution they represent. Optional.">
                    Sender Organization
                  </FieldLabel>
                  <InputField label="" value={senderOrganization} onChange={setSenderOrganization} suggestions={knownSenderOrgs} />
                </div>
              </div>

              <SectionLabel icon={FaFileAlt} text="Letter" />
              <div>
                <FieldLabel hint="A short one-line summary of what the letter is about." required>
                  Subject
                </FieldLabel>
                <InputField label="" value={subject} onChange={setSubject} required />
              </div>
              <div>
                <FieldLabel hint="Urgent: 2d · High: 5d · Normal: 10d · Low: none.">
                  Priority
                </FieldLabel>
                <SelectField label="" value={priority} onChange={(v) => setPriority(String(v))} options={PRIORITIES} />
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-3.5">
              {preselectedFileId ? (
                <div className="rounded-lg border border-[#2B2B8F]/20 bg-[#2B2B8F]/5 p-4 flex items-start gap-3">
                  <FaFolderOpen className="text-[#2B2B8F] text-xs mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-[#2B2B8F]">Filing into a preselected file</p>
                    <p className="text-xs text-gray-600 mt-0.5">This letter will be filed into the file you came from.</p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <div className="inline-flex p-0.5 rounded-lg bg-gray-100 border border-gray-200">
                      <button
                        onClick={() => setFileMode("new")}
                        className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-all ${
                          fileMode === "new" ? "bg-white text-[#2B2B8F] shadow-sm" : "text-gray-500"
                        }`}
                      >
                        New File
                      </button>
                      <button
                        onClick={() => setFileMode("existing")}
                        className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-all ${
                          fileMode === "existing" ? "bg-white text-[#2B2B8F] shadow-sm" : "text-gray-500"
                        }`}
                      >
                        Existing File
                      </button>
                    </div>
                    <InfoHint text="New File: fresh folder. Existing: add into a folder that already exists." />
                  </div>

                  <SectionLabel icon={FaBuilding} text="Location" />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
                    <div>
                      <FieldLabel hint="The department whose registry owns this letter." required>
                        Department
                      </FieldLabel>
                      <SelectField
                        label=""
                        required
                        value={departmentId}
                        onChange={(v) => { setDepartmentId(String(v)); setCabinetId(""); }}
                        options={departments.map((d) => ({ value: String(d.id), label: d.name }))}
                      />
                    </div>
                    {departmentId && (
                      <div>
                        <FieldLabel hint="The physical cabinet in the records room." required>
                          Cabinet
                        </FieldLabel>
                        <SelectField
                          label=""
                          required
                          value={cabinetId}
                          onChange={(v) => { setCabinetId(String(v)); setCategoryId(""); }}
                          options={cabinets.map((c) => ({ value: String(c.id), label: c.name }))}
                        />
                      </div>
                    )}
                  </div>
                  {selectedCabinet && selectedCabinet.categories.length > 0 && fileMode === "new" && (
                    <div>
                      <FieldLabel hint="Optional sub-divider inside the cabinet.">
                        Category
                      </FieldLabel>
                      <SelectField
                        label=""
                        value={categoryId}
                        onChange={(v) => setCategoryId(String(v))}
                        options={[
                          { value: "", label: "None" },
                          ...selectedCabinet.categories.map((c) => ({ value: String(c.id), label: c.name })),
                        ]}
                      />
                    </div>
                  )}

                  <SectionLabel icon={FaLayerGroup} text="File" />
                  {fileMode === "new" ? (
                    <div>
                      <FieldLabel hint="A clear, human-readable name for the new folder." required>
                        New File Title
                      </FieldLabel>
                      <InputField
                        label=""
                        value={newFileTitle}
                        onChange={setNewFileTitle}
                        required
                        placeholder='e.g. "Mr. Mensah — Personnel File"'
                      />
                    </div>
                  ) : (
                    cabinetId && (
                      <div>
                        <FieldLabel hint="Pick the folder this letter should be filed into." required>
                          Select Existing File
                        </FieldLabel>
                        <SelectField
                          label=""
                          required
                          value={selectedFileId}
                          onChange={(v) => setSelectedFileId(String(v))}
                          options={existingFiles.map((f) => ({
                            value: String(f.id),
                            label: `${f.file_number} — ${f.title}`,
                          }))}
                          searchable
                        />
                      </div>
                    )
                  )}
                </>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3.5">
              <div className="flex items-center gap-2">
                <div className="inline-flex p-0.5 rounded-lg bg-gray-100 border border-gray-200">
                  <button
                    onClick={() => setUploadMode("pdf")}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-[11px] font-semibold transition-all ${
                      uploadMode === "pdf" ? "bg-white text-[#2B2B8F] shadow-sm" : "text-gray-500"
                    }`}
                  >
                    <FaFilePdf className="text-[9px]" />
                    Upload Scan
                  </button>
                  <button
                    onClick={() => setUploadMode("images")}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-[11px] font-semibold transition-all ${
                      uploadMode === "images" ? "bg-white text-[#2B2B8F] shadow-sm" : "text-gray-500"
                    }`}
                  >
                    <FaImage className="text-[9px]" />
                    Photograph Pages
                  </button>
                </div>
                <InfoHint text="Upload: single PDF or image. Photograph: multiple images, stitched into one PDF." />
              </div>

              {uploadMode === "pdf" ? (
                <label className="group flex flex-col items-center justify-center border-2 border-dashed border-gray-300 rounded-xl p-8 cursor-pointer hover:border-[#2B2B8F] hover:bg-[#2B2B8F]/[0.02] transition-all">
                  <div className="w-12 h-12 rounded-xl bg-gray-50 border border-gray-200 flex items-center justify-center mb-2 group-hover:bg-white group-hover:border-[#2B2B8F]/30 transition-all">
                    <FaCloudUploadAlt className="text-xl text-gray-400 group-hover:text-[#2B2B8F]" />
                  </div>
                  {pdfFile ? (
                    <>
                      <span className="text-sm font-semibold text-gray-800 truncate max-w-md">{pdfFile.name}</span>
                      <span className="text-xs text-gray-400 mt-1">{(pdfFile.size / 1024).toFixed(0)} KB</span>
                      <button
                        type="button"
                        onClick={(e) => { e.preventDefault(); setPdfFile(null); }}
                        className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-red-600"
                      >
                        <FaTimes className="text-[9px]" /> Remove
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="text-sm font-semibold text-gray-700">Drop a PDF or image scan here</span>
                      <span className="text-xs text-gray-400 mt-1">or click to browse · PDF, JPG, PNG, TIF · max 25 MB</span>
                    </>
                  )}
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.tif,.tiff"
                    className="hidden"
                    onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                  />
                </label>
              ) : (
                <label className="group flex flex-col items-center justify-center border-2 border-dashed border-gray-300 rounded-xl p-8 cursor-pointer hover:border-[#2B2B8F] hover:bg-[#2B2B8F]/[0.02] transition-all">
                  <div className="w-12 h-12 rounded-xl bg-gray-50 border border-gray-200 flex items-center justify-center mb-2 group-hover:bg-white group-hover:border-[#2B2B8F]/30 transition-all">
                    <FaImage className="text-xl text-gray-400 group-hover:text-[#2B2B8F]" />
                  </div>
                  {imageFiles.length > 0 ? (
                    <>
                      <span className="text-sm font-semibold text-gray-800">
                        {imageFiles.length} page{imageFiles.length === 1 ? "" : "s"} selected
                      </span>
                      <span className="text-xs text-gray-400 mt-1">Will be combined into one PDF, in order</span>
                      <button
                        type="button"
                        onClick={(e) => { e.preventDefault(); setImageFiles([]); }}
                        className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-red-600"
                      >
                        <FaTimes className="text-[9px]" /> Clear
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="text-sm font-semibold text-gray-700">Select photos of each page</span>
                      <span className="text-xs text-gray-400 mt-1">Multiple JPG/PNG files — combined into a PDF</span>
                    </>
                  )}
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png"
                    multiple
                    className="hidden"
                    onChange={(e) => setImageFiles(Array.from(e.target.files || []))}
                  />
                </label>
              )}

              <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200/60">
                <FaStickyNote className="text-amber-600 text-[10px] mt-0.5 shrink-0" />
                <p className="text-[11px] text-amber-800 leading-relaxed">
                  Optional — you can attach the scan later from the letter's detail page.
                </p>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3.5">
              <SectionLabel icon={FaRoute} text="Route" />
              <div>
                <FieldLabel hint="The staff member responsible for acting on this letter.">
                  Assign To (optional)
                </FieldLabel>
                <SelectField
                  label=""
                  value={assignedTo}
                  onChange={(v) => setAssignedTo(String(v))}
                  options={[
                    { value: "", label: "Unassigned for now" },
                    ...users.map((u) => ({ value: u.id, label: u.full_name })),
                  ]}
                  searchable
                />
              </div>

              <SectionLabel icon={FaStickyNote} text="Notes" />
              <div>
                <FieldLabel hint="Any additional context to help whoever handles this letter.">
                  Notes / Summary (optional)
                </FieldLabel>
                <TextAreaField
                  label=""
                  value={description}
                  onChange={setDescription}
                  rows={3}
                  helpText=""
                />
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 pb-2 border-b border-dashed border-gray-200">
                <FaClipboardCheck className="text-[#2B2B8F] text-xs" />
                <h2 className="text-xs font-bold text-gray-800">Confirm & Log</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2.5">
                <ReviewField label="Subject" value={subject} span />
                <ReviewField
                  label="Sender"
                  value={`${senderName}${senderOrganization ? ` (${senderOrganization})` : ""}`}
                />
                <ReviewField label="Received" value={`${dateReceived} · ${receivedBy}`} />
                <ReviewField label="Priority" value={priority} />
                <ReviewField label="Department" value={selectedDept?.name || "—"} />
                <ReviewField
                  label="Filing"
                  value={
                    preselectedFileId
                      ? "Existing file (preselected)"
                      : fileMode === "new"
                        ? `New file: "${newFileTitle}"`
                        : "Existing file selected"
                  }
                  span
                />
                <ReviewField
                  label="Scan"
                  value={
                    uploadMode === "pdf"
                      ? pdfFile?.name || "None attached yet"
                      : imageFiles.length
                        ? `${imageFiles.length} photo(s) to combine`
                        : "None attached yet"
                  }
                  span
                />
                <ReviewField
                  label="Assigned To"
                  value={users.find((u) => u.id === assignedTo)?.full_name || "Unassigned"}
                />
              </div>

              <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 mt-1">
                <FaStamp className="text-gray-500 text-[10px] mt-0.5 shrink-0" />
                <p className="text-[11px] text-gray-600 leading-relaxed">
                  A reference number will be generated automatically once you confirm.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer actions */}
      <div className="shrink-0 flex items-center justify-between gap-3">
        <OutlineButton
          icon={FaChevronLeft}
          onClick={() => setStep((s) => Math.max(0, s - 1))}
          disabled={step === 0}
        >
          Back
        </OutlineButton>
        <div className="flex items-center gap-3">
          <span className="text-[11px] text-gray-400 hidden sm:inline">
            {step + 1} / {STEPS.length}
          </span>
          {step < STEPS.length - 1 ? (
            <PrimaryButton onClick={() => setStep((s) => s + 1)} disabled={!canGoNext()}>
              Next
            </PrimaryButton>
          ) : (
            <PrimaryButton onClick={handleSubmit} loading={submitting}>
              Confirm & Log Letter
            </PrimaryButton>
          )}
        </div>
      </div>
    </div>
  );
}

/* ─────────── Small helpers ─────────── */

function SectionLabel({
  icon: Icon,
  text,
}: {
  icon: React.ComponentType<{ className?: string }>;
  text: string;
}) {
  return (
    <div className="flex items-center gap-2 pt-1">
      <Icon className="text-[#2B2B8F] text-[10px]" />
      <span className="text-[10px] font-bold uppercase tracking-widest text-gray-500">{text}</span>
      <div className="flex-1 h-px bg-gradient-to-r from-gray-200 to-transparent" />
    </div>
  );
}

function ReviewField({
  label,
  value,
  span = false,
}: {
  label: string;
  value: string;
  span?: boolean;
}) {
  return (
    <div className={span ? "sm:col-span-2" : ""}>
      <p className="text-[9px] uppercase tracking-widest text-gray-400 font-semibold mb-0.5">{label}</p>
      <p className="text-sm font-medium text-gray-800 break-words">{value}</p>
    </div>
  );
}