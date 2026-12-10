import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
  FaCog,
  FaCheck,
  FaChevronLeft,
  FaFileAlt,
  FaUserTie,
  FaFolderOpen,
  FaStamp,
  FaPlus,
  FaQuestion,
} from "react-icons/fa";
import { api } from "../api/axios";
import { InputField } from "../components/InputField";
import { SelectField } from "../components/SelectField";
import TextAreaField from "../components/TextAreaField";
import { PrimaryButton, OutlineButton } from "../components/Buttons";
import LetterCanvasPreview from "../components/LetterCanvasPreview";
import ManageLetterheadModal from "../components/ManageLetterheadModal";
import { useAuth } from "../context/AuthContext";
import type {
  Cabinet,
  Correspondence,
  Department,
  FileRecord,
  LetterStyle,
  Letterhead,
  LetterTemplate,
} from "../types";

const LETTER_STYLE_OPTIONS = [
  { value: "ADDRESSED", label: "Addressed Letter (Dear …, recipient address)" },
  { value: "CIRCULAR", label: "Circular / Notice (Attention: …, no salutation)" },
];

const STEPS = [
  { key: "content", label: "Content", icon: FaFileAlt },
  { key: "recipient", label: "Recipient", icon: FaUserTie },
  { key: "file", label: "File", icon: FaFolderOpen },
];

/* ───────── InfoHint — small badge next to a label ───────── */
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

export default function OutgoingComposerPage() {
  const navigate = useNavigate();
  const { id: editId } = useParams();
  const { isSuperAdmin, hasRole } = useAuth();

  const [step, setStep] = useState(0);

  const [templates, setTemplates] = useState<LetterTemplate[]>([]);
  const [templateId, setTemplateId] = useState("");
  const [placeholderValues, setPlaceholderValues] = useState<
    Record<string, string>
  >({});
  const [rendering, setRendering] = useState(false);

  const [dateOnLetter, setDateOnLetter] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [letterStyle, setLetterStyle] = useState<LetterStyle>("ADDRESSED");
  const [through, setThrough] = useState("");
  const [recipientAddress, setRecipientAddress] = useState("");
  const [salutation, setSalutation] = useState("Dear Sir/Madam,");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [closingPhrase, setClosingPhrase] = useState("Yours faithfully,");
  const [signatory, setSignatory] = useState("");
  const [signatoryTitle, setSignatoryTitle] = useState("");
  const [cc, setCc] = useState("");

  const [recipientName, setRecipientName] = useState("");
  const [recipientOrganization, setRecipientOrganization] = useState("");
  const [knownRecipients, setKnownRecipients] = useState<string[]>([]);
  const [knownRecipientOrgs, setKnownRecipientOrgs] = useState<string[]>([]);

  const [departments, setDepartments] = useState<Department[]>([]);
  const [cabinets, setCabinets] = useState<Cabinet[]>([]);
  const [departmentId, setDepartmentId] = useState("");
  const [cabinetId, setCabinetId] = useState("");
  const [fileMode, setFileMode] = useState<"existing" | "new">("new");
  const [existingFiles, setExistingFiles] = useState<FileRecord[]>([]);
  const [selectedFileId, setSelectedFileId] = useState("");
  const [newFileTitle, setNewFileTitle] = useState("");

  const [letterhead, setLetterhead] = useState<Letterhead | null>(null);
  const [letterheadModalOpen, setLetterheadModalOpen] = useState(false);
  const canManageLetterhead = isSuperAdmin || hasRole("DEPT_HEAD");

  const [submitting, setSubmitting] = useState(false);
  const [loadingDraft, setLoadingDraft] = useState(!!editId);

  const isEditing = !!editId;

  const selectedTemplate = templates.find((t) => String(t.id) === templateId);

  useEffect(() => {
    api
      .get("/templates/letter-templates/", { params: { is_active: true } })
      .then((res) => setTemplates(res.data.results ?? res.data));
    api
      .get("/departments/departments/")
      .then((res) => setDepartments(res.data.results ?? res.data));
    api
      .get("/correspondence/correspondence/known_correspondents/", {
        params: { direction: "OUTGOING" },
      })
      .then((res) => {
        setKnownRecipients(res.data.names);
        setKnownRecipientOrgs(res.data.organizations);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!editId) return;
    setLoadingDraft(true);
    Promise.all([
      api.get<Correspondence>(`/correspondence/correspondence/${editId}/`),
      api.get(`/filing/file-records/`, { params: { correspondence: editId } }).catch(() => null),
    ])
      .then(async ([correspondenceResponse]) => {
        const draft = correspondenceResponse.data;
        if (draft.direction !== "OUTGOING" || !["PENDING", "IN_PROGRESS"].includes(draft.status)) {
          toast.error("Only pending or in-progress outgoing letters can be edited.");
          navigate(`/correspondence/${editId}`, { replace: true });
          return;
        }
        const fileResponse = await api.get<FileRecord>(`/filing/file-records/${draft.file_record}/`);
        setDateOnLetter(draft.date_on_letter ?? "");
        setLetterStyle(draft.letter_style);
        setThrough(draft.through);
        setRecipientAddress(draft.recipient_address);
        setSalutation(draft.salutation);
        setSubject(draft.subject);
        setBody(draft.description);
        setClosingPhrase(draft.closing_phrase);
        setSignatory(draft.signatory);
        setSignatoryTitle(draft.signatory_title);
        setCc(draft.cc);
        setRecipientName(draft.recipient_name);
        setRecipientOrganization(draft.recipient_organization);
        setTemplateId(draft.template ? String(draft.template) : "");
        setDepartmentId(String(fileResponse.data.department));
        setCabinetId(String(fileResponse.data.cabinet));
        setFileMode("existing");
        setSelectedFileId(String(draft.file_record));
      })
      .catch(() => {
        toast.error("Could not load this outgoing letter for editing.");
        navigate(`/correspondence/${editId}`, { replace: true });
      })
      .finally(() => setLoadingDraft(false));
  }, [editId, navigate]);

  useEffect(() => {
    if (departmentId) {
      api
        .get("/departments/cabinets/", { params: { department: departmentId } })
        .then((res) => setCabinets(res.data.results ?? res.data));
    }
  }, [departmentId]);

  useEffect(() => {
    if (cabinetId) {
      api
        .get("/filing/file-records/", { params: { cabinet: cabinetId } })
        .then((res) => setExistingFiles(res.data.results ?? res.data));
    }
  }, [cabinetId]);

  useEffect(() => {
    api
      .get("/templates/letterheads/mine/", {
        params: departmentId ? { department: departmentId } : {},
      })
      .then((res) => setLetterhead(res.data))
      .catch(() => setLetterhead(null));
  }, [departmentId]);

  useEffect(() => {
    setPlaceholderValues({});
  }, [templateId]);

  const previewTemplate = async () => {
    if (!selectedTemplate) return;
    setRendering(true);
    try {
      const { data } = await api.post(
        `/templates/letter-templates/${selectedTemplate.id}/render/`,
        { context: placeholderValues },
      );
      setBody(data.rendered_body);
    } catch {
      toast.error("Could not render the template preview.");
    } finally {
      setRendering(false);
    }
  };

  const canGoNext = () => {
    if (step === 0) return !!subject;
    if (step === 1) {
      if (letterStyle === "ADDRESSED") return !!recipientAddress;
      if (letterStyle === "CIRCULAR") return !!recipientAddress;
    }
    return true;
  };

  const handleSubmit = async () => {
    if (!subject || !departmentId || !cabinetId) {
      toast.error("Subject, department, and cabinet are required.");
      return;
    }
    if (!recipientAddress) {
      toast.error("Recipient address is required.");
      return;
    }
    if (fileMode === "new" && !newFileTitle) {
      toast.error("Give the new file a title.");
      return;
    }
    if (fileMode === "existing" && !selectedFileId) {
      toast.error("Select an existing file.");
      return;
    }

    setSubmitting(true);
    try {
      let fileRecordId = selectedFileId;
      if (!isEditing && fileMode === "new") {
        const { data: created } = await api.post("/filing/file-records/", {
          title: newFileTitle,
          department: departmentId,
          cabinet: cabinetId,
        });
        fileRecordId = created.id;
      }

      const payload = {
          file_record: fileRecordId,
          direction: "OUTGOING",
          subject,
          recipient_name: recipientName,
          recipient_organization: recipientOrganization,
          letter_style: letterStyle,
          recipient_address: recipientAddress,
          through,
          salutation: letterStyle === "ADDRESSED" ? salutation : "",
          closing_phrase: closingPhrase,
          cc,
          date_on_letter: dateOnLetter,
          signatory,
          signatory_title: signatoryTitle,
          template: templateId || null,
          description: body,
      };
      const { data: correspondence } = isEditing
        ? await api.patch(`/correspondence/correspondence/${editId}/`, payload)
        : await api.post("/correspondence/correspondence/", payload);

      toast.success(
        isEditing
          ? "Outgoing letter updated."
          : `Drafted as ${correspondence.reference_number}. Print, sign, then attach the signed scan from its detail page.`,
      );
      navigate(`/correspondence/${correspondence.id}`);
    } catch {
      toast.error("Could not save this outgoing letter.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col gap-3 p-2 sm:p-4 overflow-hidden">
      {/* ==== Header ==== */}
      <div className="shrink-0 flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#2B2B8F] mb-0.5">
            <FaStamp className="text-[10px]" />
            <span>Correspondence Desk</span>
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-gray-900 tracking-tight leading-tight">
            {isEditing ? "Edit Outgoing Letter" : "Compose Outgoing Letter"}
          </h1>
        </div>
        {canManageLetterhead && (
          <OutlineButton
            icon={FaCog}
            size="sm"
            onClick={() => setLetterheadModalOpen(true)}
          >
            Manage Letterhead
          </OutlineButton>
        )}
      </div>

      {/* ==== Two-pane workspace ==== */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* ===== LEFT: Wizard ===== */}
        <div className="flex flex-col min-h-0 rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
          <div className="h-0.5 bg-gradient-to-r from-[#2B2B8F] via-[#2B2B8F]/60 to-transparent shrink-0" />

          {/* Compact stepper */}
          <div className="shrink-0 px-4 py-3 border-b border-gray-100 bg-gray-50/60">
            <div className="flex items-center">
              {STEPS.map((s, i) => {
                const Icon = s.icon;
                const done = i < step;
                const current = i === step;
                return (
                  <div key={s.key} className="flex-1 flex items-center">
                    <div className="flex flex-col items-center flex-1 min-w-0">
                      <div className="flex items-center w-full">
                        {i > 0 && (
                          <div
                            className={`flex-1 h-0.5 ${
                              done || current ? "bg-[#2B2B8F]" : "bg-gray-200"
                            }`}
                          />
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
                          {done ? (
                            <FaCheck className="text-[9px]" />
                          ) : (
                            <Icon className="text-[10px]" />
                          )}
                        </div>
                        {i < STEPS.length - 1 && (
                          <div
                            className={`flex-1 h-0.5 ${
                              done ? "bg-[#2B2B8F]" : "bg-gray-200"
                            }`}
                          />
                        )}
                      </div>
                      <span
                        className={`mt-1 text-[9px] font-medium text-center truncate w-full ${
                          current
                            ? "text-[#2B2B8F]"
                            : done
                              ? "text-gray-600"
                              : "text-gray-400"
                        }`}
                      >
                        {s.label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Step content — scrolls internally if needed */}
          <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-4 space-y-3">
            {step === 0 && (
              <>
                <div>
                  <FieldLabel hint="Optional — pick a saved template to auto-fill the body.">
                    Template
                  </FieldLabel>
                  <SelectField
                    label=""
                    value={templateId}
                    onChange={(v) => setTemplateId(String(v))}
                    options={[
                      { value: "", label: "Blank / freeform" },
                      ...templates.map((t) => ({
                        value: String(t.id),
                        label: `${t.name}${t.is_demo ? " (demo)" : ""}`,
                      })),
                    ]}
                  />
                </div>

                {selectedTemplate &&
                  selectedTemplate.placeholders.length > 0 && (
                    <div className="border border-gray-100 rounded-lg p-3 bg-gray-50 space-y-2">
                      <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-widest">
                        Fill in the template
                      </p>
                      {selectedTemplate.placeholders.map((ph) => (
                        <div key={ph}>
                          <FieldLabel>
                            {ph.replace(/_/g, " ")}
                          </FieldLabel>
                          <InputField
                            label=""
                            value={placeholderValues[ph] || ""}
                            onChange={(v) =>
                              setPlaceholderValues((prev) => ({
                                ...prev,
                                [ph]: v,
                              }))
                            }
                          />
                        </div>
                      ))}
                      <OutlineButton
                        size="sm"
                        onClick={previewTemplate}
                        loading={rendering}
                      >
                        Fill Body From Template
                      </OutlineButton>
                    </div>
                  )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
                  <div>
                    <FieldLabel
                      hint="Addressed: a formal letter to one recipient. Circular: a notice to many."
                    >
                      Letter Style
                    </FieldLabel>
                    <SelectField
                      label=""
                      value={letterStyle}
                      onChange={(v) => setLetterStyle(v as LetterStyle)}
                      options={LETTER_STYLE_OPTIONS}
                    />
                  </div>
                  <div>
                    <FieldLabel hint="The date printed on the letter itself.">
                      Date
                    </FieldLabel>
                    <InputField
                      label=""
                      type="date"
                      value={dateOnLetter}
                      onChange={setDateOnLetter}
                      required
                    />
                  </div>
                </div>

                <div>
                  <FieldLabel
                    hint="The letter's main heading — one clear line, usually uppercase."
                    required
                  >
                    Subject / Topic
                  </FieldLabel>
                  <InputField
                    label=""
                    value={subject}
                    onChange={setSubject}
                    required
                    placeholder="REQUEST FOR WATER FOR REGISTRATION EXERCISE"
                  />
                </div>

                <div>
                  <FieldLabel hint="The letter's paragraphs — this is what prints.">
                    Body
                  </FieldLabel>
                  <TextAreaField
                    label=""
                    value={body}
                    onChange={setBody}
                    rows={8}
                    helpText=""
                  />
                </div>
              </>
            )}

            {step === 1 && (
              <>
                <div>
                  <FieldLabel
                    hint={
                      letterStyle === "ADDRESSED"
                        ? "The recipient's full postal address, as it appears at the top of the printed letter."
                        : "Who this circular is addressed to (the 'Attention' line)."
                    }
                    required
                  >
                    {letterStyle === "ADDRESSED"
                      ? "Recipient Address"
                      : "Attention (who this circular is for)"}
                  </FieldLabel>
                  <TextAreaField
                    label=""
                    value={recipientAddress}
                    onChange={setRecipientAddress}
                    rows={3}
                    required
                    placeholder={
                      letterStyle === "ADDRESSED"
                        ? "The Ag. Registrar\nUniversity of Education Winneba\nWinneba."
                        : "All Departmental Administrators"
                    }
                  />
                </div>

                {letterStyle === "ADDRESSED" && (
                  <>
                    <div>
                      <FieldLabel hint="Optional routing line ('Through …') for internal letters.">
                        Thru (optional)
                      </FieldLabel>
                      <TextAreaField
                        label=""
                        value={through}
                        onChange={setThrough}
                        rows={2}
                        placeholder={
                          "Deputy Registrar (Academic Affairs)\nUEW\nWinneba."
                        }
                      />
                    </div>
                    <div>
                      <FieldLabel hint="The greeting line. E.g. 'Dear Sir/Madam,' or 'Dear Prof. Owusu,'.">
                        Salutation
                      </FieldLabel>
                      <InputField
                        label=""
                        value={salutation}
                        onChange={setSalutation}
                      />
                    </div>
                  </>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
                  <div>
                    <FieldLabel hint="The sign-off line before the signature.">
                      Closing Phrase
                    </FieldLabel>
                    <InputField
                      label=""
                      value={closingPhrase}
                      onChange={setClosingPhrase}
                    />
                  </div>
                  <div>
                    <FieldLabel hint="The name printed under the signature." required>
                      Signatory Name
                    </FieldLabel>
                    <InputField
                      label=""
                      value={signatory}
                      onChange={setSignatory}
                      required
                    />
                  </div>
                </div>

                <div>
                  <FieldLabel hint="The signatory's official title, printed below their name.">
                    Signatory Title
                  </FieldLabel>
                  <InputField
                    label=""
                    value={signatoryTitle}
                    onChange={setSignatoryTitle}
                    placeholder="Head, Students Records Office"
                  />
                </div>

                <div>
                  <FieldLabel hint="Who else receives a copy — one name per line.">
                    CC (optional)
                  </FieldLabel>
                  <TextAreaField
                    label=""
                    value={cc}
                    onChange={setCc}
                    rows={2}
                    placeholder={"Vice-Chancellor\nActing Registrar"}
                  />
                </div>

                <div className="pt-2 border-t border-gray-100">
                  <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-widest mb-2">
                    Recipient (for search / records)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
                    <div>
                      <FieldLabel hint="Used to find this letter in the registry later.">
                        Recipient Name
                      </FieldLabel>
                      <InputField
                        label=""
                        value={recipientName}
                        onChange={setRecipientName}
                        suggestions={knownRecipients}
                      />
                    </div>
                    <div>
                      <FieldLabel hint="The organization the recipient belongs to.">
                        Recipient Organization
                      </FieldLabel>
                      <InputField
                        label=""
                        value={recipientOrganization}
                        onChange={setRecipientOrganization}
                        suggestions={knownRecipientOrgs}
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <SectionLabel icon={FaFolderOpen} text="File this under" />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
                  <div>
                    <FieldLabel hint="The department that owns this letter." required>
                      Department
                    </FieldLabel>
                    <SelectField
                      label=""
                      required
                      value={departmentId}
                      onChange={(v) => {
                        setDepartmentId(String(v));
                        setCabinetId("");
                      }}
                      options={departments.map((d) => ({
                        value: String(d.id),
                        label: d.name,
                      }))}
                    />
                  </div>
                  {departmentId && (
                    <div>
                      <FieldLabel hint="The cabinet this folder belongs in." required>
                        Cabinet
                      </FieldLabel>
                      <SelectField
                        label=""
                        required
                        value={cabinetId}
                        onChange={(v) => setCabinetId(String(v))}
                        options={cabinets.map((c) => ({
                          value: String(c.id),
                          label: c.name,
                        }))}
                      />
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <div className="inline-flex p-0.5 rounded-lg bg-gray-100 border border-gray-200">
                    <button
                      onClick={() => setFileMode("new")}
                      className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-all ${
                        fileMode === "new"
                          ? "bg-white text-[#2B2B8F] shadow-sm"
                          : "text-gray-500"
                      }`}
                    >
                      New File
                    </button>
                    <button
                      onClick={() => setFileMode("existing")}
                      className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-all ${
                        fileMode === "existing"
                          ? "bg-white text-[#2B2B8F] shadow-sm"
                          : "text-gray-500"
                      }`}
                    >
                      Existing File
                    </button>
                  </div>
                  <InfoHint text="Create a new folder for this letter, or file it into one that exists." />
                </div>

                {fileMode === "new" ? (
                  <div>
                    <FieldLabel
                      hint="A clear name for the new folder."
                      required
                    >
                      New File Title
                    </FieldLabel>
                    <InputField
                      label=""
                      value={newFileTitle}
                      onChange={setNewFileTitle}
                      required
                    />
                  </div>
                ) : (
                  cabinetId && (
                    <div>
                      <FieldLabel
                        hint="Search by file number or title."
                        required
                      >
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

          {/* Footer actions */}
          <div className="shrink-0 flex items-center justify-between gap-3 px-4 py-3 border-t border-gray-100 bg-gray-50/60">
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
                <PrimaryButton
                  onClick={() => setStep((s) => s + 1)}
                  disabled={!canGoNext()}
                >
                  Next
                </PrimaryButton>
              ) : (
                  <PrimaryButton onClick={handleSubmit} loading={submitting || loadingDraft}>
                  {isEditing ? "Save Letter Changes" : "Save Outgoing Letter"}
                </PrimaryButton>
              )}
            </div>
          </div>
        </div>

        {/* ===== RIGHT: Live Preview ===== */}
        <div className="flex flex-col min-h-0 rounded-xl border border-gray-200 bg-gray-100/40 shadow-sm overflow-hidden">
          <div className="shrink-0 flex items-center justify-between px-4 py-2.5 bg-white border-b border-gray-200">
            <div className="flex items-center gap-2 min-w-0">
              <FaFileAlt className="text-gray-400 text-[10px] shrink-0" />
              <span className="text-xs font-semibold text-gray-700">
                Live Preview
              </span>
              <InfoHint text="The letter updates as you type — this is exactly what will print." />
            </div>
            <span className="text-[10px] font-mono text-gray-400 hidden sm:inline">
              {letterStyle === "ADDRESSED" ? "ADDRESSED" : "CIRCULAR"}
            </span>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5">
            <LetterCanvasPreview
              letterhead={letterhead}
              data={{
                letterStyle,
                date: dateOnLetter,
                through,
                recipientAddress,
                salutation,
                subject,
                body,
                closingPhrase,
                signatoryName: signatory,
                signatoryTitle,
                cc,
              }}
            />
          </div>
        </div>
      </div>

      <ManageLetterheadModal
        isOpen={letterheadModalOpen}
        onClose={() => setLetterheadModalOpen(false)}
        departmentId={departmentId}
        current={letterhead}
        onSaved={setLetterhead}
      />
    </div>
  );
}

/* ─────────── helpers ─────────── */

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
      <span className="text-[10px] font-bold uppercase tracking-widest text-gray-500">
        {text}
      </span>
      <div className="flex-1 h-px bg-gradient-to-r from-gray-200 to-transparent" />
    </div>
  );
}